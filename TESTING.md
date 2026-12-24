# Testing Strategy

This document maps the test-wisdom framework onto this repo concretely. It is the
authoritative reference for what to run, when, and why. `CLAUDE.md` and `e2e/CLAUDE.md`
link here rather than duplicating policy.

## Archetype and deliberate deltas

This repo is two test-wisdom archetypes at once: an **SSG / docs site** (the
showcase) and an **npm library / CLI** (three lockstep-published packages). The
SSG side needs build-output verification, HTML validation, link checking, and
browser coverage for its interactive islands. The npm-library side needs package
unit tests plus checks over the artifact that will be packed and published. The
npm-library escalation trigger is: **ships a package → add a pack/publish check**;
#3484 and #3489 are this repo's answer to that trigger.

The repo records its other archetype deltas here rather than silently inheriting
the playbook defaults: L2 uses happy-dom owned-runtime interaction contracts alongside SSR string contracts, the slow unit lane
is a blocking PR lane, and the visual-regression baseline is deliberately skipped
(see the sections below). These are decisions, not missing coverage.

---

## Test Levels

| Level | What | Scope | Command |
|-------|------|-------|---------|
| L1 | Vitest unit tests | Root fast lane: 903 tests (901 passed, 2 skipped) in `src/**/__tests__/` and `scripts/__tests__/`, via `pnpm test:unit`; package lanes: 2,988 tests (search-worker 44, doc-history-server 73, create-zudo-doc 596, zudo-doc 2,275), via `pnpm test:packages`. Combined `pnpm test` runs these fast lanes only. Separate Slow Unit Tests runs 60 slow root tests via `pnpm test:unit:slow` plus 5 retiered `create-zudo-doc` tests | Root: `pnpm test:unit`; packages: `pnpm test:packages`; combined: `pnpm test` |
| L1 Worker | Workers-runtime unit/integration tests | Custom entry export graph and SQLite `AiChatDailySpendCap` concurrency using `@cloudflare/vitest-plugin` | `pnpm test:worker` |
| L2 | happy-dom owned-runtime DOM tests | Native zudo-react mount/hydration, repeated state changes, event handling and disposal; no Testing Library wrapper | `ZFB3_SOURCE_RESOLVE=1 pnpm --filter @takazudo/zudo-doc test` |
| L3 | Static dist reads + build-output verification | Read pre-built `dist/` HTML with `readFileSync` (Playwright specs using `makeDistReader(fixture)`); also covers the b4push build-output steps (link check, image check, HTML validation, preview smoke) — see "L3 details" below | `E2E_FIXTURES=<fixture> npx playwright test --project <fixture> e2e/<fixture>-*.spec.ts` (e.g. `E2E_FIXTURES=versioning npx playwright test --project versioning e2e/versioning.spec.ts`) — any spec using `makeDistReader(fixture)` from `e2e/dist-helper.ts` |
| L4 | Playwright E2E | 6-fixture browser suite — interactive, full-build, full-browser; fixtures: sidebar (4500), i18n (4501), theme (4502), smoke (4503), versioning (4504), hostpanel (4505) | `pnpm test:e2e` (local), `pnpm test:e2e:ci` (CI) |
| L5 | `/verify-ui` | Computed-style verification plus informal screenshot review; no committed screenshot baseline | Invoke the `/verify-ui` skill |
| L6 | Test-flow skills | Final-resort: full user-journey replay with screen observation | `/test-flow-html-preview-hydration`, `/test-flow-sidebar-width-restore` |

### L2 and SSR contracts in the owned runtime

The migration uses happy-dom for fast native zudo-react interaction and lifecycle
contracts. Tests mount or hydrate with the published runtime and verify repeated
updates, listener/disposal behavior and DOM state. SSR markup contracts use native
`renderToString` at L1 cost. These tests supplement the six real-browser fixtures;
happy-dom does not prove layout, CSS cascade, actual browser navigation or IME.
No jsdom or Testing Library dependency is required.

### L3 details

**L3 lives inside Playwright specs, not a standalone vitest runner — a deliberate deviation**
from the test-wisdom framework's L3 prescription (a plain vitest runner reading `dist/` via
`fs`/`path`). Here, `makeDistReader(fixture)` reads live inside `e2e/*.spec.ts` files
executed via `playwright test`, because each fixture's `dist/` is built once by the shared
Playwright setup (`setup-fixtures.sh`) and reused by both the dist-read specs and the browser
specs in the same run — a second, parallel vitest-driven build step just for dist reads
would duplicate that build.

**"No browser, no server" describes the assertion, not the process.** The fixture's
Playwright `webServer` entry still boots (`zfb preview`) for the documented command even when
the target spec never touches `page` — `playwright.config.ts` boots one `webServer` per
active fixture regardless of which specs in that fixture's project actually use it.

**Four b4push steps are also L3 in spirit** — they verify the *built* `dist/` rather than
source, just outside the Playwright/`makeDistReader` pattern: link check (step 31, reads
`dist/**/*.html` for broken links), image check (step 32, validates local media and asset
references), HTML validation (step 33, `html-validate dist/**/*.html`), and the automated
preview smoke (step 34, `scripts/smoke-preview.mjs` — boots a real `pnpm preview` server
and asserts on live HTTP responses). These run as part of `pnpm b4push` and CI's build-site
job family, not as `*.spec.ts` files.

### When to use which level

- **Logic, data transforms, utilities, hooks** → L1 (`pnpm test`). Fast, no server needed.
- **Component prop/state → static markup contract** (does the SSR output change correctly
  for a given prop/state?) → L1 native `renderToString` presence test. Use L2 for owned-runtime state/event
  contracts and L4 for actual browser behavior.
- **Static HTML output** (SSG markup, SEO tags, rendered prose) → L3 static reads via
  `makeDistReader(fixture)` in `e2e/dist-helper.ts` (`e2e/smoke-dist-helper.ts` is a thin
  backward-compat re-export scoped to the smoke fixture — new specs targeting a different
  fixture should call `makeDistReader` directly).
- **Interactive UI, SPA navigation, islands, sidebar toggle, theme, search** → L4 Playwright.
- **Pixel-level layout, computed CSS, visual regression** → L5 `/verify-ui`.
- **Deeply reproduced user flows that L4 struggles to replicate reliably** → L6 test-flow skills (rare — reserve for known-hard flows).

### Localized Appearance and fragment history (#4574)

The existing theme fixture composes EN/JA Appearance coverage without changing its
Dark SSR default or theme-pack order. `theme-appearance-geometry.spec.ts` covers
classic-scrollbar geometry in both device modes at 1440×900, 390×844, 320×568 and
568×320. `theme-appearance-localized.spec.ts` covers localized accessible names,
live device status under manual Light, keyboard and surrounding drawer focus
order, scroll preservation, dismissal and 200% root text. Emergency internal
scrolling remains available for genuinely constrained menus.

