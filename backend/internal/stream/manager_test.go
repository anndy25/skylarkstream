package stream

import (
	"context"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"rtsp-stream-viewer/internal/config"
	"rtsp-stream-viewer/internal/ffmpeg"
	"rtsp-stream-viewer/internal/media"
)

type fakePipelineSession struct {
	units chan media.Unit
	done  chan struct{}
	once  sync.Once
	err   error
}

func newFakePipelineSession() *fakePipelineSession {
	return &fakePipelineSession{units: make(chan media.Unit, 16), done: make(chan struct{})}
}

func (s *fakePipelineSession) Output() <-chan media.Unit { return s.units }
func (s *fakePipelineSession) Wait() error {
	<-s.done
	return s.err
}
func (s *fakePipelineSession) Close() { s.End(context.Canceled) }
func (s *fakePipelineSession) End(err error) {
	s.once.Do(func() {
		s.err = err
		close(s.units)
		close(s.done)
	})
}

func testManagerConfig() config.Config {
	return config.Config{
		MaxActivePipelines:       1,
		MaxViewersPerPipeline:    2,
		SubscriberQueueSize:      3,
		SubscriberQueueBytes:     1024,
		PipelineIdleTimeout:      30 * time.Millisecond,
		FFmpegRestartMaxAttempts: 1,
		FFmpegStallTimeout:       time.Second,
	}
}

func TestManagerSharesPipelineAndReusesDuringIdleGrace(t *testing.T) {
	var starts atomic.Int32
	manager := newManager(testManagerConfig(), func(context.Context, string) (pipelineSession, error) {
		starts.Add(1)
		return newFakePipelineSession(), nil
	})
	first, err := manager.Subscribe("rtsp://camera.example:554/live")
	if err != nil {
		t.Fatal(err)
	}
	second, err := manager.Subscribe("RTSP://CAMERA.EXAMPLE/live")
	if err != nil {
		t.Fatal(err)
	}
	waitFor(t, func() bool { return starts.Load() == 1 })
	if _, err := manager.Subscribe("rtsp://camera.example/live"); err != ErrCapacity {
		t.Fatalf("third subscription error = %v, want ErrCapacity", err)
	}

	first.Close()
	second.Close()
	third, err := manager.Subscribe("rtsp://camera.example/live")
	if err != nil {
		t.Fatalf("reconnect during idle grace: %v", err)
	}
	time.Sleep(50 * time.Millisecond)
	if starts.Load() != 1 {
		t.Fatalf("started %d pipelines, want one shared process", starts.Load())
	}

	third.Close()
	waitFor(t, func() bool {
		manager.mu.Lock()
		defer manager.mu.Unlock()
		return len(manager.pipelines) == 0
	})
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	if err := manager.Close(ctx); err != nil {
		t.Fatalf("Manager.Close() error = %v", err)
	}
}

func TestManagerDisconnectsOnlySlowSubscriber(t *testing.T) {
	process := newFakePipelineSession()
	manager := newManager(testManagerConfig(), func(context.Context, string) (pipelineSession, error) {
		return process, nil
	})
	slow, err := manager.Subscribe("rtsp://camera.example/live")
	if err != nil {
		t.Fatal(err)
	}
	fast, err := manager.Subscribe("rtsp://camera.example/live")
	if err != nil {
		t.Fatal(err)
	}
	drainDone := make(chan struct{})
	go func() {
		defer close(drainDone)
		for {
			select {
			case event := <-fast.Events:
				fast.Release(event)
			case <-fast.Done():
				return
			}
		}
	}()

	process.units <- media.Unit{Initialization: true, Data: []byte("init")}
	waitFor(t, func() bool { return len(slow.queue) == 1 && len(fast.queue) == 0 })
	process.units <- media.Unit{Keyframe: true, Data: []byte("fragment-1")}
	waitFor(t, func() bool { return len(slow.queue) == 3 && len(fast.queue) == 0 })
	process.units <- media.Unit{Keyframe: true, Data: []byte("fragment-2")}
	select {
	case <-slow.Done():
	case <-time.After(time.Second):
		t.Fatal("slow subscription was not disconnected")
	}
	if err := slow.Err(); err != ErrSlowSubscriber {
		t.Fatalf("slow subscription error = %v, want ErrSlowSubscriber", err)
	}
	select {
	case <-fast.Done():
		t.Fatalf("fast subscription ended: %v", fast.Err())
	default:
	}

	fast.Close()
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	if err := manager.Close(ctx); err != nil {
		t.Fatalf("Manager.Close() error = %v", err)
	}
	<-drainDone
}

