
## Deferred from: code review of epic E05 (2026-12-27)

- `src/server/server.ts:151`: the Content Security Policy has no `frame-ancestors 'none'`, and responses have no `Cross-Origin-Resource-Policy: same-origin`.
