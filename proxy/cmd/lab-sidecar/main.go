package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"sync/atomic"
	"syscall"
	"time"
)

const version = "0.1.0"

type readyMessage struct {
	Ready   bool   `json:"ready"`
	Port    int    `json:"port"`
	Version string `json:"version"`
	PID     int    `json:"pid"`
}

type healthResponse struct {
	OK        bool   `json:"ok"`
	Version   string `json:"version"`
	UptimeMS  int64  `json:"uptimeMs"`
	RequestID uint64 `json:"requestId"`
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("content-type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		log.Printf("write_json_failed error=%q", err)
	}
}

func main() {
	log.SetOutput(os.Stderr)
	log.SetFlags(log.LstdFlags | log.Lmicroseconds)

	startedAt := time.Now()
	var requestCount atomic.Uint64

	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, healthResponse{
			OK:        true,
			Version:   version,
			UptimeMS:  time.Since(startedAt).Milliseconds(),
			RequestID: requestCount.Add(1),
		})
	})

	mux.HandleFunc("/echo", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"method":    r.Method,
			"path":      r.URL.Path,
			"query":     r.URL.RawQuery,
			"requestId": requestCount.Add(1),
		})
	})

	mux.HandleFunc("/metrics", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]any{
			"requests": requestCount.Load(),
			"uptimeMs": time.Since(startedAt).Milliseconds(),
		})
	})

	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		log.Fatalf("listen_failed error=%q", err)
	}

	port := listener.Addr().(*net.TCPAddr).Port
	server := &http.Server{
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		if err := server.Serve(listener); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("server_failed error=%q", err)
		}
	}()

	ready := readyMessage{
		Ready:   true,
		Port:    port,
		Version: version,
		PID:     os.Getpid(),
	}
	if err := json.NewEncoder(os.Stdout).Encode(ready); err != nil {
		log.Fatalf("ready_message_failed error=%q", err)
	}

	log.Printf("sidecar_ready addr=%s version=%s", listener.Addr().String(), version)

	signals := make(chan os.Signal, 1)
	signal.Notify(signals, syscall.SIGINT, syscall.SIGTERM)
	received := <-signals
	log.Printf("shutdown_requested signal=%s", received.String())

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := server.Shutdown(ctx); err != nil {
		log.Printf("shutdown_failed error=%q", err)
		os.Exit(1)
	}

	fmt.Fprintln(os.Stderr, "shutdown_complete")
}
