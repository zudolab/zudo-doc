# Starter Template Demos Runbook

The three `create-zudo-doc` starter templates are deployed as hosted demos (epic #4940, #4943). Each demo is generated through the real, **packed** initializer from the current tree, so the demos double as initializer integration tests.

| Template | Cloudflare Worker | Hostname |
| --- | --- | --- |
| `minimal` | `zudo-doc-demo-minimal` | https://zudo-doc-demo-minimal.zudolab.dev/ |
| `standard` | `zudo-doc-demo-standard` | https://zudo-doc-demo-standard.zudolab.dev/ |
| `icon-navs` | `zudo-doc-demo-icon-navs` | https://zudo-doc-demo-icon-navs.zudolab.dev/ |

All three are scaffolded as the project `my-docs`. The single source of truth for templates, Worker names, hostnames, expected pages and secret names is `scripts/demos/config.mjs`; the workflows and this table follow it.

## Commands

Each command takes an optional template id (`minimal`, `standard`, `icon-navs`) and defaults to `all`.

| Command | What it does |
| --- | --- |
| `pnpm demos:generate [id]` | Builds and packs `@takazudo/zudo-doc-history-server`, `@takazudo/zudo-doc` and `create-zudo-doc`, installs the packed `create-zudo-doc` into a runner dir, scaffolds each demo with `--template <id> --yes --no-install --no-git --pm pnpm --lang en`, rewrites the project's `@takazudo/zudo-doc` / history-server dependencies to the tarballs, installs with pnpm, and commits the project to a fresh Git repo. Writes `demo-manifest.json` with the tarball versions and checksums and the resolved zfb, zudo-doc and TypeScript versions. |
| `pnpm demos:build [id]` | Runs the project's `zfb build` with doc-history JSON generation on, then writes `dist/_headers` (noindex) and the Worker config `wrangler.jsonc`. |
| `pnpm demos:verify [id]` | Asserts on the built output (below) and writes `verified.json` with a digest of `dist/` and `wrangler.jsonc`. |
| `pnpm demos:preview [id] [--port=8791]` | Serves the built demo with `wrangler dev` against its generated config: real Workers Static Assets 404 page, trailing-slash redirects and `_headers`. With `all`, the demos use ports 10 apart (8791, 8801, 8811). |
| `pnpm demos:deploy <id>` | Deploys a verified demo. It needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and it refuses output whose digest differs from `verified.json`. |

Output goes to `$ZUDO_DOC_DEMOS_DIR`. When that is unset, it goes to `$RUNNER_TEMP/zudo-doc-demos`, or to `<os tmpdir>/zudo-doc-demos` locally. The directory must be outside the repository, and the scripts refuse a path inside it. The layout:

```
zudo-doc-demos/
  packs/*.tgz              candidate tarballs
  runner/                  the installed, packed create-zudo-doc
  <id>/my-docs/            generated project (dist/ after build)
  <id>/demo-manifest.json  versions actually used
  <id>/wrangler.jsonc      generated Worker config
  <id>/verified.json       verification stamp
```

### What verify checks

- The exact HTML page set: the home page, `404.html`, and the doc pages listed in `config.mjs`. Minimal has 1 doc page; Standard and Icon Navs have the same 10.
- Standard and Icon Navs content parity, when both are built: identical MDX sources, identical `llms-full.txt` and `search-index.json`, and the same page set.
- Category icon SVGs and `/_zd/category-icons/` assets appear only in Icon Navs. Each icon is assigned to its own region (header nav, home grid, desktop sidebar, mobile drawer, page content), so one region can't satisfy another's check. Every Icon Navs page has exactly the three mapped icons in the header nav, the home grid has one per category, each category's sidebar shows its icon, and every `<use href>` sprite resolves.
- Every page of every demo has exactly one footer copyright, `Copyright © <current year> Your Name. Built with zudo-doc.`, whose only link is `zudo-doc` → `https://zudo-doc.zudolab.dev/`.
- Every root-relative `href`/`src`/`srcset` in every page, and every CSS `url()`, resolves in `dist/` with Workers `auto-trailing-slash` semantics.
- Every DocHistory island has its `doc-history/<slug>.json`. Minimal has no DocHistory islands.
- No canonical or `og:url` points at another host.
- The project's own `check:links` passes with `--strict-broken --strict-absolute --strict-anchors`.
- The project's own `check` (`zfb check`) passes, and so does `tsc --noEmit --skipLibCheck false`. The second run is needed because the shipped `tsconfig.base.json` enables `skipLibCheck`, so package declaration errors can't hide behind it.
- The hosting files are in place: `dist/_headers`, `dist/robots.txt`, and a `wrangler.jsonc` that matches `config.mjs`, has no bindings, routes or vars, and passes a credential-free `wrangler deploy --dry-run`.

## Hosting decisions

- **Static only.** The Worker config has `name`, `compatibility_date`, `workers_dev = false`, `preview_urls = false` and `assets` (`not_found_handling = "404-page"`, `html_handling = "auto-trailing-slash"`). It has no `main`, no D1, KV, R2, Durable Object or AI bindings, no vars and no secrets.
- **Doc history.** Standard and Icon Navs enable `docHistory`, whose island fetches `/doc-history/<slug>.json`. Generate commits each project with the identity `zudo-doc demo` and the source commit's date. Build sets `GEN_DOC_HISTORY=1` so the JSON is emitted into `dist/`. The demo therefore shows reproducible Created/Updated metadata and makes no failing history requests.
- **No indexing.** `dist/_headers` sends `X-Robots-Tag: noindex` on every path. The package-generated `robots.txt` (`Allow: /`) is left as is: blocking crawling would stop crawlers from seeing the `noindex` header. The initializer's output is not changed for this.
- **Canonical URLs.** The demos set no `siteUrl`, so the build emits no `<link rel="canonical">`, no `og:url` and no `sitemap.xml`. Verify confirms that no canonical points at another host.

### Custom domains survive redeploys (Wrangler 4.172.1)

The generated config has no `routes`. In the pinned Wrangler (`wrangler-dist/cli.js`, `triggersDeploy`), the routes API (`publishRoutes`) and the custom-domains API (`publishCustomDomains`) are called only when the config lists routes or custom domains. With none, `wrangler deploy` uploads a new version and then only syncs the workers.dev and Preview URL settings. A custom domain attached in the dashboard is never read, changed or removed.

Do not add `routes` or `custom_domain` entries to the demo config. When custom domains are configured, Wrangler sends the configured list as the full state (`domains/changeset?replace_state=true`, then `PUT domains/records` with `override_scope: true`). In non-interactive CI it also overrides conflicting origins and DNS records. That is exactly the DNS and route management CI must not do.

## GitHub Actions

| Workflow | File | Trigger | Secrets |
| --- | --- | --- | --- |
| Starter Demos Verify | `.github/workflows/demos-verify.yml` | PRs to `main` / `base/**` touching the packages, `scripts/demos/`, the demo workflows, or the manifests and lockfile | none |
| Starter Demos Deploy | `.github/workflows/demos-deploy.yml` | push to `main` on the same paths, plus `workflow_dispatch` | `CF_ZUDO_DOC_DEMOS_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |

- **Verify** runs the job "Starter Demos (generate, build, verify)", which handles all three demos in one job so the parity check can compare them. It uses no live domains, and it uploads the manifests, stamps and Worker configs as the `starter-demo-manifests` artifact. It is path-filtered, so it is not in `.required-checks-manifest`, which tracks `pr-checks.yml` only.
- **Deploy** has a `template` input: `all` (the default), `minimal`, `standard` or `icon-navs`. The "Select demo targets" job builds the matrix from `config.mjs`. Each "Deploy `<id>` demo" leg generates, builds, verifies, and then deploys its demo. The matrix has `fail-fast: false`, and each template has its own concurrency group, `starter-demo-deploy-<id>`, with `cancel-in-progress: false`. Each leg's job summary lists the Worker, URL, Worker version ID, source commit, package versions and a custom-domain reachability probe. The probe only warns, because a freshly created Worker has no domain yet.
- **Secrets.** `CF_ZUDO_DOC_DEMOS_TOKEN` is mapped to `CLOUDFLARE_API_TOKEN` only in the deploy step. It must be a token dedicated to the demo Workers, never the production `CLOUDFLARE_API_TOKEN`. A unit test (`scripts/__tests__/demos-workflows.test.ts`) fails if the workflow references the production secret.
- **Independence.** The showcase deploy (`main-deploy.yml`, group `production-deploy`) does not wait for, depend on or share credentials with these workflows. A demo failure never blocks it.

## Operator setup (first deploy)

1. **Workers and token (done 2026-12-18).** The three Workers `zudo-doc-demo-minimal`, `zudo-doc-demo-standard` and `zudo-doc-demo-icon-navs` were pre-provisioned as private Workers with workers.dev and preview URLs disabled. `CF_ZUDO_DOC_DEMOS_TOKEN` holds a token with the Individual Workers Editor permission on those three Workers only, with no DNS or account administration access. `CLOUDFLARE_ACCOUNT_ID` is the existing repository secret. Never use the production token here. Tracked in #4945.
2. **If a token is ever recreated**, keep it scoped the same way. No zone permissions are needed, because CI manages no routes or DNS.
3. **First deploy.** Merging a change under the workflow's paths runs it automatically; otherwise run **Actions › Starter Demos Deploy › Run workflow** with `template = all`. The summary's reachability probe warns until step 4 is done, which is expected.
4. **Attach the hostnames.** For each Worker, open **Workers & Pages › `zudo-doc-demo-<id>` › Settings › Domains & Routes › Add › Custom domain** and enter `zudo-doc-demo-<id>.zudolab.dev`. The `zudolab.dev` zone must be on the same account. Cloudflare creates the DNS record and certificate.
5. **Confirm.** Re-run the workflow, or open the URLs. The summary should report `HTTP 200, X-Robots-Tag: noindex` for each demo, and an unknown path should return the styled 404 page with status 404.

## Recovery

- **A leg failed before deploy** (generate, build or verify). Nothing was uploaded, and the Worker keeps serving its previous version. Reproduce locally with `pnpm demos:generate <id> && pnpm demos:build <id> && pnpm demos:verify <id>`, then fix and push, or use **Re-run failed jobs**.
- **The deploy step failed.** Read the Wrangler output tail in the job summary.
  - Authentication errors mean the token or account ID is wrong. Fix the secrets.
  - A "refused" result means `dist/` or `wrangler.jsonc` changed after verify. That is a script bug; do not bypass it.
  - Otherwise, re-run the leg. The concurrency group guarantees that only one deploy per Worker runs.
- **A bad version is live.** Use **Workers & Pages › `<worker>` › Deployments › Rollback**, or run `pnpm exec wrangler rollback --name zudo-doc-demo-<id>` with the demo token. Then dispatch the workflow from a fixed commit.
- **A custom domain is missing.** Re-attach it as in setup step 4. Redeploys never remove it, so look for a manual dashboard change or a deleted Worker.
- **A Worker was deleted.** Dispatch the workflow for that template to recreate it, then re-attach its domain.
- **Token rotation.** Create a new token, update `CF_ZUDO_DOC_DEMOS_TOKEN`, dispatch `all`, then revoke the old token.
- **Retiring a demo.** Remove it from `DEMOS` in `scripts/demos/config.mjs` and from the dispatch options in `demos-deploy.yml`; a unit test keeps the two in sync. Then delete the Worker and its domain in the dashboard.
