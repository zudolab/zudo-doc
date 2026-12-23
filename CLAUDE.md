# zudo-doc

Current workspace state (verified 2026-12-23 against the package manifests, `pnpm-lock.yaml` and npm): `@takazudo/zudo-doc`, `@takazudo/zudo-doc-history-server` and `create-zudo-doc` are 19.1.4 in this tree. The previous release, 19.1.3, was the npm `latest` baseline when the 19.1.4 candidate was prepared. This tree pins the ZFB 10.1.0 family; package peer floors are `^10.1.0` (9.x is unsupported), and `create-zudo-doc` scaffolds pin `@takazudo/zfb` 10.1.0. ZFB 9.0.0 changed adapter-mode `zfb preview`: with `@takazudo/zfb-adapter-cloudflare` it no longer runs `wrangler dev` but serves the packaged Cloudflare Build Output in `.cloudflare/output/v1/` through Workerd, which needs `cloudflare.config.ts` and `zfb-adapter-cloudflare package --mode preview` after `zfb build`; the Wrangler minimum-version check and `ZFB_SKIP_WRANGLER_VERSION_CHECK` are gone, and `zfb build` stages and atomically publishes `dist/` when `cloudflare.config.ts` exists. The root `cloudflare.config.ts` is the local adapter-only preview config (`pnpm preview` packages first); production and PR-preview deploys still run Wrangler against `wrangler.toml`. ZFB 9.0.1 refreshes `zfb dev` pages for root `mdx-components.tsx` map changes and picks up files newly created under watched parent directories. ZFB 9.0.2 makes `getCloudflareContext()` throw outside a Worker request (`zfb dev` and build-time rendering) and points request reads at `ctx.request`. ZFB 9.0.3 makes adapter packaging accept a project root reached through a symlink. ZFB 9.1.0 adds zudo-wind utilities (gradient masks, language revision 15, rings, animation, gradients, filters, responsive containers, and theme tokens for animations, blurs, drop shadows and keyframes) and rejects conflicting wind defaults. `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, `@takazudo/zfb-adapter-cloudflare`, and `create-zfb` have no package-specific changes in 9.1.0. ZFB 9.2.0 is a bug-fix release: `zfb dev` serves `public/` directory indexes, public HTML verbatim and top-level error pages at their output paths; the build base-prefixes resource URLs, keeps inline whitespace when minifying and derives heading slugs from rendered heading text; `@takazudo/zfb-runtime` fixes client-router history and empty-fragment navigation and activates link prefetch from the ClientRouter shim; the four md-wasm WASM digests change because they embed the release version. `@takazudo/zfb-adapter-cloudflare` and `create-zfb` have no package-specific changes in 9.2.0. ZFB 10.0.0 is a major release: `zfb build` writes static output under decoded UTF-8 paths while route URLs, `route_key` and generated links keep the canonical percent-encoded form. Static page filenames containing `?` are rejected, and static page filenames with a leading `:` or any `*` are rejected as route syntax. A `public/` file at exactly a page's output path is skipped with a warning and the page wins. `@takazudo/zfb-runtime` tests a single-segment route regex constraint against the decoded param value, keeps Hono path matching across segments when a constraint can match `/`, canonically encodes wildcard segments mixed with reserved or non-ASCII text, and matches static route segments against the canonical percent-encoded spelling. `@takazudo/zfb-adapter-cloudflare`, `create-zfb`, and `@takazudo/zfb-md-wasm` have no package-specific changes. `@takazudo/zfb-runtime@10.1.0` requires `@takazudo/zfb` 10.1.0 exactly. ZFB 10.1.0 accepts the HTML `enterkeyhint` attribute in zudo-react and makes `zfb build` search ancestor installs after a partial project `node_modules`, so npm workspaces that hoist `@takazudo/zfb-runtime` resolve; the adapter only moves its `ignore` dependency. The workspace and standalone starters exclude `@takazudo/*` from pnpm trust downgrade checks. Verify the locally built Darwin carriers against the ZFB release commit and admitted digests on every update. ZFB 8.3.0 reports the prepared representation on the dev server's content-prepare line, carries a failed dev tick's page selection and entry-runner work into the next tick, and points CLI, package README, and scaffold template links at zfb.zudolab.dev. `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, `@takazudo/zfb-adapter-cloudflare`, and `create-zfb` have no package-specific changes in 8.3.0. ZFB 8.2.0 drops the macOS read-start mtime slack that flipped dev-server readiness after boot, refreshes yanked `pin-project-lite` and vulnerable `serde_json`, and points the missing Darwin binary diagnostic at the moved troubleshooting page. ZFB 8.1.5 reports startup progress and identifies dist seed pages, retains startup telemetry through server supervision, scopes the dist seed source header to the HTML the dev server serves, and suppresses the ready banner during graceful shutdown. `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, `@takazudo/zfb-adapter-cloudflare`, and `create-zfb` have no package-specific changes in 8.1.5 or 8.2.0. ZFB 8.1.4 keeps rendered pages when public files would overwrite them, including case-only collisions, serves encoded public filenames in preview while preserving middleware queries, and preserves reference links, soft breaks and root-relative links in Markdown and MDX. ZFB 8.1.3 has no package-specific changes. ZFB 8.1.2 gives concrete static routes priority over overlapping SSR routes in development. ZFB 8.1.1 bundles leading `.well-known` routes and serves injected SSR routes in dev. ZFB 8.1.0 added the opt-in `injectHeadAssets = false` page export for SSR responses. ZFB 8.0.0 removed the global `getCollection` / `getEntry` helpers. Pages read the per-request `ctx.content` view (`list` / `get` / `prepare` / `readSource`), `entry.id` replaces `entry.slug`, `getStaticProps` runs for every route and must return `{ props }`, and `createPageRouter` takes `content`. It exports `HostProviderOptions` / `createHostRuntimeProvider`, and `addVirtualModule` accepts `watchDirectories`. It also ships the persisted-focus scroll fix and still requires Node.js >= 26.15.0. Linux arm64 npm installs keep the native carrier (`@takazudo/zfb-linux-arm64-gnu`).  Linux x64, macOS and Windows npm installs keep a native carrier. ZFB still bundles natively with Rolldown, including TypeScript config and plugins; removed bundler selectors must stay unset. MCP scaffolds generate `cloudflare.config.ts` and pin the Cloudflare CLI `cf` 1.3.0, the same exact version as the root devDependency (no Wrangler); that pin is not applied to every Cloudflare project. The root Wrangler devDependency stays 4.176.2 for deploy tooling. `@cloudflare/workers-types` 5.20261217.1 is the workspace devDependency, not a generated-project pin. ZDTP is 0.11.5 (workspace pin and design-token-panel scaffold pin; its zfb peer is `^9.0.1 || ^10.0.0`, and `@takazudo/zudo-doc`'s optional peer is `^0.11.0` only), MCP SDK is 1.32.3 (the workspace pin, the exact optional peer and the MCP scaffold pin; its release-age exception was removed in 18.0.0 under #4919), and Node.js 26.15.0 remains the minimum. The history-server peer floor is `^19.0.0` under the minimum-supported-version contract in `RELEASE.md`. Changes planned for the next release are listed in the `unreleased.mdx` changelog pages until the next owner-run release. Earlier version receipts below are historical.

Minimal documentation framework built with zfb, MDX, zudo-wind, and zudo-react islands.

The current repository contract targets zfb exclusively.

Setup on a new machine and the local-zfb/zdtp escape hatch live in `CONTRIBUTING.md`.

## Tech Stack

- **zfb** (`@takazudo/zfb`) — static site generator with MDX content collections, file-routed `pages/`, and a built-in dev/build/preview/check CLI
- **MDX** — authored under `src/content/`, content directory configurable via the `docsDir` setting; pipeline configured in `zfb.config.ts`
- **zudo-wind** — zfb's owned utility compiler; `zudoDoc()` supplies var-backed token defaults, reset selection, and the public `@takazudo/zudo-doc/wind.json` manifest. Author CSS variables in `:root`; do not add Tailwind imports or `@theme`/`@source` directives.
- **zudo-react** — zfb's owned JSX and signals runtime for server components and interactive islands. No Preact is installed: zdtp 0.9.0+ renders its panel with its own bundled zudo-react runtime. Do not add Preact or return Preact nodes to owned JSX.
- **zfb semantic highlighting** — document fences use zfb's native build-time renderer; HtmlPreview lazily imports the public `@takazudo/zfb-md-wasm/highlight` subpath for browser-time HTML/CSS/JavaScript. Both emit `pre.hi-root` / `hi-*` classes and resolve through `--zd-syntax-*` design tokens. The public `./highlight` entry is explicitly allowed; do not add Shiki, theme-name config, inline token colors, or package-internal WASM paths.
- **@takazudo/zdtp (zdtp)** — external npm package that owns the Design Token Panel UI; the package-owned `DesignTokenPanelBootstrap` island configures it from a mode-scoped builder and self-mounts it as a side effect
- **TypeScript** — strict mode via `@takazudo/zudo-doc/tsconfig.base.json`, which the project `tsconfig.json` extends. The project file adds `noUncheckedIndexedAccess` and `types: ["node"]` (TypeScript 7 defaults `types` to `[]`), plus `include`/`exclude`/`paths` (`exclude` drops `src/**/__tests__`). Paths are relative to this file because TypeScript 7 rejects `baseUrl`. The base owns `jsxImportSource: "@takazudo/zfb/zudo-react"`; host aliases may remain, but React→Preact compatibility paths must be removed.

## Commands

Historical (superseded by the 11.0.0 state at the top of this file): release 8.1.2 shipped the ZFB 5.1.4 family (peers `^5.1.4`; 5.1.0 by #4627, 5.1.1 by #4640, 5.1.2 by #4641, released in 8.1.0; 5.1.3 by #4646, released in 8.1.1; 5.1.4 by #4656), zdtp 0.8.7, MCP SDK 1.32.2, and history-server peer floor `^8.0.0`; 8.1.3 kept that tuple; the unreleased workspace moves to ZFB 5.1.5 (peers `^5.1.5`) and zdtp 0.9.0. Node.js 24 remains the minimum. The publication records below describe earlier releases.

Historical state (2026-10-27, superseded): the zfb 4 migration PR #4477 is merged (`b9dd43b0d`) and
production-deployed. Pins: workspace zfb family 5.1.5, peers ^5.1.5 (4.3.1 adopted by #4516; bumped to 4.3.2 by #4541; to 4.3.3 for RUSTSEC-2026-0333 in the 6.1.1 release; to 4.4.0 by #4569, then 4.5.0 by #4581, released in 6.2.0; 4.5.1 by #4586, then 4.5.2 by #4592, released in 7.0.0; 4.5.3 by #4602, then 4.5.4 by #4606, then 4.6.0 by #4607, then 4.7.0 by #4612, released in 7.1.0; 5.0.0 adopted by #4623, which dropped the zfb#4429/#4430 workarounds, then 5.0.1, released in 8.0.0; 5.1.0 adopted by #4627, then 5.1.1 by #4640, then 5.1.2 by #4641, released in 8.1.0; 5.1.3 by #4646, released in 8.1.1; 5.1.4 by #4656, released in 8.1.2; then 5.1.5); zdtp 0.9.0 (0.8.7 through release 9.0.0);
MCP SDK 1.32.2; root/generated-MCP Wrangler 4.156.0. The three published packages (`@takazudo/zudo-doc`,
`@takazudo/zudo-doc-history-server` and `create-zudo-doc`) were at 8.1.3 on npm
`latest` then; their published ZFB requirement was 5.1.4. The history-server peer floor was `^8.0.0` (raised in the 8.0.0 major) — see the original 6.0.0 publication record
`docs/findings/4430-zfb3-migration/release-6.0.0/README.md`. Upstream #4097 is closed. Owner
disposition and platform limits: `docs/findings/4430-zfb3-migration/2026-10-11-post-merge-status.md`.

Use the pinned pnpm 12.29.0 from `mise.toml` for this workspace. Native Wind audit is
`pnpm exec zfb wind audit --project-root . --fail-on error`; manifest/emitted CSS
and browser checks remain separate evidence.

- `pnpm dev` — runs zfb dev (port 4321), doc-history-server (port 4322), the `docSources` watcher (`zudo-doc sources watch`), and `@takazudo/zudo-doc`'s own paired JS + declarations watchers concurrently via `run-parallel` (the package-owned bin that replaced npm-run-all2 — see `packages/zudo-doc/bin/run-parallel.mjs`); edits to `.claude/`, `.codex/` or any other configured document source regenerate the corresponding MDX live, and edits to `packages/zudo-doc/src/**` auto-rebuild `dist/` so zfb HMR picks them up. If a previous dev process is still bound to 4321 / 4322, the new launch fails fast with `EADDRINUSE` — kill it manually before retrying (e.g. `lsof -ti :4321 -ti :4322 | xargs -r kill`, after confirming the matched PIDs are actually yours). A hook used to do this automatically; it was removed because matching by port alone meant `pnpm dev` would silently kill unrelated apps on the same port (4321 is the Vite default) — do not re-add one. **A fatal exit in any one of those processes tears down all of them** — for why, the inotify `EMFILE`-vs-`ENOSPC` distinction, and why `--continue-on-error` is the wrong remedy, see the `#3129` section in `packages/zudo-doc/CLAUDE.md`.
- `pnpm dev:zfb` — zfb dev server only (port 4321)
- `pnpm dev:history` — doc history API server only (port 4322)
- `pnpm dev:zudo-doc` — `@takazudo/zudo-doc`'s watchers only: tsup `--watch` for the JS plus `tsc -p tsconfig.build.json --watch` for the `.d.ts`, run in parallel (#3113); host imports resolve through `dist/` because the package now ships compiled JS (W8 Blocker-2 fix — Node 24 rejects raw `.ts` in `node_modules`, so the package's source is private and dist is the API surface)
- `pnpm dev:stable` — alternative build-then-serve dev mode (avoids HMR crashes on content file add/remove)
- `pnpm dev:network` — zfb dev with `--host 0.0.0.0` for LAN access
- `pnpm build` — static HTML export to `dist/` (runs `zfb build`)
- `pnpm preview` — package the built `dist/` as Cloudflare Build Output (`zfb-adapter-cloudflare package --mode preview`, configured by the root `cloudflare.config.ts`) and serve it with `zfb preview` (Workerd)
- `pnpm check` — type checking (runs `zfb check`, which delegates to `tsc --noEmit`)
- `pnpm b4push` — pre-push validation: 35-step suite (format check → template drift → no-host-alias guard → pin parity → fixture drift → chrome-bindings fixture drift → tags audit → current-only compatibility contract → token lint → native Wind error audit → component-tokens drift → e2e spec naming guard → @flaky tracking-issue guard → wait-debt guard → search-widget-script commit drift → nav-overflow-script drift → publish contract → dist-mutation guard → bash 3.2 compatibility lint → required-checks manifest/parity → scaffold published-pin guard → typecheck → e2e/ type checking → Worker contract proof → root unit tests → slow unit tests → package tests → package Wind manifest check → build → content-fallback allowlist scan → link check → image check → html validation → preview smoke → manual smoke); each step's elapsed time is recorded and printed as a breakdown in the final summary. The content-fallback step (`scripts/check-content-fallback.mjs`) is the **allowlist-gated** half of the content-bridge guard — the **non-allowlisted** half, `strictContentBridge: true` in `zfb.config.ts`, fails plain `pnpm build`/CI directly and never runs as a b4push step; see the script's header for why both exist. Playwright E2E runs in CI (pr-checks e2e job) and is intentionally excluded from b4push for time-budget reasons — see `TESTING.md` for the full tier rationale
- `pnpm test` — unified test entry point: runs `build:workspace` (a full rebuild of both workspace packages) then root unit tests (`test:unit`) and workspace package tests (`test:packages`); does not include e2e
- `pnpm build:workspace` — force-rebuild the workspace packages consumers compile against, in dependency order: `@takazudo/zudo-doc-history-server` then `@takazudo/zudo-doc`
- `pnpm ensure:workspace-build` — the same list, but builds only what is *missing*; a no-op on a warm tree

### Workspace build prerequisite (#3053)

`dev`, `build`, `check`, `check:pages`, `test:unit`, and `test:packages` each run `ensure:workspace-build` first (b4push runs it as a preflight), so an `--ignore-scripts` tree self-heals. Two facts that cost real debugging time if forgotten:

- **Order is mandatory.** `@takazudo/zudo-doc`'s `tsc` pass needs `@takazudo/zudo-doc-history-server`'s declarations (`pre-build.ts` imports its `git-history` subpath), so building `zudo-doc` alone on a cold tree fails with TS2307. `scripts/ensure-workspace-build.mjs` owns that order.
- **The guard checks existence, not freshness** — it never rebuilds a stale `dist/`, so a deleted or renamed source file leaves a stale artifact it happily accepts. Run `pnpm build:workspace` after a delete, rename, or `exports`-map removal.

**Don't run `pnpm test`, `pnpm build:workspace`, or `pnpm b4push` while `pnpm dev` is live** — those rebuild unconditionally and would write `dist/` under the watchers. `pnpm check` is safe alongside `pnpm dev`. The #3113 `clean: !options.watch` history is in `packages/zudo-doc/CLAUDE.md`.

## Automation

These run automatically — be aware when working in this repo:

- **lefthook pre-commit** (`lefthook.yml`): on commit, staged `*.md` and `*.mdx` files are formatted with `@takazudo/mdx-formatter` and re-added. You do not need to manually `pnpm format` markdown before committing.
- **prepare**: `pnpm install` runs `lefthook install` and `scripts/install-git-hooks.sh` (the worktree push-guard hook). zfb and zdtp come straight from npm — there is no link/build postinstall step anymore.

## Worktree push policy (enforced)

This repo uses `/x-wt-teams` for multi-topic development. Child agents work in git worktrees under `worktrees/`. **Pushing from a worktree is forbidden.** Only the manager session — running from the main repo at the repo root — pushes, after merging topic branches into the base branch locally.

### Why

- CI runs on every push. Children pushing pre-empt the manager's merge + review step, multiplying CI cost across intermediate state.
- Topic branches in `worktrees/*/` are intermediate by design — they shouldn't appear as standalone PRs unless the manager creates them.

### How it's enforced

`.git/hooks/pre-push` is a direct script (not managed via `lefthook.yml`) that blocks any push from a git worktree. It is auto-installed by `pnpm install` (via the `prepare` lifecycle script) and can be re-installed manually with:

```sh
pnpm init-worktree
```

The installer source lives at `scripts/install-git-hooks.sh`; the hook itself at `scripts/hooks/pre-push`.

### Emergency bypass (human use)

```sh
ALLOW_WORKTREE_PUSH=1 git push ...
```

Use only when you genuinely need to push from a worktree (rare). Never set this in agent prompts.

### Guidance for agents

- **Child agents working in `worktrees/*/`:** commit locally only. Pushing will fail with the message above — do not retry, do not invoke the bypass. Report back to the manager with the branch name and commit SHAs; the manager merges and pushes from the main repo.
- **`/x-wt-teams` manager session:** the hook does not affect you. Your `git push` runs from the main repo (the cwd is the repo root, not `worktrees/...`). After every wave's local merges, push as usual. Do not pass `ALLOW_WORKTREE_PUSH` to children.

## Key Directories

Package-first migration (epic #2321) + the minimal-scaffold cutover (epic #2651) moved engine plugins, chrome/routes/islands, and most host wiring into `@takazudo/zudo-doc`. **There is no root-level `plugins/` directory** — plugins resolve as `@takazudo/zudo-doc/plugins/*` bare specifiers. Most of what a *fresh* `create-zudo-doc` scaffold ships lives in `node_modules`, not the project tree; the entries marked SHOWCASE below exist here because this repo demonstrates every feature with real data, and a fresh scaffold has none of them.

```
zfb.config.ts             # The ONE config entry — zudoDoc({ ...settings, chromeBindingsModule })
                          # (@takazudo/zudo-doc/config). Collections/plugins/markdown logic is
                          # package-owned via zudoDocPreset(), which zudoDoc() calls.
pages/                    # File-routed pages (.tsx): docs/, [locale]/docs/, v/ (versioned), api/
└── lib/                  # SHOWCASE host bindings (SearchWidget, DocHistory data, frontmatter
                          # renderers, …), threaded in via src/chrome-bindings.tsx
.codex/                   # SHOWCASE Codex config, agents, hooks, rules, and skills
                          # (.claude/ and .codex/ are baked to /docs/claude/ and /docs/codex/ by docSources)
AGENTS.md                 # Codex repository instructions (nested copies may refine them)
packages/
├── search-worker/        # CF Worker search API (opt-in; the showcase does not deploy it)
├── doc-history-server/   # Doc history REST API + CLI generator
├── zudo-doc/             # Shared layout + integration package — owns chrome/routes/islands/plugins/preset
└── create-zudo-doc/      # CLI scaffold tool — emits the locked ~20-file minimal manifest
                          # (the zudo-doc-online app that used to live here was extracted to
                          # the private repo zudolab/zudo-doc-cloud — #3371)
src/
├── chrome-bindings.tsx   # SHOWCASE ChromeHostBindings impl, wired via chromeBindingsModule
├── components/           # SHOWCASE client islands: client-router-bootstrap, preset-generator
├── config/               # SHOWCASE settings, tag vocabulary, sidebars, i18n, contrast utils,
│                         # frontmatter preview renderers (color schemes moved to the package)
├── content/{docs,docs-ja}/  # English + Japanese MDX content (JA mirrors EN)
├── lib/                  # SHOWCASE island logic (preset-generator-logic.ts)
├── types/                # SHOWCASE types + ambient decls (locale.ts, doc-history-meta.d.ts)
├── utils/                # SHOWCASE helpers (base.ts, docs.ts, tags.ts)
└── styles/global.css     # :root token overrides and showcase feature styles; imports the shared
                          # @takazudo/zudo-doc/theme.css + content.css
```

`chromeBindingsModule` is the supported callable/markup seam for package-owned chrome. `defineChromeBindings` accepts partial objects (omitted slots keep package defaults); its six primary replacement keys are `Header`, `Footer`, `Sidebar`, `Toc`, `Breadcrumb`, `DocPager`, and serializable custom `headerRightItems` names resolve through `headerRightComponents`. `DocHistory` and `DesignTokenPanelBootstrap` overrides are fixed-target server boundaries that own their static Island mount; they are not raw client targets. Do not resurrect removed public aliases. Full contract: `packages/zudo-doc/CLAUDE.md`.

## Content Collections

- Schema ships from the package (`@takazudo/zudo-doc/docs-schema`, Zod validation) and is wired by `zudoDocPreset()`. `zfb.config.ts` deliberately OMITS `buildDocsSchema` — override it there only when the showcase genuinely needs to diverge.
- Loaded via zfb's MDX content pipeline with a configurable `base` directory from settings
- Content directories: `docsDir` (default: `src/content/docs`) for the default locale; every other locale declares its own `dir` under `locales` (this showcase: `locales.ja.dir = "src/content/docs-ja"`)

## Terminology: "Update docs"

When we say "update docs" or "update our doc," it means updating the **showcase documentation** content in `src/content/docs/` (English) and `src/content/docs-ja/` (Japanese). Since zudo-doc is a documentation framework, its own content directories serve as the default showcase. These are the pages visible when running `pnpm dev`.

## i18n

- English (default): `/docs/...` — content in `docsDir` (`src/content/docs`)
- Japanese: `/ja/docs/...` — content in `locales.ja.dir` (`src/content/docs-ja`)
- The **default locale is served unprefixed** — that falls out of `defaultLocale: "en"` plus the route split in `pages/` (`pages/docs/[[...slug]].tsx` vs `pages/[locale]/docs/[[...slug]].tsx`). There is no `prefixDefaultLocale` option; don't look for one.
- **Bilingual rule**: when creating or updating any doc page, update both EN and JA versions. Detailed exceptions and the content-writing workflow live in `src/content/CLAUDE.md` (auto-loaded when working on content).

## Doc Skill (setup-doc-skill)

The doc-skill (`scripts/setup-doc-skill.sh`) generates `.claude/skills/<name>/SKILL.md` and symlinks docs into it. It is gitignored — do NOT track the generated SKILL.md in git. Run `pnpm setup:doc-skill` to regenerate. To update the skill template, edit `scripts/setup-doc-skill.sh`.

This script is also the **source template** copied to downstream projects by `create-zudo-doc` when the `skillSymlinker` feature is enabled.

## Doc History Architecture

Document git history is handled by a standalone package `@takazudo/zudo-doc-history-server` (at `packages/doc-history-server/`), intentionally decoupled from the main build pipeline so expensive `git log --follow` calls do not block it. Two modes:

- **Server mode** (local dev) — HTTP server on port 4322, started by `pnpm dev:history`. The zfb plugin at `packages/zudo-doc/src/plugins/internal/doc-history/index.ts` proxies `/doc-history/*` requests to it.
- **CLI mode** (CI) — batch-generates JSON files into `dist/doc-history/`. Used by the `build-history` CI job in parallel with the main site build.

### postBuild JSON: the env-var decision table

Two artifacts, gated differently. The **preBuild** Created/Updated/Author manifest (the visible per-page metadata block) is gated by `SKIP_DOC_HISTORY` alone — set `SKIP_DOC_HISTORY=1` and the plugin writes an empty manifest (`{}`), making that block absent from every SSG page; use it only when intentionally bypassing git-based meta generation (a truly shallow clone, a custom CI variant).

The **postBuild** step (per-page history-dropdown JSON in `dist/doc-history/`) is **skipped by default on local builds**, opt-in via `GEN_DOC_HISTORY=1` (#1986). It defaults off because it runs one `git log --follow` chain per content file, which on a large corpus exceeds zfb's 120s postBuild lifecycle-hook budget and fails a plain `pnpm build` — and the JSON is redundant locally anyway (dev reads it live from `:4322`; CI generates it in the parallel `build-history` job). The table (in `runDocHistoryPostBuild` / `shouldGeneratePostBuild`):

- `SKIP_DOC_HISTORY=1` → never generate (wins over everything).
- `DOC_HISTORY_SKIP_POSTBUILD=1` → never generate (wins over `GEN_DOC_HISTORY` and CI, loses only to `SKIP_DOC_HISTORY`).
- `GEN_DOC_HISTORY=1` → generate (local opt-in — e.g. before `pnpm preview` of a locally-built `dist/`).
- CI (`CI` / `GITHUB_ACTIONS`) → generate, except that the three workflows' build-site `pnpm build` steps set `DOC_HISTORY_SKIP_POSTBUILD=1` (the 37–94s chain hit the 120s budget in a production deploy); the parallel `build-history` job emits the JSON and the deploy merge uses it.
- otherwise (plain local build) → skip.

`DOC_HISTORY_SKIP_POSTBUILD=1` therefore skips **only** the dropdown JSON, leaving preBuild metadata intact — for a shallow-clone CI variant that keeps enough git history for the cheap preBuild walk but opts out of the heavier chain (#2927). Its name deliberately avoids the substring `SKIP_DOC_HISTORY` so `scripts/check-compatibility-contract.ts`'s literal survivor scan for that marker needs no allowlist update.

## CI Pipeline

All three workflows (`main-deploy.yml`, `pr-checks.yml`, `preview-deploy.yml`) use parallel build jobs:

- **build-site** — full clone (`fetch-depth: 0`), `pnpm build` — preBuild populates `.zfb/doc-history-meta.json` with real git dates so the SSG HTML contains the visible Created/Updated/Author block
- **build-history** — full clone (`fetch-depth: 0`), `@takazudo/zudo-doc-history-server generate` — generates per-page dropdown JSON files for the DocHistory island
- **deploy/preview** — merges both artifacts, deploys via `wrangler deploy` to Cloudflare Workers static assets at `zudo-doc.zudolab.dev`

E2E tests also run with full clone (no `SKIP_DOC_HISTORY`).

## Workers Cutover Runbook

One-time Cloudflare operator setup (KV namespace, secrets, the `AiChatDailySpendCap` Durable Object migration, `DOCS_SITE_URL`, custom domain) is **already done** for this project. The runbook, its `IP_HASH_SECRET` rotation caveat, and the preview-vs-Durable-Objects note live in `docs/ops/workers-cutover.md` — read it before a fresh cutover or a Cloudflare account change.

## Feature Change Checklist

**This is the ONE canonical ordering.** `packages/create-zudo-doc/CLAUDE.md` points here
rather than keeping a second copy — do not re-fork it.

Since the minimal-scaffold cutover (epic zudolab/zudo-doc#2651), a feature's field census lives in ONE place (`packages/zudo-doc/src/config.ts`) and a generated project's config is a SINGLE file (`zfb.config.ts`, diff-from-defaults `zudoDoc({...})`). The old `settings-gen.ts` + `zfb-config-gen.ts` two-file split, and the per-project `src/config/settings.ts` a fresh scaffold used to ship, are both gone from the generator's output — this repo's own showcase still has a real `src/config/settings.ts` (spread into `zudoDoc({...settings})`) because it demonstrates every feature with real data, but that's a showcase choice, not something a fresh scaffold gets. When adding or removing a feature from zudo-doc, update these in order:

1. **`packages/zudo-doc/src/config.ts`** — Add/remove the field on `ZudoDocConfig` (with a `@default` JSDoc — enforced by `config-jsdoc.test.ts`) and defaults in the browser-safe `packages/zudo-doc/src/settings-defaults.ts` (re-exported by `config.ts`). This is the ONE census every other step reads against.
2. **`packages/zudo-doc/src/preset.ts`** — If the feature introduces a new plugin or collection, update `zudoDocPreset()` to wire it from the settings field you just added. `zudoDoc()` (step 1's `config.ts`) calls this internally — a generated project's `zfb.config.ts` never wires plugins directly.
3. **`packages/create-zudo-doc/src/zfb-config-gen.ts`** — Add/remove the field in `DEFAULT_MIRROR` (a hand-kept local copy of step 1's `DEFAULT_SETTINGS` — the generator can't `import` the package, see the file's header comment) + `buildDesiredConfig()` (user-choice → field mapping) + `FIELD_ORDER` (cosmetic emission order).
4. **`packages/create-zudo-doc/src/features/<name>.ts`** — Create/update the feature module. Register a new module in `packages/create-zudo-doc/src/features/index.ts` (or, for the scaffold.ts-handled features `skillSymlinker`/`claudeSkills`/`claudeSkillsWriting`/`changelog`, in `scaffold.ts`). Most features need ONLY step 3's field mapping (leave `injections: []`, no `postProcess`) — only add a `postProcess` patch or `templates/features/<name>/files/` copy if the feature genuinely has no package-owned equivalent (rare; see `docHistory`/`designTokenPanel`/`tagGovernance` for the current examples and why each one needs it). Also add the feature to `FEATURES` in `packages/create-zudo-doc/src/constants.ts` if it needs a CLI flag.
5. **`packages/create-zudo-doc/templates/features/<name>/files/`** — Add/remove feature-specific files, only when there's a genuine gap. Most features ship zero files; the only three with a template directory are `claudeSkills`, `claudeSkillsWriting`, and `i18n`. (`tagGovernance` has **no** template dir — it writes `src/config/tag-vocabulary.ts` inline from its `postProcess`.)
6. **`packages/create-zudo-doc/src/scaffold.ts`** — Add/remove dependencies in `generatePackageJson()`.
7. **`packages/create-zudo-doc/src/__tests__/scaffold.test.ts`** — Update the manifest-shape assertions (`BAREBONE_MANIFEST`/`ALL_FEATURES`/`NEVER_RESURRECTED`) and the settings-drift guard.
8. **This repo's own `src/config/settings.ts`** — Add/remove the field so the showcase demonstrates it (optional relative to the generator, but keep it in sync so the showcase stays a faithful reference).
9. Run `/l-update-generator` to verify no drift remains.

**Template counterpart rule**: this checklist also applies to incremental improvements (CSS token migrations, icon sizing, spacing changes, etc.) — not just new features. The rule now covers far fewer files than before the minimal-scaffold cutover: only the 6 source files in `packages/create-zudo-doc/templates/base/` (`pages/index.tsx`, `pages/docs/[[...slug]].tsx`, `src/styles/global.css`, `tsconfig.json`, `scripts/setup-doc-skill.sh`, `scripts/check-links.js`) have a showcase counterpart to keep in sync — if you change one of the showcase's matching files, update the template too. Run `pnpm check:template-drift` to verify (allowlisted files in `.template-drift-allowlist` — `global.css`, `tsconfig.json`, `pages/index.tsx`, the two doc-route stubs, and `scripts/check-links.js` — are excluded from the automated whole-file check and need manual review instead).

**e2e fixture sync**: adding a field to `src/config/settings.ts` also requires mirroring it into all six `e2e/fixtures/*/src/config/settings.ts` files — or adding an allowlist entry in `.fixture-settings-drift-allowlist` with a `# reason:` comment. This is enforced in CI by the `Fixture Settings Drift Check` job (`scripts/check-fixture-settings-drift.mjs`). The check's `CANONICAL_PATH` deliberately stays `src/config/settings.ts`, not `zfb.config.ts` — every fixture's (and the host's) `zfb.config.ts` is a byte-identical `zudoDoc({ ...settings, chromeBindingsModule, ... })` shell carrying no field names, so `settings.ts` remains the only place individual field names appear as literal keys to diff.

