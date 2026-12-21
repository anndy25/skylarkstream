package ffmpeg

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"

	"rtsp-stream-viewer/internal/config"
	"rtsp-stream-viewer/internal/media"
)

const sessionQueueSize = 4

var (
	ErrStartupTimeout  = errors.New("FFmpeg did not produce media before the startup timeout")
	ErrStalled         = errors.New("FFmpeg media output stalled")
	ErrPermanentSource = errors.New("RTSP source rejected the stream request")
)

const maxDiagnosticLine = 4 << 10

// Runner starts FFmpeg processes that read RTSP and emit fragmented MP4.
// The initial stream-copy profile expects browser-compatible H.264 video and omits audio.
type Runner struct {
	path           string
	connectTimeout time.Duration
	startupTimeout time.Duration
	stallTimeout   time.Duration
}

// New creates an FFmpeg runner from validated application configuration.
func New(cfg config.Config) *Runner {
	return &Runner{
		path:           cfg.FFmpegPath,
		connectTimeout: cfg.RTSPConnectTimeout,
		startupTimeout: cfg.FFmpegStartupTimeout,
		stallTimeout:   cfg.FFmpegStallTimeout,
	}
}

// Session owns one FFmpeg process and its bounded output queue.
type Session struct {
	Units  <-chan media.Unit
	done   <-chan error
	cancel context.CancelFunc
}

// Output returns complete fMP4 units from this process.
func (s *Session) Output() <-chan media.Unit { return s.Units }

// Start launches one FFmpeg process for the supplied, already validated RTSP URL.
func (r *Runner) Start(ctx context.Context, source string) (*Session, error) {
	processCtx, cancel := context.WithCancel(ctx)
	args := []string{
		"-nostdin",
		"-hide_banner",
		"-loglevel", "error",
		"-rtsp_transport", "tcp",
		"-timeout", strconv.FormatInt(r.connectTimeout.Microseconds(), 10),
		"-i", source,
		"-map", "0:v:0",
		"-an",
		"-c:v", "copy",
		"-f", "mp4",
		"-movflags", "frag_keyframe+empty_moov+default_base_moof+omit_tfhd_offset",
		"-flush_packets", "1",
		"pipe:1",
	}
	command := exec.CommandContext(processCtx, r.path, args...)
	command.Cancel = func() error {
		if command.Process == nil {
			return os.ErrProcessDone
		}
		return command.Process.Signal(os.Interrupt)
	}
	command.WaitDelay = 3 * time.Second
	stdout, err := command.StdoutPipe()
	if err != nil {
		cancel()
		return nil, fmt.Errorf("prepare FFmpeg output")
	}
	stderr, err := command.StderrPipe()
	if err != nil {
		_ = stdout.Close()
		cancel()
		return nil, fmt.Errorf("prepare FFmpeg diagnostics")
	}
	if err := command.Start(); err != nil {
		_ = stdout.Close()
		_ = stderr.Close()
		cancel()
		return nil, fmt.Errorf("start FFmpeg process")
	}

	units := make(chan media.Unit, sessionQueueSize)
	done := make(chan error, 1)
	session := &Session{Units: units, done: done, cancel: cancel}
	go runProcess(processCtx, cancel, command, stdout, stderr, units, done, r.startupTimeout, r.stallTimeout)
	return session, nil
}

// Wait returns the process result after stdout parsing and process cleanup finish.
func (s *Session) Wait() error { return <-s.done }

// Close cancels FFmpeg and unblocks output delivery.
func (s *Session) Close() { s.cancel() }

func runProcess(
	ctx context.Context,
	cancel context.CancelFunc,
	command *exec.Cmd,
	stdout io.ReadCloser,
	stderr io.ReadCloser,
	units chan media.Unit,
	done chan error,
	startupTimeout time.Duration,
	stallTimeout time.Duration,
) {
	defer close(units)
	defer close(done)
	defer cancel()

	// Drain without retaining raw FFmpeg diagnostics; this is bounded in memory and
	// prevents the child from blocking on a full stderr pipe.
	stderrDone := make(chan struct{})
	diagnostics := &boundedDiagnostics{}
	go func() {
		_, _ = io.Copy(diagnostics, stderr)
		close(stderrDone)
	}()

	activity := make(chan struct{}, 1)
	parsed := make(chan error, 1)
	go func() {
		parsed <- media.ReadFMP4(stdout, func(unit media.Unit) error {
			if !unit.Initialization {
				unit.Keyframe = true
			}
			select {
			case units <- unit:
				if !unit.Initialization {
					select {
					case activity <- struct{}{}:
					default:
					}
				}
				return nil
			case <-ctx.Done():
				return ctx.Err()
			}
		})
	}()

	timer := time.NewTimer(startupTimeout)
	defer timer.Stop()
	timeoutErr := error(nil)
	parserErr := error(nil)
	mediaSeen := false
	parserDone := false
	for !parserDone {
		select {
		case <-ctx.Done():
			cancel()
			parserErr = <-parsed
			parserDone = true
		case parserErr = <-parsed:
			if parserErr != nil {
				cancel()
			}
			parserDone = true
		case <-activity:
			mediaSeen = true
			if !timer.Stop() {
				select {
				case <-timer.C:
				default:
				}
			}
			timer.Reset(stallTimeout)
		case <-timer.C:
			if mediaSeen {
				timeoutErr = ErrStalled
			} else {
				timeoutErr = ErrStartupTimeout
			}
			cancel()
			parserErr = <-parsed
			parserDone = true
		}
	}

	waitErr := command.Wait()
	<-stderrDone
	diagnostics.inspectLine()
	if timeoutErr != nil {
		done <- timeoutErr
		return
	}
	if parserErr != nil {
		if diagnostics.permanent {
			done <- ErrPermanentSource
			return
		}
		if errors.Is(parserErr, context.Canceled) && ctx.Err() != nil {
			done <- ctx.Err()
			return
		}
		done <- parserErr
		return
	}
	if ctx.Err() != nil {
		done <- ctx.Err()
		return
	}
	if waitErr != nil {
		if diagnostics.permanent {
			done <- ErrPermanentSource
			return
		}
		done <- fmt.Errorf("FFmpeg process exited unexpectedly")
		return
	}
	done <- nil
}

type boundedDiagnostics struct {
	pending    []byte
	discarding bool
	permanent  bool
}

func (d *boundedDiagnostics) Write(p []byte) (int, error) {
	length := len(p)
	for _, value := range p {
		if value == '\n' {
			d.inspectLine()
			continue
		}
		if !d.discarding {
			if len(d.pending) < maxDiagnosticLine {
				d.pending = append(d.pending, value)
			} else {
				d.discarding = true
			}
		}
	}
	return length, nil
}

func (d *boundedDiagnostics) inspectLine() {
	if !d.permanent {
		message := strings.ToLower(string(d.pending))
		for _, marker := range []string{
			"401 unauthorized",
			"403 forbidden",
			"authentication failed",
			"unauthorized",
			"server returned 404",
			"method describe failed: 404",
		} {
			if strings.Contains(message, marker) {
				d.permanent = true
				break
			}
		}
	}
	clear(d.pending)
	d.pending = d.pending[:0]
	d.discarding = false
}
