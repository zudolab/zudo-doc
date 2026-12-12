Released: 2026-10-24

### Breaking Changes

- Generated projects now use the ZFB 5.0.1 family and zudo-doc 8.x. Upgrade existing projects' ZFB packages together; Node.js 24 remains the minimum.

### Other Changes

- The initializer and generated projects accept Node.js 24 or later without an upper version cap. Node 24 LTS remains the CI-verified line. (d5336a24b)
- Generated Cloudflare MCP projects use MCP SDK 1.32.2.