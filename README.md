# electron-go-proxy-lab

A small, sanitized lab for running a Go sidecar process from Electron.

It demonstrates the operational pattern behind desktop apps that need a local helper process:
build the sidecar per platform, spawn it from Electron, wait for a JSON readiness handshake,
route calls through typed IPC, expose a health check, stream logs, and shut it down cleanly.

This is intentionally not a product dump. The sidecar is a generic local HTTP service, not a TLS
proxy, browser fingerprint engine, license system, or private Orion implementation.

## Why it exists

Electron is a strong shell for desktop UX, but some workloads are better handled by a native
process: networking, protocol adapters, long-running workers, platform-specific code, or
performance-sensitive services.

The hard part is not `spawn()`. The hard part is the lifecycle:

- finding the right binary in dev and production;
- starting on an ephemeral port;
- proving readiness before the UI uses it;
- forwarding structured logs;
- surfacing failures through IPC;
- stopping without orphan processes;
- packaging binaries for macOS, Linux, and Windows.

## Architecture

```txt
Renderer UI
  -> preload bridge
  -> Electron IPC handler
  -> SidecarProcess manager
  -> Go sidecar HTTP server
```

The Go process writes a single JSON line to stdout when ready:

```json
{ "ready": true, "port": 49321, "version": "0.1.0", "pid": 12345 }
```

Electron reads that line, stores the process handle, and exposes `start`, `stop`, and `status`
commands to the renderer through preload.

## Project structure

```txt
electron-go-proxy-lab/
├── src/
│   ├── main/sidecar/SidecarProcess.ts
│   ├── main/index.ts
│   ├── preload/index.ts
│   └── renderer/
├── proxy/
│   ├── cmd/lab-sidecar/main.go
│   └── scripts/
├── docs/
│   ├── architecture.md
│   └── security-scope.md
└── examples/
```

## Quickstart

Requirements:

- Node.js 20+
- Go 1.22+
- npm

```bash
npm install
npm run dev
```

Useful commands:

```bash
npm run build:sidecar:current
npm run typecheck
npm run build
```

`npm run build:sidecar:all` is available for release workflows, but it requires a Go toolchain
with cross-platform standard libraries available. The default `npm run build` only builds the
current platform sidecar.

## What this lab includes

- Electron main process that owns the sidecar lifecycle.
- Preload bridge with a narrow API surface.
- Renderer page with start/stop/status controls.
- Go sidecar with `/healthz`, `/echo`, and `/metrics` endpoints.
- JSON readiness handshake over stdout.
- Structured stderr logs.
- Cross-platform build scripts.
- Docs describing the architecture and security scope.

## What this lab excludes

- Real proxy routing.
- TLS interception or certificate generation.
- Browser fingerprinting.
- Upstream credential handling.
- Licensing, auth, billing, updater logic, or private product code.

## Design decisions

- The sidecar binds to `127.0.0.1:0`, letting the OS choose a free local port.
- Readiness is explicit: Electron waits for a JSON line before resolving `start()`.
- The renderer never gets raw Node access; it talks through preload.
- Shutdown is cooperative first (`SIGTERM`), then forced after a timeout.
- Production binary lookup is separate from development lookup.

## License

MIT
