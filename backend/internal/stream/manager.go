package stream

import (
	"context"
	"crypto/sha256"
	"errors"
	"net"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"rtsp-stream-viewer/internal/config"
	"rtsp-stream-viewer/internal/ffmpeg"
	"rtsp-stream-viewer/internal/media"
)

var (
	ErrCapacity       = errors.New("stream capacity reached")
	ErrSlowSubscriber = errors.New("subscriber could not keep up with media output")
	ErrManagerClosed  = errors.New("stream manager is shutting down")
	ErrPipelineFailed = errors.New("stream could not be started")
)

// Event contains a safe control state or one complete fragmented MP4 unit.
type Event struct {
	State string
	Unit  *media.Unit
}

// Subscription is one viewer attached to a shared RTSP pipeline.
type Subscription struct {
	Events         <-chan Event
	done           chan struct{}
	queue          chan Event
	queuedBytes    atomic.Int64
	maxQueuedBytes int64
	manager        *Manager
	pipeline       *pipeline
	id             uint64
	once           sync.Once
	errMu          sync.RWMutex
	err            error
}

// Done closes when this viewer should stop reading its WebSocket.
func (s *Subscription) Done() <-chan struct{} { return s.done }

// Err reports why the subscription ended, if it ended because of a failure.
func (s *Subscription) Err() error {
	s.errMu.RLock()
	defer s.errMu.RUnlock()
	return s.err
}

// Close detaches this viewer without stopping other viewers' shared pipeline.
func (s *Subscription) Close() { s.manager.detach(s, nil) }

// Release returns the queue's byte budget after the WebSocket writer takes an event.
func (s *Subscription) Release(event Event) {
	if event.Unit != nil {
		s.queuedBytes.Add(-int64(len(event.Unit.Data)))
	}
}

func (s *Subscription) enqueue(event Event) bool {
	bytes := int64(0)
	if event.Unit != nil {
		bytes = int64(len(event.Unit.Data))
		if bytes > s.maxQueuedBytes {
			return false
		}
		for {
			current := s.queuedBytes.Load()
			if current+bytes > s.maxQueuedBytes {
				return false
			}
			if s.queuedBytes.CompareAndSwap(current, current+bytes) {
				break
			}
		}
	}
	select {
	case s.queue <- event:
		return true
	default:
		if bytes != 0 {
			s.queuedBytes.Add(-bytes)
		}
		return false
	}
}

func (s *Subscription) finish(err error) {
	s.once.Do(func() {
		s.errMu.Lock()
		s.err = err
		s.errMu.Unlock()
		close(s.done)
	})
}

type pipeline struct {
	key              [32]byte
	source           string
	ctx              context.Context
	cancel           context.CancelFunc
	subscribers      map[uint64]*Subscription
	wake             chan struct{}
	waitingForViewer bool
	workerStarted    bool
	stopping         bool
	idleTimer        *time.Timer
	idleGeneration   uint64
	init             media.Unit
	lastKeyframe     media.Unit
	hasInit          bool
	hasKeyframe      bool
	isLive           bool
}

// Manager shares one FFmpeg process across viewers of the same normalized RTSP URL.
type Manager struct {
	config    config.Config
	start     pipelineStarter
	mu        sync.Mutex
	pipelines map[[32]byte]*pipeline
	closed    bool
	nextID    atomic.Uint64
	workers   sync.WaitGroup
}

type pipelineSession interface {
	Output() <-chan media.Unit
	Wait() error
	Close()
}

type pipelineStarter func(context.Context, string) (pipelineSession, error)

// NewManager creates an in-memory shared-pipeline manager.
func NewManager(cfg config.Config, runner *ffmpeg.Runner) *Manager {
	return newManager(cfg, func(ctx context.Context, source string) (pipelineSession, error) {
		return runner.Start(ctx, source)
	})
}

func newManager(cfg config.Config, start pipelineStarter) *Manager {
	return &Manager{
		config:    cfg,
		start:     start,
		pipelines: make(map[[32]byte]*pipeline),
	}
}