**Content typography (`.zd-content`) is NOT per-project — it ships once from
`packages/zudo-doc/src/content.css`.** Never re-inline `.zd-content` rules into any
`global.css`. Canonical rules (consumer contract, import order, rebuild duty) are in
`packages/zudo-doc/CLAUDE.md#shipped-css-artifacts-and-wind-manifest`. Note the propagation lag:
generated projects only pick up a `content.css` change after a new `@takazudo/zudo-doc`
is published and `create-zudo-doc`'s pinned dependency is bumped (the lockstep release
handles this).

## Testing

See `TESTING.md` (repo root) for the full testing strategy — levels (L1 vitest through L6 test-flow skills), tiers (T0 local fast pass / T1 CI gates / T3 nightly exam / T4 local heavy lane), tag taxonomy (`@flaky` quarantine rules), retry budgets, anti-gaming rules, wait-pattern rules, publish/dist contracts, artifact ownership convention, required-checks manifest, and the honest live-protection exceptions.

## Directory-scoped CLAUDE.md files

These auto-load when working in the corresponding directory — read them when relevant work is in scope:

- `src/CLAUDE.md` — components, design tokens, three-tier color/font-size strategy, CSS rules
- `src/config/CLAUDE.md` — tag vocabulary and tag governance
- `src/content/CLAUDE.md` — doc-writing rules (frontmatter, admonitions, linking, bilingual workflow)
- `e2e/CLAUDE.md` — Playwright fixture architecture and how-to (policy in TESTING.md)
- `packages/*/CLAUDE.md` — per-package architecture notes (workers, generator, doc-history-server)
