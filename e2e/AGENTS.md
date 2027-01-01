# E2E Tests

Test policy (levels, tiers, tags, quarantine, retries, anti-gaming, wait patterns) is in **`TESTING.md`**.

## Fixtures

Each fixture has its own build, `zfb preview` server (ports derived in `playwright.config.ts`) and `src/config/settings.ts`:

| Fixture | Purpose |
|---|---|
| sidebar | Sidebar persistence, filter |
| i18n | Locale fallback, translation, localized generated resources/assets |
| theme | Light/dark toggle, hydration, fixture-local `colorSchemes` |
| smoke | General features (search, TOC, code blocks, mermaid, doc history, …) |
| versioning | Version switcher, banners |
| hostpanel | Host-mounted design token panel (`designTokenPanel: false`) |

Fixtures build with the Cloudflare adapter, so `setup-fixtures.sh` writes each fixture's `cloudflare.config.ts` and packages the preview output after every build, including a fresh-skipped one.

## Adding tests

The `testMatch` pattern is `${name}*.spec.ts`: name a spec `e2e/{fixture}-{feature}.spec.ts` and it runs against that fixture with no config change. Add test content as MDX under the fixture's `src/content/docs/` and enable settings in its `settings.ts`.

- **Static HTML tests** read pre-built `dist/` via `makeDistReader(fixture)` from `e2e/dist-helper.ts`.
- **Browser tests** use the Playwright `page` fixture.
- Helpers: `e2e/sidebar-helpers.ts` (`desktopSidebar`, `waitForSidebarHydration`), `e2e/nav-helpers.ts` (`spaClick`, `spaClickSelector`, `waitForSidebarNav`). Feature helper modules follow the same `*-helpers.ts` convention.
- `e2e/fixtures.ts` exports a `test` with a `consoleErrors` fixture and `assertNoConsoleErrors()`. Every `ALLOWLIST` entry must have a `reason`.

## Fixture setup invariants (`setup-fixtures.sh`)

- First-party source is **copied** into each fixture (zfb's module-preprocessing containment requires canonical first-party files inside the fixture root); `packages/` and `node_modules/` are symlinked. Fixture-owned files (`settings.ts`, `src/content/`, optional `public/`) stay in git and are never overwritten.
- A fixture may track `src/chrome-bindings.fixture.tsx`, materialized as `src/chrome-bindings.tsx` instead of the root copy, with helpers in `FIXTURE_OWNED_SRC_DIRS` (only `hostpanel` today). Because every bindings slot is optional, a missed root change fails no build — `pnpm check:chrome-bindings-fixture-drift` guards it.
- The materialized `e2e/fixtures/*/tsconfig.json` is a gitignored copy of the root one and a **zfb build input** (its `paths` resolve `@/*` and `#doc-history-meta`). It is **not** a typecheck target — `tsc -p` on it is expected to fail against the minimal fixture settings. The fixture typecheck is `pnpm check:e2e` → `e2e/tsconfig.fixtures.json` (tracked fixture-owned sources only, works on a clean checkout via `rootDirs`). Locally, a stale materialized `pages/` can shadow the root copy through `rootDirs`; rerun setup or delete `e2e/fixtures/hostpanel/pages/`.
- `.zfb/doc-history-meta.json` is seeded as `{}` so the static `#doc-history-meta` import resolves on the first build.
- The `theme` fixture removes the copied `pages/docs/` stub so its docs route is package-owned — required for fixture-local `colorSchemes` to reach the page.
- The i18n fixture's Claude/Codex generator inputs live under `src/content/resources/` so the content hash covers them; its generated pages are ignored build outputs.
- Non-smoke fixtures build with `SKIP_DOC_HISTORY=1`. The smoke fixture initializes a git repo and builds with `GEN_DOC_HISTORY=1` (postBuild JSON is opt-in locally).
- Freshness markers (`.build-marker.sha256`) hash fixture content, settings, `public/`, package sources and built package `dist/` trees; a bare `touch` keeps a warm fixture fresh.

## Commands

`pnpm test:e2e` (full) and `pnpm test:e2e:ci` (excludes `@flaky`, `@local-only`, `@verification`) run setup first. **A bare `npx playwright test` builds nothing** — there is no `globalSetup` — and silently tests whatever stale `dist/` is on disk:

```bash
export E2E_FIXTURES=smoke                 # scopes both setup and the runner
bash e2e/setup-fixtures.sh                # required; cheap no-op when warm
npx playwright test e2e/smoke-search.spec.ts --project smoke
```

`E2E_FORCE_REBUILD=1` forces a rebuild. `E2E_CHROMIUM_EXECUTABLE=/path/to/chrome` (local only, never in CI) runs the pinned Playwright against another Chromium when a regression reproduces only there — record the version the spec attaches. Nightly suite on demand: `gh workflow run exam.yml --ref <branch>`.
