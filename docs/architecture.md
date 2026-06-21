# Architecture

This lab demonstrates a desktop sidecar lifecycle.

## Components

```txt
Renderer
  - Shows controls and status.
  - Calls only the preload bridge.

Preload
  - Exposes `window.lab.sidecar`.
  - Uses `ipcRenderer.invoke` internally.

Main process
  - Owns the sidecar process.
  - Registers IPC handlers.
  - Resolves platform-specific binary paths.
  - Reads the readiness handshake.
  - Stops the sidecar before app quit.

Go sidecar
  - Binds to `127.0.0.1:0`.
  - Writes one JSON readiness line to stdout.
  - Writes logs to stderr.
  - Serves `/healthz`, `/echo`, and `/metrics`.
  - Handles SIGTERM/SIGINT.
```

## Startup Sequence

```txt
1. Renderer asks preload to start sidecar.
2. Preload invokes `sidecar:start`.
3. Main process spawns the platform binary.
4. Go sidecar binds an ephemeral local port.
5. Go sidecar writes `{ ready, port, version, pid }` to stdout.
6. Main process resolves the start promise.
7. Renderer displays the running state and port.
```

## Shutdown Sequence

```txt
1. Renderer asks preload to stop sidecar, or Electron receives before-quit.
2. Main process sends SIGTERM.
3. Go sidecar shuts down the HTTP server with a timeout.
4. If the child does not exit, Electron sends SIGKILL after 3 seconds.
5. Main process clears port, version, pid, and process handle.
```

## Binary Resolution

Development lookup:

```txt
resources/bin/lab-sidecar-${platform}-${arch}
```

Production lookup:

```txt
process.resourcesPath/bin/lab-sidecar-${platform}-${arch}
```

This split lets the app run locally during development and still work after packaging when the
binary is copied into `extraResources`.

## IPC Surface

The renderer gets only four commands:

```ts
window.lab.sidecar.start()
window.lab.sidecar.stop()
window.lab.sidecar.status()
window.lab.sidecar.health()
```

The renderer does not get filesystem, process, shell, or network primitives.
