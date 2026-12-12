Released: 2026-07-30

### Bug Fixes

- Kill the flash of the default look on soft navigation with theme packs — the matching pack stylesheet link is now injected into the incoming document before zfb's SPA head swap, so the already-loaded link persists instead of being removed and refetched (da3c9d9)

### Other Changes

- Lock in theme-pack link non-removal across SPA navigation and history traversal with e2e coverage (a6dbcfd, 1cee0df, 8615097)
- Bump the zfb family to 0.1.0-next.99 (d48d2e1)