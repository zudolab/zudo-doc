// Local `pnpm preview` configuration for zfb 9's packaged Cloudflare preview
// (`zfb-adapter-cloudflare package --mode preview` + `zfb preview`).
//
// zfb 9 previews the adapter's generated dist/_worker.js through Workerd and
// requires this file; it no longer hands off to `wrangler dev`. The adapter
// only packages its own generated entry, so this is the adapter-only graph
// (the same shape as the PR preview service): the production
// worker-entry.ts, its AiChatDailySpendCap Durable Object, routes, and the
// RATE_LIMIT KV id stay in wrangler.toml, which production deploys keep
// using. Vars mirror wrangler.toml's [vars].
import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./dist/_worker.js" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "zudo-doc-local-preview",
    entrypoint,
    compatibilityDate: "2024-12-01",
    compatibilityFlags: ["nodejs_compat"],
    assets: { notFoundHandling: "404-page", runWorkerFirst: false },
    env: {
      ASSETS: bindings.assets(),
      RATE_LIMIT: bindings.kv(),
      DOCS_SITE_URL: bindings.text("https://zudo-doc.zudolab.dev"),
      RATE_LIMIT_PER_MINUTE: bindings.text("10"),
      RATE_LIMIT_PER_DAY: bindings.text("100"),
    },
  },
});
