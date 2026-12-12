Released: 2026-12-01

### Bug Fixes

- Root-hosted MCP sites register the AI Catalog at the literal `/.well-known/ai-catalog.json` URL using ZFB 8.1.2.
- Development sites with a non-root base serve the search index, llms text, and document history at URLs containing the base path once.

### Other Changes

- The minimum supported versions of `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` are now 8.1.2.
- Fixed `createRouteContextLoader` and `createChromeLoader` sharing a route context across independent content providers that report the same revision (for example two memory providers both at `memory@m1`). A context is now reused only when the revision, the docs collection names and the arrays `content.list()` returned all match. Views over the same snapshot still share one context, and at most four contexts are kept. zfb's native host provider, which the `zfb dev` server uses, opens a new generation per view, so in development the context is rebuilt on every request.