`fragment-history-helpers.ts` runs the same EN/JA fragment, Back/Forward and
null-state query contracts against the smoke fixture and a real `/manual`
consumer. `smoke-manual-fragment-history.spec.ts` packs immutable built public
package snapshots, independently installs them outside the workspace, checks
frozen and stable normal reinstalls, and uses the existing installed-consumer
mount build/server. Its attachment records source HEAD, tarball and lock hashes
and dependency realpaths. It runs in the existing blocking smoke project; no
seventh fixture or quarantine lane is added. Build fixtures before running these
specs and use `--retries=0 --repeat-each=3` for focused repetition.

These contracts exercise the workspace candidate, not an npm publication.
Chromium mobile viewport emulation does not establish Safari/iOS or Apple IME
acceptance; those platforms require separate evidence.

### Footer navigation scroll needs a reproducing browser

`smoke-footer-navigation-scroll.spec.ts` guards footer navigation scroll after
the persisted-focus settle script was removed. zfb 8's runtime flushes the
Chromium focus reveal inside the swap. The behavior reproduced on Chromium 151
and 153, and not on the Chromium 145 build bundled with `@playwright/test`
1.58.2. The workspace pin is `@playwright/test` 1.66.1, whose bundled Chromium
is 161.0.8219.4, and the CI images in `pr-checks.yml` and `exam.yml` match that
release. The spec records that browser version on each result and asserts the
settle script is absent. To compare another browser, run the spec locally with
`E2E_CHROMIUM_EXECUTABLE` (see `e2e/CLAUDE.md`).

### Deliberate visual-regression skip

The Playwright `toHaveScreenshot` matcher appears nowhere in executable test
source (verify with `rg -n "toHaveScreenshot" e2e packages src scripts`). The
theme packs and the design-token panel are arguably design-critical surfaces that
could justify a committed baseline, but this repo deliberately does not carry one
today. Their coverage is the existing computed-style `/verify-ui` checks, theme
accessibility audit, and interactive Playwright tests. Add a baseline only as an
explicit, reviewed decision with stable snapshot ownership; the absence of one is
a stated archetype delta, not an oversight.

---

## Test Tiers

| Tier | Description | What runs | Command |
|------|-------------|-----------|---------|
| T0 | Local fast pass | L1 unit + typecheck + single-fixture e2e | `pnpm test`, `pnpm check`, `E2E_FIXTURES=<fixture> npx playwright test --project <fixture>` |
| T1 | CI gates (authoritative) | pr-checks: guard jobs + typecheck + unit/package tests + build + full 6-fixture e2e (`pnpm test:e2e:ci`, historical job-level median 242s; final sample 190s — both measured pre-`hostpanel`, see T2 below) | `pr-checks.yml` on every PR |
| T2 | Full-e2e split | *Not used* — see "Why T2 is unused" below | — |
| T3 | Nightly exam | Full suite + quarantine lane + slow integration tests | Auto: `exam.yml` on schedule; on-demand: `gh workflow run exam.yml --ref <branch>` |

`pnpm b4push` is the wisdom framework's **T4** (local heavy lane — convenience, not
enforcement), not T1. It is documented in the T1 section below, beside T1, purely for
workflow ergonomics: it's the last local check a developer runs immediately before pushing,
right before T1 CI takes over as the authoritative gate. It isn't its own table row above
because it never runs in CI — the table tracks *where in the pipeline* a tier executes.

### T0 — Local fast pass

Run before pushing, or when iterating on a change:

```bash
pnpm test          # L1 fast lanes only: builds @takazudo/zudo-doc, runs 903 root tests (901 passed, 2 skipped) + 2,988 package tests across 4 packages
pnpm check         # TypeScript typecheck (zfb check)
pnpm check:worker  # generated binding + custom Worker typecheck
pnpm test:worker   # builds first, then runs Workers-runtime/SQLite DO tests
pnpm verify:worker-dry-run # builds first, then verifies the Wrangler production bundle

# Single-fixture E2E fast path. Run setup-fixtures.sh yourself: playwright.config.ts
# has no globalSetup, so a bare `npx playwright test` builds nothing and would run
# against a stale fixture dist/ (cheap no-op when already warm).
export E2E_FIXTURES=smoke
bash e2e/setup-fixtures.sh && npx playwright test --project smoke
```

`E2E_FIXTURES=<name>` scopes both halves — `setup-fixtures.sh` builds only that
fixture and the runner boots only its webServer. It builds only the named fixture (caches via
`.build-marker.sha256`; force-rebuild with `E2E_FORCE_REBUILD=1`) and boots only
its Playwright webServer. Repeated runs skip the build when inputs are unchanged.

### T1 — CI gates (authoritative)

**pr-checks e2e** is the authoritative pass/fail gate for E2E. It runs the full
6-fixture suite with `pnpm test:e2e:ci` (excluding `@flaky`, `@local-only`, and
`@verification` tests — see Tag Taxonomy below).

