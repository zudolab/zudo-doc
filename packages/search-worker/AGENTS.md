# search-worker

Opt-in Cloudflare Worker that serves a server-side search API for API consumers and very large doc bases. The primary search is the in-browser widget (`pages/lib/_search-widget.tsx`); both read the same `search-index.json` emitted by the `@takazudo/zudo-doc/plugins/search-index` plugin.

## Key Design Decisions

- **The host does NOT use MiniSearch.** The widget runs its own word-match scoring; `minisearch` is this package's dependency only. They share the index, not the engine, so results can differ by design (Worker config: `prefix: true, fuzzy: 0.2, boost: { title: 3, description: 2 }`).
- **Additive, not a replacement** — the client widget serves most users.
- **Index from the deployed site** (`${DOCS_SITE_URL}/search-index.json`), cached for 5 minutes; an isolate recycle also clears it.
- **Rate-limit keys never store raw IPs:** `hash-ip.ts` uses HMAC-SHA-256 when the optional `IP_HASH_SECRET` secret is set, unsalted SHA-256 otherwise (#2038).
- All responses, including errors, carry CORS headers (exposing `Retry-After`); errors use `{ error: string }`.

## Configuration gotchas

- `DOCS_SITE_URL` lives in this package's own `wrangler.toml` `[vars]`, separate from the main worker's. A Cloudflare **dashboard** override shadows the file value and persists across deploys — clear or replace it when redeploying.
- `RATE_LIMIT` is a KV namespace **separate from the main worker's**. `wrangler.toml` ships a placeholder id; see `README.md` for creating it (deploying the placeholder fails with error 10042).