// Subscribe joins an existing pipeline or starts one for this RTSP URL.
func (m *Manager) Subscribe(source string) (*Subscription, error) {
	key, normalized := streamIdentity(source)
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.closed {
		return nil, ErrManagerClosed
	}

	p := m.pipelines[key]
	if p != nil && p.stopping {
		return nil, ErrCapacity
	}
	if p != nil && len(p.subscribers) >= m.config.MaxViewersPerPipeline {
		return nil, ErrCapacity
	}
	if p == nil {
		if len(m.pipelines) >= m.config.MaxActivePipelines {
			return nil, ErrCapacity
		}
		ctx, cancel := context.WithCancel(context.Background())
		p = &pipeline{
			key:         key,
			source:      normalized,
			ctx:         ctx,
			cancel:      cancel,
			subscribers: make(map[uint64]*Subscription),
			wake:        make(chan struct{}, 1),
		}
		m.pipelines[key] = p
	}
	if p.idleTimer != nil {
		p.idleTimer.Stop()
		p.idleTimer = nil
		p.idleGeneration++
	}

	queue := make(chan Event, m.config.SubscriberQueueSize)
	subscription := &Subscription{
		Events:         queue,
		done:           make(chan struct{}),
		queue:          queue,
		manager:        m,
		pipeline:       p,
		id:             m.nextID.Add(1),
		maxQueuedBytes: int64(m.config.SubscriberQueueBytes),
	}
	if p.hasInit {
		unit := p.init
		if !subscription.enqueue(Event{Unit: &unit}) {
			if len(p.subscribers) == 0 {
				m.markIdleLocked(p)
			}
			return nil, ErrCapacity
		}
	}
	if p.hasKeyframe {
		unit := p.lastKeyframe
		if !subscription.enqueue(Event{Unit: &unit}) {
			if len(p.subscribers) == 0 {
				m.markIdleLocked(p)
			}
			return nil, ErrCapacity
		}
	}
	p.subscribers[subscription.id] = subscription
	if p.waitingForViewer {
		select {
		case p.wake <- struct{}{}:
		default:
		}
	}
	if !p.workerStarted {
		p.workerStarted = true
		m.workers.Add(1)
		go m.run(p)
	}
	return subscription, nil
}

func (m *Manager) detach(s *Subscription, reason error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if current := s.pipeline.subscribers[s.id]; current != s {
		s.finish(reason)
		return
	}
	delete(s.pipeline.subscribers, s.id)
	s.finish(reason)
	if len(s.pipeline.subscribers) == 0 {
		m.markIdleLocked(s.pipeline)
	}
}

func (m *Manager) markIdleLocked(p *pipeline) {
	if len(p.subscribers) != 0 || p.idleTimer != nil {
		return
	}
	p.idleGeneration++
	generation := p.idleGeneration
	p.idleTimer = time.AfterFunc(m.config.PipelineIdleTimeout, func() {
		m.expireIdle(p, generation)
	})
}

func (m *Manager) expireIdle(p *pipeline, generation uint64) {
	m.mu.Lock()
	if m.pipelines[p.key] != p || p.idleGeneration != generation || len(p.subscribers) != 0 {
		m.mu.Unlock()
		return
	}
	p.stopping = true
	p.idleTimer = nil
	p.cancel()
	m.mu.Unlock()
}

func (m *Manager) run(p *pipeline) {
	defer m.workers.Done()
	defer m.workerExited(p)
	retries := 0
	for {
		if !m.waitForViewer(p) {
			return
		}
		m.resetMedia(p)
		session, err := m.start(p.ctx, p.source)
		liveFor := time.Duration(0)
		if err == nil {
			err, liveFor = m.consume(p, session)
		}
		if p.ctx.Err() != nil {
			return
		}
		if !m.hasViewers(p) {
			retries = 0
			m.resetMedia(p)
			if !m.waitForViewer(p) {
				return
			}
			continue
		}
		if liveFor >= 2*m.config.FFmpegStallTimeout {
			retries = 0
		}
		if errors.Is(err, ffmpeg.ErrPermanentSource) || retries >= m.config.FFmpegRestartMaxAttempts {
			m.fail(p, ErrPipelineFailed)
			return
		}
		retries++
		m.resetMedia(p)
		m.publishState(p, "reconnecting")
		if !m.waitRetry(p, retryDelay(retries)) {
			return
		}
	}
}

func (m *Manager) workerExited(p *pipeline) {
	m.mu.Lock()
	if m.pipelines[p.key] == p && p.stopping && len(p.subscribers) == 0 {
		delete(m.pipelines, p.key)
	}
	m.mu.Unlock()
}

func (m *Manager) consume(p *pipeline, session pipelineSession) (error, time.Duration) {
	started := time.Now()
	for {
		select {
		case <-p.ctx.Done():
			session.Close()
			_ = session.Wait()
			return p.ctx.Err(), time.Since(started)
		case unit, ok := <-session.Output():
			if !ok {
				return session.Wait(), time.Since(started)
			}
			if unit.Initialization {
				m.publishInit(p, unit)
			} else {
				m.publishMedia(p, unit)
			}
		}
	}
}