**Slow Unit Tests** (#3492, #3493) is also a required PR lane, not a nightly lane. It runs 60
slow root tests via `pnpm test:unit:slow` plus the 5 tests in the two retiered
`create-zudo-doc` specs on every PR, while keeping those costs out of the default
unit/package critical paths.
They remain blocking because they cover release-relevant behavior; the other
registry-install/full-build slow specs stay in the nightly `slow-create` job.

**Fast-tier vs. slow-tier contract ownership (#4249, #4253).** Fast-tier unit tests own
shape contracts; slow-tier specs own "does it actually build". A `*.slow.test.ts` must not
restate a contract a fast-tier unit test already asserts — generated `package.json`
dependency shape, config-field shape, and similar. The slow tier's job is the end-to-end
proof (a real install + `zfb build` succeeding); the fast tier's job is the exhaustive shape
assertion. Duplicating a shape assertion into the slow tier creates a drift hazard: the
registry-install/full-build specs above run only in the nightly exam (`exam.yml`), so a
change that updates the fast-tier assertion and misses its slow-tier twin ships green and
fails a day later.

Worked example: `diff` was gated on the `docHistory` feature (#4206, #4209). The fast-tier
`scaffold.test.ts` was updated to the gated contract; the slow-tier
`packages/create-zudo-doc/src/__tests__/barebone-build.slow.test.ts` still asserted the old
unconditional presence, and nothing ran that assertion until the next nightly exam caught it
(#4249). The fix was removal, not a polarity flip — flipping `toBeDefined()` to
`toBeUndefined()` would only have re-created the same duplication in the other direction. The
tiers now compose without overlap: `scaffold.test.ts` proves a barebone project carries no
`diff`; `barebone-build.slow.test.ts` proves such a project still builds end-to-end.

An audit of the other 5 `create-zudo-doc` slow specs (#4255) came back 4 clean —
`chrome-bindings-build`, `init-git-repo`, `preset-swap`, and `skill-name-parity` (the last is
intentionally cross-artifact, catching TS-vs-bash drift no single-side unit test can) assert
nothing a fast-tier test already owns. One known remaining instance was left in place as a
deliberate call rather than a mechanical fix:
`three-locale-integration.slow.test.ts`'s `expect(pkg.dependencies["@takazudo/zudo-doc-history-server"]).toBeDefined()`
restates a contract `scaffold.test.ts` already asserts exhaustively. It agrees with the fast
tier today, so it isn't stale and wasn't trimmed as a drive-by hygiene edit — but it is the
same duplication shape, and a future change to the `docHistory` dependency-gating contract
should update `scaffold.test.ts` and either update or delete this line in the same change,
not leave it to drift.

**Theme A11y PR gate (two-lane, #4037)** adds a conditional `theme-a11y`-scoped job to
`pr-checks.yml`, alongside the always-on `theme-a11y` **T3 nightly** job described under
"Theme A11y Audit" below. It filters **inside** the job (not a workflow-level `paths:`
skip — that would leave a required check pending forever on a PR that never touches a
pack) into two lanes: a cheap lane (the packs touched by the diff only) for a PR that
changes pack-only files, and the full `pnpm theme-a11y:audit` matrix — all packs, both
modes, both `AUDIT_PAGES` — for anything wider (e.g. a shared chrome/token change that
could regress every pack at once). This closes the gap the epic's root-cause analysis
identified: before #4037, `theme-a11y` ran only nightly, so a regression like the one in
epic #4032 could sit on `main` for up to a day before the exam caught it. Gating alone
would not have caught #4032's bug (the single-page nightly run was green however often
it ran) — this lane and the page-axis fix in "Theme A11y Audit" below are complementary,
not alternatives: coverage makes the audit capable of failing on this bug class, and this
lane makes that failure block the PR instead of waiting for the next nightly run.

**A2 No-Stub Parity Gate input selection (#4528).** The required `A2 No-Stub Parity Gate`
job always runs, but it executes the slow `A2 no-stub: injected routes render correct HTML`
subset only when a changed path is in A2's build-input contract. Selection is owned by
`scripts/select-a2-parity.mjs` (built-in Node + git, no install). It diffs
`BASE_SHA...HEAD` with `git diff --no-renames --name-only`, so deletions and both sides of
a rename are seen, and selects A2 when any changed path matches:

| Category | Paths |
| --- | --- |
| linked-package | `packages/zudo-doc/` — the whole tree. Every tracked file, including README, CLAUDE.md, tests and fixtures, feeds zfb's native `data-zfb-build` identity, which the fingerprints include. |
| workspace-dependency | `packages/doc-history-server/` — built first by `build:workspace`; `zudo-doc` imports it. |
| toolchain | root `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.npmrc`, `mise.toml`, `tsconfig.json` |
| fixture-contract | `scripts/parity-html-normalize.mjs`, `scripts/__tests__/fixtures/a2-route-reference.json` |
| evidence-maintenance | `scripts/a2-causal-diff.py`, its `scripts/__tests__/a2-causal-diff.slow.test.ts` tests and `scripts/__tests__/fixtures/a2-causal-source-packs.json` source snapshot — changes to the offline diagnostic tool also require fresh strict A2 execution. |
| gate-execution | `.github/workflows/pr-checks.yml`, `.github/actions/setup-node-pnpm/`, `scripts/ensure-workspace-build.mjs`, `scripts/select-a2-parity.mjs` |

Everything else — root README, showcase `src/content/docs` and `docs-ja`, other packages —
is a cheap skip. A missing or invalid base SHA or a failed diff fails the selection step;
it never degrades to an empty skip. The step logs the decision with the matched category
and path, and writes a job summary line `A2 decision: RUN (<category>: <path>; <n> matched input path(s))`
or `A2 decision: SKIP (no A2 build input changed)`. Only after the parity subset passes does
the job add `A2 execution: EXECUTED and passed (selected by <path>)`.

A green job does not prove A2 ran. To tell execution from skip, read the job: a skipped
run shows the "Run A2 no-stub parity slow-suite subset" step as skipped and the summary
says SKIP with no `A2 execution` line; an executed run shows that step with a real
duration and vitest output, and the summary carries the `A2 execution: EXECUTED` line. The
selector replaced an incomplete list of individual script/markup emitters, which skipped
A2's test steps on release PR #4524 even though the release changed the linked package
bytes; the post-publication exam then failed three fingerprints (fixed in #4527 — see the
[6.0.0 publication record](docs/findings/4430-zfb3-migration/release-6.0.0/README.md)).
A release candidate changes package manifests and the lockfile, so A2 must show as
**executed** before publication. The job exists only in PR Checks, and local fingerprints
are environment-dependent, so that evidence comes from the release PR's run. Record the
frozen candidate head/tree, successful run ID/attempt whose `head_sha` matches it, the
run's base SHA, and the A2 job/artifact identity. Record the actual checkout `sourceHead`
and tree from that job's diagnostic manifest/checkout evidence: default PR checkout is a
synthetic merge, so the run's `head_sha` alone is not the tested source. All three release
tags must target the frozen accepted main integration SHA, whose tree must equal that
actual tested tree, after all applicable main workflows succeed on that exact SHA.
Candidate/base changes affecting the integration require refreshed PR checks with A2
executed. A post-merge source change or tree mismatch requires a corrective PR and a new
accepted evidence chain; only an unchanged transient failure can be rerun at the recorded
SHA. Full evidence and repair procedure: `RELEASE.md`, "Release-candidate CI: A2 must
execute, not just pass". Missing evidence or a skipped A2 test blocks tagging.

**b4push** (`pnpm b4push`) is the bounded local convenience pass — wisdom-tier **T4**, not
T1 (see the note above the tiers table); it's covered here for workflow ergonomics only. It
runs a 35-step suite
(format → template drift → no-host-alias guard → pin parity → fixture drift → chrome-bindings fixture drift →
tags/canonical audit →
current-only compatibility → token lint → native Wind error audit → component-tokens drift → e2e spec naming guard →
@flaky tracking-issue guard → wait-debt guard → search-widget-script commit drift → nav-overflow-script commit drift →
publish contract → dist-mutation guard → bash 3.2 compatibility lint → required-checks manifest/parity →
scaffold published-pin guard → typecheck → e2e/ type checking →
Worker contract proof → root unit tests →
slow unit tests → package tests → Wind manifest check → build → content-fallback allowlist scan → link check →
image check → HTML validation → preview smoke → manual smoke). Each step's elapsed time is recorded and printed as a breakdown in the final
SUMMARY block, so budget creep in any one step is visible instead of only the aggregate run
duration.

The content-fallback step is the allowlist-gated half of the content-bridge guard; the
non-allowlisted half (`strictContentBridge: true` in `zfb.config.ts`) fails plain
`pnpm build`/CI directly and is not a b4push step at all — see the header of
`scripts/check-content-fallback.mjs` for why both exist.

**b4push/CI parity scope.** The `check:b4push-ci-parity` guard (step 20) checks three
directions: every manifest entry has CI coverage; every `pnpm` guard invocation in the
lightweight `# >>> b4push-ci-parity:guards:begin` / `:end` region is represented in the
manifest; and every manifest entry with a `b4pushScript` still invokes that script
somewhere in `scripts/run-b4push.sh`. The last direction intentionally scans the whole
script because required guards such as package Wind manifest and plugin resolution run after
the lightweight region. Its scan is lexical: full-line shell comments are ignored, but
inline comments and quoted strings count as matches.

The heavy steps — typecheck, unit tests, package tests, Wind manifest check, build, link check,
image check, HTML validation, preview smoke — are intentionally outside the lightweight
region and outside the parity manifest unless they also have a specifically listed guard
entry. They run in CI as separate full-install jobs (not redundant pure-Node scripts), so
a straightforward ciNeedle match would need a different contract. The asymmetry is intentional:
b4push runs the heavy steps locally on the developer's machine; CI runs them in isolated
clean-runner jobs. Both paths cover the same behaviors, just orchestrated differently.

**E2E is CI-enforced, not local-gated.** `pnpm b4push` intentionally excludes
Playwright for two reasons:

1. **Time budget** — the full 6-fixture suite (build + browser) takes several minutes.
   b4push must stay fast enough to run before every push.
2. **Bypassability** — local runs are developer-controlled. The required PR
   contexts are the authoritative merge signal, subject to the deliberate solo-
   maintainer exceptions recorded in "Required checks and live protection" below.

### T2 — Full-e2e split (not used)

The wisdom framework's trigger for T2 is T1 exceeding its ~10 minute budget. This repo's
full 6-fixture Playwright suite (`pnpm test:e2e:ci`, pr-checks' `E2E Tests` job) has a
historical job-level median of 242s and a final optimized sample of 190s, comfortably
inside that budget, so there is nothing to split out. **Both numbers were measured on the
FIVE-fixture suite, before `hostpanel` (#4310) added a sixth build + preview server** —
treat them as a floor, not a current reading, and re-measure before leaning on the margin.
Revisit if the suite's runtime grows
enough to approach the ~10 minute mark. The timing protocol is documented below; do not
substitute workflow-level queue-inclusive timestamps.

### T3 — Nightly exam

`exam.yml` runs on a nightly cron (02:43 JST) and on demand:

```bash
gh workflow run exam.yml --ref <branch>
```

Use the `--ref` dispatch to validate a branch before merging when you suspect
environment-sensitive failures that don't appear locally. Exam runs four jobs:

- **e2e-full** — CI-safe lane + `@flaky` quarantine lane (allowed to fail)
- **slow-create** — `create-zudo-doc` slow integration tests (real `pnpm install` + `zfb build`)
- **slow-zudo-doc** — `@takazudo/zudo-doc` slow route-injection-build test (real `zfb build`s
  + `npm pack`; moved out of the default `pnpm test` / pr-checks package-tests lane, #2530)
- **theme-a11y** — rendered per-theme-pack WCAG contrast audit (`pnpm theme-a11y:audit`);
  see "Theme A11y Audit" below for its scope and wait-discipline notes (#3036)

Exam failures open a deduped GitHub issue via `scripts/file-exam-issue.sh`, scoped
per exam job (e2e-full / slow-create / slow-zudo-doc / theme-a11y) — dedup matches both
the shared `exam-failure` label AND the issue title, which embeds the job identity, so a
failure in one job never appends onto another job's open issue. Repeated failures for the
same job append comments to the same open issue; each job's next green run closes it via
`--green` (`if: success()` step, added right after the `if: failure()` step in each job)
with a closing comment, so the issue list doesn't accumulate stale entries (#2535).

### T4 — Local heavy lane (`pnpm b4push`)

T4 is a convenience layer, never an enforcement substitute for T1. The structural
target for `pnpm b4push` is a finite, warm-tree 35-step pass with the full per-step
timing breakdown printed by `scripts/run-b4push.sh` (the timing state is set up in
`scripts/run-b4push.sh:62-77`, in the `START_TIME`/`TOTAL_STEPS` and `STEP_*` block).
It includes the blocking Slow Unit Tests lane (60 slow root tests plus 5 retiered
`create-zudo-doc` tests), but deliberately excludes the full six-fixture Playwright run and
the registry-install/full-build slow-create sweep reserved for T3. A ≤25-minute
wall-clock result is an advisory design target, not a hard gate: local machines are
noisy, so pass/fail is completion plus structural boundedness, not a single timing
threshold. Use `pnpm b4push` to reproduce the lane and its timings.

### CI runtime parity (#3485)

The heavy local lane must use CI's runtime: `mise.toml` selects Node.js 26.15.0
and pnpm 12.29.0, and the dependency-installing `pr-checks.yml` jobs use
`jdx/mise-action` against that file. Run `node --version && npm --version && pnpm --version`
before T4 and use the Node.js 26.15.0 / pnpm 12.29.0 pairing used by CI. A local T4 pass under another Node/npm
major is blind to runtime-dependent lifecycle behavior by construction; that is
why `pnpm b4push` once passed while the release path died (#3485).

### Measurement protocol and throughput evidence

Every CI timing claim in this document uses the job-level
`started_at` → `completed_at` interval, not workflow-level timestamps:

```sh
gh api repos/zudolab/zudo-doc/actions/runs/<id>/jobs \
  --jq '.jobs[] | select(.name == "E2E Tests") | {name, startedAt: .started_at, completedAt: .completed_at}'
```

`gh run list`'s workflow-level `createdAt` → `updatedAt` includes runner-queue
wait and workflow orchestration, so it cannot support a claim about test execution
time. With the job-level protocol, the five pre-change E2E jobs have a historical
median of 242s and the first final-configuration sample was 190s. The local
#3499 protocol used `CI=1 npx playwright test --retries=0` for five separate full
invocations: the medians were 133.28s (baseline), 104.57s (remove the obsolete
stagger), and 81.75s (`fullyParallel: true`); the final
`CI=1 npx playwright test --retries=0 --repeat-each=3` pass was 951/951. These
local measurements are throughput evidence, not CI timing claims.

#3491's setup-node caching experiment is also recorded by job-level timings: the
median runner-seconds regressed from 814 to 885, so caching was reverted. The only
remaining #3491 work is redundant-build cleanup; there is no setup-node cache
contract to preserve.

### Required checks and live main protection (#3494, #3498)

`.required-checks-manifest` is the reviewed source of truth and
`node scripts/check-required-checks.mjs` verifies that it covers the workflow's
jobs. The reviewed manifest currently contains 26 required contexts in this order
(the native Wind error audit runs within the existing required `Lint Gates` job).
This list records the repository contract; re-read live protection before claiming
that GitHub enforces the same set:

```text
Package Unit Tests
Pin Parity Check
Fixture Settings Drift Check
Chrome Bindings Fixture Drift Check
Lint Gates
B4push/CI Parity Check
E2E Tests
Build Site
Build Doc History
Type Check
Root Unit Tests
HTML validate
Worker Contract Proof
Theme A11y Audit
Package Wind Manifest Check
Template Drift Check
No-Host-Alias-In-Package Guard
E2E Spec Naming Guard
Flaky Tracking-Issue Guard
Wait-Debt Guard
Component-Tokens Codegen Drift Check
Bash 3.2 Compatibility Lint
A2 No-Stub Parity Gate
Dist-Mutating Test Guard
Publish Contract Gates
Slow Unit Tests
```

Re-read the live state with `gh api repos/zudolab/zudo-doc/branches/main/protection`.
The rollback was exercised and the final state reapplied. A deliberately failing
`Type Check` on scratch PR #3523 produced GitHub's `mergeStateStatus=BLOCKED` /
`mergeable_state=blocked`, proving that a required context blocks policy merge.
The historical protection readback had `enforce_admins: false` and no required PR reviews;
those are deliberate solo-maintainer deviations, not evidence that CI is
universally unbypassable. `Preview Deploy` and `Required Checks Manifest Guard`
remain reasoned allowlist entries rather than required contexts.

### Dist guard and immutable artifact convention (#3488)

`node scripts/check-dist-mutating-tests.mjs` runs in both b4push and the
`Dist-Mutating Test Guard` PR job. It is deliberately narrow: it catches known
direct build/package-lifecycle command launches in default-lane specs, but does
not claim to detect indirect wrappers, aliases, or direct filesystem writers.
The broader repository rule is a **convention**:

> A test that reads a built artifact should own an immutable snapshot of it. No
> default-lane test may launch a build or package-lifecycle command.

The 5.6.1 failure is the worked example. Fast-tier tarball tests used
`npm pack --dry-run --json --ignore-scripts` against a live package directory;
npm 10.9.4 still ran `prepare` despite `--ignore-scripts`, mutating the `dist/`
being read, while npm 11.x did not:

| npm runtime | Observed behavior for the same pack command |
|-------------|----------------------------------------------|
| 10.9.4 | Runs `prepare` despite `--ignore-scripts` |
| 11.x | Does not run `prepare` in this case |

`--ignore-scripts` is a flag, not a property. A test's read-only-ness must not
depend on one npm implementation. The tests now pack a sanitized throwaway
snapshot with lifecycle hooks removed, while the convention remains broader than
the mechanically checkable guard.

### Publish-contract job (#3484, #3489)

The `Publish Contract Gates` PR job builds `@takazudo/zudo-doc`, runs
`pnpm --filter @takazudo/zudo-doc check:prepack-contract`, and executes
`npm pack --dry-run` from `packages/zudo-doc`. This is the npm-archetype gate over
the publishable artifact, not a source-only unit check. The `create-zudo-doc`
publish contract is intentionally mapped to the existing build and package-test
jobs rather than duplicated here; both package paths are covered before release.

### Theme A11y Audit (`theme-a11y` job — PR gate, nightly and on-demand tool)

`scripts/theme-a11y-audit.ts` (`pnpm theme-a11y:audit`) renders the **built** showcase
once per (theme pack × light/dark mode × page) in a real Playwright browser and reads
computed styles to check WCAG contrast on a fixed chrome + content element inventory. It
requires a prebuilt `dist/` and a browser. The current required PR job and
T3 nightly job (`theme-a11y`) retain that browser contract, alongside a
local dev tool for partial runs while iterating on a theme pack (`pnpm theme-a11y:audit
--packs <name> --modes light`).

**The page axis is load-bearing, not a convenience** (#4033). A single-page run reported
a clean pass over a catalog with real failures, because the two chrome shapes are
structurally complementary: a leaf page under a dropdown category never renders a plain
active top-level nav item, and a root category page never renders an active sidebar
*leaf*. The default run therefore renders both `AUDIT_PAGES`, the coverage contract is
keyed **per page** (a group required on one page is not asserted on the other), and the
regression-prone hover states must produce an actual hover sample — a static count alone
can't tell "measured and fine" from "never measured". Any narrowed run (`--packs` /
`--modes` / `--pages`) prints its omitted scenarios as UNAUDITED so a partial green never
reads as full coverage.

The two default `AUDIT_PAGES` are exactly complementary — no single page in this repo's
corpus covers the inventory, and the union of these two is provably minimal at two
(measured both directions, epic #4032):

| Inventory group | `/docs/components/admonitions/` | `/docs/getting-started/` |
| --- | --- | --- |
| `header-nav-active` (plain top-level) | **ZERO** | yes |
| `header-nav-dropdown-active` | yes | **ZERO** |
| `sidebar-active-leaf` | yes | **ZERO** |
| `toc-link` / `toc-active` | yes | **ZERO** |
| `breadcrumb-link` | yes | **ZERO** |
| `admonition-title` / `admonition-body` | yes | **ZERO** |
| `content-code` | yes | **ZERO** |
| `pager-link` | yes | yes |

`header-nav-active` is the one group the pre-#4033 default page (admonitions) missed
entirely — an active top-level item never renders there, because that page's own
active header entry is a *dropdown* (a different inventory group). Switching the
default page instead of adding a second one would only trade one blind spot for
another; see #4033's evidence in epic #4032 for the reverse table.

**Scope split vs `pnpm contrast:audit`.** These two checks are not redundant:

- `pnpm contrast:audit` checks the 2 built-in **color schemes** (Default Light/Dark) by
  resolving their OKLCH values through the package resolvers — no browser, no theme-pack
  CSS. It's gated by `src/config/__tests__/contrast.test.ts` in `pnpm test:unit`
  (T0/T1). See the `color-scheme-a11y` skill.
- `pnpm theme-a11y:audit` checks every **theme pack**'s rendered CSS in a real browser —
  the only check that can catch pure-cascade theme-pack bugs (e.g. an active-nav chip
  losing contrast under one pack's stylesheet) that are structurally invisible to the
  static color-scheme check. This is what the `theme-a11y` exam job gates on. That
  parenthetical example is not hypothetical — it is the literal bug in epic #4032, which
  the audit's single-page run missed. The gap was the missing **page axis** above, not
  this check's logic; with both `AUDIT_PAGES` in place, this claim is accurate rather
  than aspirational. See `packages/zudo-doc/CLAUDE.md`'s "Theme-pack nav `:hover` guard"
  section for the authoring-side rule this audit enforces.

**Wait-discipline note (self-imposed, not mechanically enforced).**
`scripts/theme-a11y-audit.ts` is the first standalone Playwright-browser script outside
`e2e/`. `scripts/check-wait-debt.mjs` (see "Mechanical enforcement" below) only scans
`e2e/` (excluding `e2e/fixtures/`), so this script's waits are **not** covered by that
guard. Hold it to the same standard anyway: no bare `waitForTimeout` — any wait added
here must carry a same-line `// wait-ok: <why>` comment, same convention as `e2e/`.

---

## Tag Taxonomy

Every new E2E test defaults to the CI-safe lane. Tags opt tests into special handling.

| Tag | Meaning | CI behavior | Requirements |
|-----|---------|-------------|--------------|
| (none) | CI-safe default — stable, deterministic | Runs in `test:e2e:ci` (pr-checks) and `test:e2e:ci:json` (exam's CI-safe lane) | None |
| `@flaky` | Quarantined — **non-deterministic** (intermittent) failure, known root cause | Excluded from `test:e2e:ci`; runs allowed-to-fail in exam's `@flaky` lane | Inline tracking-issue URL comment on the line above the `test()` call; fix/demote/delete deadline in the issue |
| `@local-only` | **Deterministically environment-dependent** — trustworthy on a real dev machine, not runnable in the CI container | Excluded from `test:e2e:ci` AND the ubuntu exam lane (it would fail there identically); runs in the full local `pnpm test:e2e` | Inline tracking-issue URL comment on the line above the `test()` call, documenting the environmental cause |
| `@verification` | One-time **"it was done"** proof — not a regression gate, demonstrates a change worked when it landed (test-wisdom's "verification artifact") | Excluded from the CI-enforced lanes — `test:e2e:ci` (pr-checks) and `test:e2e:ci:json` (exam CI-safe lane) — via `--grep-invert` (`package.json`); never added to the `@flaky` quarantine lane either, since it isn't flaky. Like `@local-only`, it still runs under the full local `pnpm test:e2e` — useful for the author re-running their own spec while it's still `@verification` | Delete the spec or propose promotion once its one-time purpose is served — see "`@verification` lifecycle" below. Never left indefinitely tagged. |
| `@heavy` | Slow-but-deterministic (hypothetical) | Would run in CI but in a separate slow lane | N/A — no `@heavy` tests currently exist |

`@flaky` and `@local-only` are **distinct, single-meaning** tags — this is deliberate.
The pre-refactor `@local-only` was a graveyard that conflated "flaky", "heavy", and
"environment-specific", ran nowhere, and carried no tracking issue. The redefinition
splits those meanings: non-determinism → `@flaky`, slowness → `@heavy`, genuine
environment-dependence → `@local-only`. Each now **requires a tracking issue**.

### Why the burn-in alone could not place every test

A local burn-in (`--repeat-each=N`) proves *determinism* but not *CI-capability* — it
runs on a dev machine, not in the CI container. During the refactor it cleared 26
previously-`@local-only` tests as genuinely stable AND CI-safe (untagged), and 4
`smoke-doc-history` revision-data tests were quarantined `@local-only` because they
passed locally yet rendered 0 entries in CI: the smoke fixture's doc-history JSON came
back empty in the Playwright container. CI was the gate that caught that
environment-dependence — the layered design working as intended. The cause was later
root-caused and fixed (zudolab/zudo-doc#2106): under `pnpm test:e2e:ci`, pnpm sets
`INIT_CWD=<repo-root>`, so the smoke fixture's `doc-history-generate` resolved its
relative `--content-dir src/content/docs` against the **outer** repo instead of the
fixture, walking paths outside the nested smoke `.git` → 0 entries. `setup-fixtures.sh`
now pins `INIT_CWD` to the fixture dir for the smoke build, so the two-commit history
generates correctly and those 4 tests are **un-quarantined**. (An earlier
`safe.directory` attempt addressed a different, *simulated* mechanism — dubious
ownership via `GIT_TEST_ASSUME_DIFFERENT_OWNER=1` — and was disproven by CI.) Both the
`@local-only` and `@flaky` sets are now empty (the healthy state).

### How to tag a test as @flaky

If a test genuinely needs quarantining (not just a loose assertion or fragile wait):

```typescript
// zudolab/zudo-doc#NNNN — brief description of flake cause; deadline: YYYY-MM
test("feature works correctly @flaky", async ({ page }) => { ... });
```

The tracking-issue URL comment is required. `scripts/report-flaky-lane.mjs` reads
it to post pass/fail telemetry back to the issue on every exam run.

### `@verification` lifecycle

Tag an agent-authored one-off proof spec `@verification` when its only job is to
demonstrate that a specific change worked at the time it landed — not to guard against
future regressions (test-wisdom's "verification artifact" vs. "regression gate"
distinction). It is excluded from the CI-enforced lanes by the `--grep-invert` pattern in
`test:e2e:ci` and `test:e2e:ci:json` (`package.json`) — the same treatment `@local-only`
gets. The full local `pnpm test:e2e` still runs it, which is intentional: the author needs
to run their own `@verification` spec locally while it's still serving its one-time purpose.

```typescript
test("banner renders after the CSS fix @verification", async ({ page }) => { ... });
```

**Graduation requires reviewer sign-off — never self-promotion.** A `@verification` spec
becoming a permanent regression check is a deliberate, explicit decision, proposed in the
PR description and made by the reviewer, not the author. Graduation checklist:

1. **Determinism** — stable across repeated local runs, no flake.
2. **Tier assignment** — remove `@verification` and assign the tag/tier that matches its
   actual behavior (untagged for CI-safe L4, `@flaky` only if quarantining on purpose, etc.).
3. **Time-budget fit** — confirm it fits inside the target lane's budget (T1's ~10 min via
   `pnpm test:e2e:ci`, or T3's nightly `exam.yml`).

If a `@verification` spec's purpose has been served and nobody proposes graduation, delete
it — it must not accumulate indefinitely as dead weight in the suite.

---

## Quarantine Pipeline

`@flaky` is not a parking lot. Every quarantined test has a linked open issue and an
exit deadline. The exit path is exactly one of:

1. **Fix** — root-cause the flake, make the test deterministic, remove `@flaky`.
2. **Demote** — if the tested behavior is adequately covered by a static L3 read,
   rewrite the test as a `readDistFile` assertion and delete the browser test.
3. **Delete** — if the test covers something the codebase no longer does, delete it.

**Pass-on-retry is a triage signal, not a resolution.** When CI annotations show a
test passing on retry (via `scripts/report-retry-flakes.mjs` — runs in pr-checks and
in exam's e2e-full job, emits `::warning::flaky: <file> › <title> passed on retry N`
annotations), that test should enter the quarantine pipeline immediately. Do not let
retry-passes accumulate silently; they mask real intermittency.

The annotation now has a consumer (#2535): `report-retry-flakes.mjs` also files or
appends a deduped `retry-flake`-labeled GitHub issue per offending test (one open
issue per test, matched by file+title — see `scripts/lib/file-retry-flake-issue.mjs`),
using `GITHUB_TOKEN` (needs `issues: write`; wired as a job-level permission on
pr-checks' `e2e` job and via exam.yml's workflow-level `issues: write`). On fork PRs
the platform-issued token is read-only regardless of the requested permission, and if
the token is absent or `gh` fails for any reason the script degrades to
annotation-only — it never fails the job.

`playwright.config.ts`'s `trace: "on-first-retry"` + `screenshot: "only-on-failure"`
(#2535) mean a retry-pass also leaves a debuggable trace zip under `test-results/`
(Playwright's `outputDir` — a different directory from `playwright-report/`, which
only holds the list/JSON report output). Both pr-checks' `e2e` job and exam's
`e2e-full` job upload both directories as artifacts.

Note: two separate scripts handle flakiness signals —
`report-retry-flakes.mjs` = pr-checks + exam.yml retry annotations/issues;
`report-flaky-lane.mjs` = exam.yml quarantine telemetry (posts to the `@flaky` test's
linked tracking issue).

---

## Retry Budgets

| Context | Budget | Notes |
|---------|--------|-------|
| Local | 0 retries | Run tests cold; retry manually only to confirm reproduction |
| CI pr-checks | 1 retry | A single retry is the safety net for rare infra glitches |
| CI exam | 1 retry | Same; `@flaky` lane is allowed-to-fail, not retried-to-pass |
| > 2 retries anywhere | Smell | More than 2 retries masks a real problem; fix the test |

Playwright's retry count is configured in `playwright.config.ts`. If CI needs more than
1 retry to green a test suite, that is a signal to quarantine or fix, not to raise the
retry budget.

---

## Anti-Gaming Rules

These require a linked open issue, or — for the one action below marked otherwise —
explicit reviewer sign-off. No self-service exceptions:

| Action | Requirement |
|--------|-------------|
| Add `test.skip` | Linked open issue explaining why and when it unblocks |
| Add `@flaky` tag | Inline issue URL comment above the `test()` call; deadline in the issue |
| Loosen a tolerance (e.g. widen a pixel diff threshold) | Linked issue explaining the measurement uncertainty |
| Delete an assertion | Linked issue explaining what coverage was lost and what replaces it |
| Promote a `@verification` spec into a gate | **Reviewer sign-off, never self-promotion** — must pass the graduation checklist in "`@verification` lifecycle" above (determinism, tier assignment, time-budget fit) |

**Gate edits need fresh-context review.** Edits to `playwright.config.ts`,
`e2e/setup-fixtures.sh`, `.github/workflows/pr-checks.yml`, `.github/workflows/exam.yml`,
`scripts/run-b4push.sh`, `scripts/report-retry-flakes.mjs`, and `scripts/file-exam-issue.sh`
change the rules of the gate itself — the last two also auto-file/close GitHub issues, so a
bug in their dedup logic can spam or silently swallow signal. Route these through a
code review that reads the gate file from scratch — do not rely on the author's summary.

---

## Wait-Pattern Rules

All waits in E2E tests must be deterministic. Use state/event waits; never time waits.

| Pattern | Rule |
|---------|------|
| `waitForTimeout` | Forbidden unless annotated with a trailing `// wait-ok: <why>` comment on the SAME line, on a constant with a name (e.g. `DEBOUNCE_MS`). Even then, prefer an event or state wait. Mechanically enforced, zero-tolerance — see "Mechanical enforcement" below. |
| `waitForLoadState("networkidle")` | Forbidden. SPA navigations do not trigger new network requests; `networkidle` is inherently racy. |
| SPA navigation | Use `spaClick` / `spaClickSelector` from `e2e/nav-helpers.ts`. These install the `zfb:after-swap` listener and click atomically — no race window between listener registration and the click. |
| Sidebar hydration | Use `waitForSidebarHydration(page)` from `e2e/sidebar-helpers.ts` (desktop) or `waitForSidebarNav(page)` from `e2e/nav-helpers.ts` (i18n fixture). |
| Console errors | Use the extended `test` from `e2e/fixtures.ts` and call `assertNoConsoleErrors()`. Allowlist entries in `fixtures.ts` must have a `reason` string. |
| Arbitrary locator waits | Use Playwright's built-in locator assertions (`await expect(locator).toBeVisible()`, `locator.waitFor({ state: "attached" })`). These use Playwright's configured timeout, not an arbitrary in-page delay. |

### Mechanical enforcement (`scripts/check-wait-debt.mjs`)

`scripts/check-wait-debt.mjs` scans every git-tracked `.ts` file under `e2e/` (excluding
`e2e/fixtures/`, which is fixture content, not spec/helper code) for `waitForTimeout(` call
sites. Any call site without a `// wait-ok: <why>` comment on the same line fails the guard —
zero-tolerance, no ratchet/baseline file, since current debt is zero. Wired into `pnpm b4push`
(step 12) and its own pr-checks job (Wait-Debt Guard). Example:

```typescript
await page.waitForTimeout(RESIZE_DEBOUNCE_BUFFER_MS); // wait-ok: settle window for the 150ms ResizeObserver debounce (see comment above)
```

### The key invariant

*Every wait must be keyed to an observable state transition, not a duration.*

If a test needs `waitForTimeout`, that is usually a sign the code under test lacks a
testable event or state signal. Consider adding one to the production code rather than
sleeping in the test.

## Package Wind manifest and native error audit

`scripts/check-package-wind-manifest.mjs` (`pnpm check:package-wind-manifest`)
byte-compares the generated `dist/wind.json` against the current package class
candidates. The removed `./safelist.css` and `./theme-no-reset.css` exports remain
negative package contracts. `./wind.json` is the public candidate/token manifest.

`pnpm exec zfb wind audit --project-root . --fail-on error` is required in b4push
and the existing required `Lint Gates` CI job. Error-severity diagnostics and invalid
configuration must exit nonzero; the unflagged command can exit zero on errors.
Keep clean, unsupported-utility and invalid-config controls. Exit status alone does
not establish emitted utility or authored selector coverage; the manifest and
built-output contracts retain that separate responsibility.

## Current ZFB verification

Use the pnpm version from the root `packageManager` field and the exact ZFB
family from the root `dependencies`. On a cold checkout run
`corepack pnpm install --frozen-lockfile` and `pnpm check:pin-parity`.
Run `pnpm test` to rebuild the workspace packages in dependency order and
execute the root and package unit suites. Run `pnpm verify:worker-contract`
for the generated Worker and see the T1 CI gates for A2 input selection.

## Historical migration source resolution recipes (#4438, #4470)

These commands record the ZFB 5.2.0 and pnpm 10.30.3 migration baseline.
On a cold migration worktree the historical procedure installed
with `corepack pnpm@10.30.3 install --frozen-lockfile --ignore-scripts`. Source-only
focused units use `ZFB3_SOURCE_RESOLVE=1 corepack pnpm@10.30.3 exec vitest run
--project scripts <spec>` or the package test command. The port helper interface is
`node scripts/zfb3-port-check.mjs <owned paths…>`; its unresolved imports remain failures.

The implemented #4438 commands are:

```sh
node scripts/zfb3-port-check.mjs packages/zudo-doc/src/theme-toggle/index.tsx
ZFB3_SOURCE_RESOLVE=1 corepack pnpm@10.30.3 exec vitest run --config packages/zudo-doc/vitest.config.ts packages/zudo-doc/src/theme-toggle/__tests__/theme-toggle-interaction.test.tsx
ZFB3_SOURCE_RESOLVE=1 corepack pnpm@10.30.3 exec vitest run --config vitest.config.ts scripts/__tests__/check-client-export-names.test.ts
node scripts/check-client-export-names.mjs
```

Substitute the owned paths/config. The port helper checks package and host projects,
fails on owned or compiler/config diagnostics and separately reports unrelated
ones; a filtered diagnostic count does not certify the full integration typecheck.

Import `packages/zudo-doc/src/__tests__/helpers/zudo-react.ts` by relative path.
`renderSsr(node)` uses native server rendering. Await
`renderIsland(Component, props, { identity, mode?: 'hydrate' | 'mount' })` for
`{ container, root, handle, diagnostics, dispose }`. Identity's component/build must
match server and client. Default hydrate starts from connected server-rendered
island HTML; mount uses an explicit skip-SSR wrapper. Install DOM globals before
importing a client entry. `flushAll()` drains owned work, while tests await their
own application promises. Dispose and remove the host after each test. Diagnostics
are failures unless explicitly asserted. `beforeActivate(root)` can plant dirty
controls or mismatches between SSR and activation. Keep the native harness controls
for hydration, fresh mount, dirty forms, interaction, disposal and fail-closed
mismatch without fallback mount.

Source-resolution units prove owned source contracts, not packed exports or built
markup. Publish/prepack, no-host-alias, source/client graph, generator drift and
Wind manifest guards remain independently required. Native package/site builds,
A2 slow builds and all browser/fixture runs use the shared heavy guard. A2 captures
can be preserved with `ZUDO_A2_CAPTURE_DIR=<external-directory>` while running the
`A2 no-stub` subset; raw HTML, existing normalized HTML, fingerprints and build
output remain available for per-page causal review. Fingerprint references live
outside the linked package tree to avoid changing its source identity when the
reference changes. No build identity, runtime marker or markup is normalized away.

### Offline A2 causal evidence (#4538)

Use `python3 scripts/a2-causal-diff.py --help` to compare already accessible A2
capture directories. This optional offline helper validates the three raw/normalized
pages and manifests, immutable capture source SHAs, accepted reference hashes from
an independently specified source, exact source pack maps, and stylesheet version
obligations. It uses the unchanged JavaScript normalizer through Node and writes
complete raw, normalized and forensic residual diffs to a new directory outside
the repository and Git metadata. Captures also stay outside the linked package.
It does not download artifacts, build, or update references.

```sh
python3 scripts/a2-causal-diff.py \
  --repo "$PWD" \
  --baseline /tmp/a2-accepted --candidate /tmp/a2-candidate \
  --baseline-source <actual-baseline-checkout-sha> \
  --candidate-source <actual-candidate-checkout-sha> \
  --reference-source <accepted-reference-commit-sha> \
  --output /tmp/a2-comparison-new
```

Supply full immutable SHAs from independently reviewed capture evidence; a manifest
alone is not proof of its own authenticity. Required Git objects must already be
available locally. Preserve original archive checksums and run/job/checkout evidence
separately. The helper reports source trees but does not certify their equivalence.

Exit **0** means only exact normalized capture equality. Exit **1** means differences
require review, including when restoring only observed identity values and source-backed
pack-version values reproduces the baseline. Exit **2** means invalid evidence or an
unsupported contract. Native identities are explicitly **observed, freshness unverified**:
even a coherent token may be stale. Review residual diffs, then independently justify
any reference change and obtain fresh required CI with A2 actually executed. A helper
report cannot replace the release checkout/tree/artifact requirements in `RELEASE.md`.

This is the bounded maintenance fallback, not semantic gate separation: strict hashes,
all existing assertions and shared-normalizer callers remain unchanged. Native identity
baseline churn remains. [Design and regression evidence](docs/findings/4538-a2-causal-helper.md)
records why no equivalent independent expected-identity check was demonstrated.

Hydration probes must demonstrate an actual registered island, real handler input,
repeated state changes and cleanup. For non-root deployments retain prefixed asset
requests and navigation without a new Document request; native preview and deployed
mount behavior are separate controls. Browser/runtime checks and hosted CI remain
required for the applicable candidate surfaces; a partial local pass does not
replace them. Human IME evidence follows the latest
[owner disposition](docs/findings/4430-zfb3-migration/2026-10-11-post-merge-status.md):
Apple IME **NOT RUN / OWNER WAIVED**, A3 **PARTIAL / UNVERIFIED**, A5 **NOT RUN**.
ATOK A1/A2 results retain their original SHAs and are not claimed repeated on
the latest candidate. Historical byte/browser diagnostics retain their accepted
differences rather than becoming equality or PASS claims.

## Sidebar client transport (#4536)

Native desktop/mobile factories validate navigation data before projecting client
fields. Both local nodes and broader `navigation.roots` exclude descriptions;
server navigation/category data retains them. Custom hosts can use
`toSidebarClientData` from `@takazudo/zudo-doc/sidebar`. Custom mobile overrides
are copied without remapping their URLs. The existing opaque navigation identity,
occurrence topology and expansion metadata remain intact.

`client-data.test.ts` and `sidebar-client-data.test.tsx` cover recursive field
selection, malformed discarded data and actual native serialized props. The
sidebar interaction suites exercise projected data through native hydration.
See [the reviewed design](docs/findings/4536-sidebar-client-transport.md).
This projection does not exempt A2 bytes or establish release provenance.
