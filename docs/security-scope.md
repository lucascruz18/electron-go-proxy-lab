# Security And Scope

This repository is intentionally small and sanitized.

## Public Scope

Included:

- Electron process lifecycle pattern.
- Go sidecar readiness handshake.
- Local health endpoint.
- IPC bridge.
- Cross-platform build scripts.
- Documentation for packaging and shutdown behavior.

Excluded:

- TLS interception.
- Certificate authority generation.
- Browser fingerprinting.
- Upstream proxy credentials.
- Product licensing.
- Private API clients.
- Billing, auth, updater, analytics, or customer data.

## Local Binding

The sidecar binds to `127.0.0.1`, not `0.0.0.0`. It is a local helper process, not a network
service meant to accept remote traffic.

## Renderer Boundary

The renderer uses preload only. It cannot spawn processes or access Node APIs directly.

## Credential Policy

Do not add real credentials, `.env`, tokens, API keys, browser profile data, or logs with private
traffic to this repository.