func TestManagerSerializesSimultaneousPipelineCreation(t *testing.T) {
	cfg := testManagerConfig()
	cfg.MaxViewersPerPipeline = 20
	var starts atomic.Int32
	manager := newManager(cfg, func(context.Context, string) (pipelineSession, error) {
		starts.Add(1)
		return newFakePipelineSession(), nil
	})
	const viewers = 10
	type result struct {
		sub *Subscription
		err error
	}
	results := make(chan result, viewers)
	var ready sync.WaitGroup
	ready.Add(viewers)
	for range viewers {
		go func() {
			ready.Done()
			subscription, err := manager.Subscribe("rtsp://camera.example/live")
			results <- result{sub: subscription, err: err}
		}()
	}
	ready.Wait()
	subscriptions := make([]*Subscription, 0, viewers)
	for range viewers {
		item := <-results
		if item.err != nil {
			t.Fatal(item.err)
		}
		subscriptions = append(subscriptions, item.sub)
	}
	waitFor(t, func() bool { return starts.Load() == 1 })
	manager.mu.Lock()
	pipelineCount := len(manager.pipelines)
	manager.mu.Unlock()
	if pipelineCount != 1 {
		t.Fatalf("created %d pipeline entries, want one", pipelineCount)
	}
	for _, subscription := range subscriptions {
		subscription.Close()
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	if err := manager.Close(ctx); err != nil {
		t.Fatalf("Manager.Close() error = %v", err)
	}
}

func TestManagerRetriesAndReportsTerminalFailure(t *testing.T) {
	cfg := testManagerConfig()
	cfg.FFmpegRestartMaxAttempts = 1
	started := make(chan *fakePipelineSession, 2)
	manager := newManager(cfg, func(context.Context, string) (pipelineSession, error) {
		session := newFakePipelineSession()
		started <- session
		return session, nil
	})
	subscription, err := manager.Subscribe("rtsp://camera.example/live")
	if err != nil {
		t.Fatal(err)
	}
	first := <-started
	first.End(errors.New("temporary source failure"))
	select {
	case event := <-subscription.Events:
		if event.State != "reconnecting" {
			t.Fatalf("first recovery state = %q, want reconnecting", event.State)
		}
	case <-time.After(time.Second):
		t.Fatal("missing reconnecting state")
	}
	second := <-started
	second.End(errors.New("temporary source failure"))
	select {
	case <-subscription.Done():
	case <-time.After(time.Second):
		t.Fatal("subscription did not end after the configured retry limit")
	}
	if err := subscription.Err(); err != ErrPipelineFailed {
		t.Fatalf("terminal subscription error = %v, want ErrPipelineFailed", err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	if err := manager.Close(ctx); err != nil {
		t.Fatalf("Manager.Close() error = %v", err)
	}
}

func TestManagerDoesNotRetryPermanentSourceFailure(t *testing.T) {
	var starts atomic.Int32
	manager := newManager(testManagerConfig(), func(context.Context, string) (pipelineSession, error) {
		starts.Add(1)
		session := newFakePipelineSession()
		session.End(ffmpeg.ErrPermanentSource)
		return session, nil
	})
	subscription, err := manager.Subscribe("rtsp://camera.example/live")
	if err != nil {
		t.Fatal(err)
	}
	select {
	case <-subscription.Done():
	case <-time.After(time.Second):
		t.Fatal("permanent source failure was not reported")
	}
	if starts.Load() != 1 {
		t.Fatalf("started %d sessions for a permanent failure, want one", starts.Load())
	}
	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	if err := manager.Close(ctx); err != nil {
		t.Fatalf("Manager.Close() error = %v", err)
	}
}

func waitFor(t *testing.T, condition func() bool) {
	t.Helper()
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if condition() {
			return
		}
		time.Sleep(time.Millisecond)
	}
	t.Fatal("condition was not met before timeout")
}
