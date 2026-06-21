# AGENTS.md - electron-go-proxy-lab

This repository is a public, sanitized lab. Keep it small, understandable, and safe.

## Rules

- Do not add product-specific Orion code.
- Do not add TLS interception, fingerprinting, credential handling, licensing, billing, or updater logic.
- Keep the Go sidecar generic and local-only.
- Renderer code must use preload APIs only; never expose raw Node APIs.
- Prefer explicit lifecycle states: idle, starting, running, stopping, stopped, error.
- Any new sidecar endpoint must be documented in `docs/architecture.md`.

## Commands

```bash
npm run build:sidecar:current
npm run typecheck
npm run dev
```
