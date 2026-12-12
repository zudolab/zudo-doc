Released: 2026-12-08

### Breaking Changes

- The initializer and generated projects require Node.js 26.13.1 or later. Generated `package.json` files declare `engines.node` as `>=26.13.1`.
- Generated pnpm settings live in `pnpm-workspace.yaml`. Install scripts are approved with `allowBuilds`. `trustPolicyExclude` lists `undici-types@6.21.0`. A generated project no longer includes `.npmrc`.
- Scaffold pins for `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` are `^16.0.0`.

### Other Changes

- New projects pin the ZFB family to 8.2.0: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected.
- New projects with the design token panel enabled pin ZDTP 0.10.4.
- The MCP preset pins Wrangler 4.171.1.