func (m *Manager) waitForViewer(p *pipeline) bool {
	for {
		m.mu.Lock()
		hasViewers := len(p.subscribers) > 0
		p.waitingForViewer = !hasViewers
		m.mu.Unlock()
		if hasViewers {
			return true
		}
		select {
		case <-p.ctx.Done():
			return false
		case <-p.wake:
		}
	}
}

func (m *Manager) hasViewers(p *pipeline) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(p.subscribers) > 0
}

func (m *Manager) waitRetry(p *pipeline, delay time.Duration) bool {
	timer := time.NewTimer(delay)
	defer timer.Stop()
	select {
	case <-p.ctx.Done():
		return false
	case <-p.wake:
		return true
	case <-timer.C:
		return m.waitForViewer(p)
	}
}

func (m *Manager) resetMedia(p *pipeline) {
	m.mu.Lock()
	p.hasInit = false
	p.hasKeyframe = false
	p.isLive = false
	p.init = media.Unit{}
	p.lastKeyframe = media.Unit{}
	m.mu.Unlock()
}

func (m *Manager) publishInit(p *pipeline, unit media.Unit) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.pipelines[p.key] != p {
		return
	}
	p.init = unit
	p.hasInit = true
	p.hasKeyframe = false
	p.isLive = false
	m.broadcastLocked(p, Event{Unit: &unit})
}

func (m *Manager) publishMedia(p *pipeline, unit media.Unit) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.pipelines[p.key] != p {
		return
	}
	if unit.Keyframe {
		p.lastKeyframe = unit
		p.hasKeyframe = true
	}
	if !p.isLive {
		p.isLive = true
		m.broadcastLocked(p, Event{State: "live"})
	}
	m.broadcastLocked(p, Event{Unit: &unit})
}

func (m *Manager) publishState(p *pipeline, state string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.pipelines[p.key] == p {
		m.broadcastLocked(p, Event{State: state})
	}
}

func (m *Manager) broadcastLocked(p *pipeline, event Event) {
	for id, subscription := range p.subscribers {
		if !subscription.enqueue(event) {
			delete(p.subscribers, id)
			subscription.finish(ErrSlowSubscriber)
		}
	}
	if len(p.subscribers) == 0 {
		m.markIdleLocked(p)
	}
}

func (m *Manager) fail(p *pipeline, reason error) {
	m.mu.Lock()
	if m.pipelines[p.key] == p {
		delete(m.pipelines, p.key)
		if p.idleTimer != nil {
			p.idleTimer.Stop()
		}
		for id, subscription := range p.subscribers {
			delete(p.subscribers, id)
			subscription.finish(reason)
		}
		p.cancel()
	}
	m.mu.Unlock()
}

// Close cancels every FFmpeg process and waits for the pipeline workers.
func (m *Manager) Close(ctx context.Context) error {
	m.mu.Lock()
	if !m.closed {
		m.closed = true
		for key, p := range m.pipelines {
			delete(m.pipelines, key)
			if p.idleTimer != nil {
				p.idleTimer.Stop()
			}
			for id, subscription := range p.subscribers {
				delete(p.subscribers, id)
				subscription.finish(ErrManagerClosed)
			}
			p.cancel()
		}
	}
	m.mu.Unlock()

	done := make(chan struct{})
	go func() {
		m.workers.Wait()
		close(done)
	}()
	select {
	case <-done:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

func streamIdentity(source string) ([32]byte, string) {
	u, err := url.Parse(source)
	if err != nil {
		return sha256.Sum256([]byte(source)), source
	}
	u.Scheme = strings.ToLower(u.Scheme)
	host := strings.ToLower(u.Hostname())
	port := u.Port()
	if (u.Scheme == "rtsp" && port == "554") || (u.Scheme == "rtsps" && port == "322") {
		port = ""
	}
	if port != "" {
		u.Host = net.JoinHostPort(host, port)
	} else if strings.Contains(host, ":") {
		u.Host = "[" + host + "]"
	} else {
		u.Host = host
	}
	identity := u.String()
	return sha256.Sum256([]byte(identity)), identity
}

func retryDelay(attempt int) time.Duration {
	delay := time.Second << min(attempt-1, 4)
	return min(delay, 15*time.Second)
}
