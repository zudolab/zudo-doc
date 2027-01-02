# zudo-doc

This file is the shared, canonical instruction file for every coding agent (Codex, Claude Code, Grok and others). Each directory-scoped `AGENTS.md` adds rules for its subtree. A `CLAUDE.md` beside it only imports it with `@AGENTS.md` and adds Claude Code specifics; put shared rules here, never in `CLAUDE.md`.

Minimal documentation framework built with zfb, MDX, zudo-wind, and zudo-react islands. The repository targets zfb exclusively. Versions live in `package.json`, `mise.toml` and `pnpm-lock.yaml` — never restate them here. Changes planned for the next release go in the `unreleased.mdx` changelog pages; releases follow `RELEASE.md`. Setup on a new machine and the local-zfb/zdtp escape hatch are in `CONTRIBUTING.md`.

## Tech Stack rules

- **zudo-wind** — `zudoDoc()` supplies the token defaults, reset and the `@takazudo/zudo-doc/wind.json` manifest. Author CSS variables in `:root`; do not add Tailwind imports or `@theme`/`@source` directives. Run `pnpm exec zfb wind audit --project-root . --fail-on error` — without the flag, errors exit zero.
- **zudo-react** — zfb's owned JSX/signals runtime. No Preact is installed (zdtp bundles its own runtime). Do not add Preact or return Preact nodes to owned JSX.
- **zfb semantic highlighting** — document fences use zfb's build-time renderer; HtmlPreview lazily imports the public `@takazudo/zfb-md-wasm/highlight` subpath. Both emit `pre.hi-root` / `hi-*` classes resolved through `--zd-syntax-*` tokens. Do not add Shiki, theme-name config, inline token colors, or package-internal WASM paths.
- **TypeScript** — the project `tsconfig.json` extends `@takazudo/zudo-doc/tsconfig.base.json`. `noUncheckedIndexedAccess` is a deliberate showcase-only strictness (not in the shared base). `types: ["node"]` is explicit because TypeScript 7 defaults `types` to `[]`; `paths` are relative to the file because TypeScript 7 rejects `baseUrl`. Remove any React→Preact compatibility paths.
- **zfb bundling** — zfb bundles natively with Rolldown; removed bundler selectors must stay unset.

## Commands

Use the pinned pnpm from `mise.toml`. Scripts are in `package.json`; the non-obvious facts:

- `pnpm dev` runs zfb dev (port 4321), the doc-history server (port 4322), the `docSources` watcher and `@takazudo/zudo-doc`'s JS + declaration watchers via the package-owned `run-parallel`. **A fatal exit in any one tears down all of them** by design — see the `#3129` section in `packages/zudo-doc/AGENTS.md` before "fixing" it.
- A stale dev process on 4321/4322 makes the next launch fail fast with `EADDRINUSE`; kill it manually after confirming the PIDs are yours (`lsof -ti :4321 -ti :4322`). **Do not re-add a port-kill hook**: matching by port alone silently killed unrelated apps (4321 is also the Vite default).
- `pnpm preview` packages the built `dist/` with the adapter-only root `cloudflare.config.ts` and serves it through Workerd. Production and PR-preview deploys still run Wrangler against `wrangler.toml`.
- `pnpm b4push` is the local pre-push suite; the step list is `scripts/run-b4push.sh`. Playwright E2E is CI-only (`TESTING.md`). The content-bridge guard has two halves: `strictContentBridge: true` in `zfb.config.ts` fails plain `pnpm build`, and `scripts/check-content-fallback.mjs` is the allowlist-gated b4push half.

### Workspace build prerequisite

`dev`, `build`, `check`, `test:unit` and friends run `ensure:workspace-build` first, so an `--ignore-scripts` tree self-heals.

- **Order is mandatory:** `@takazudo/zudo-doc-history-server` builds before `@takazudo/zudo-doc` (its `tsc` pass imports the history server's declarations; a cold single build fails with TS2307). `scripts/ensure-workspace-build.mjs` owns the order.
- **It checks existence, not freshness.** After deleting or renaming a source file or removing an `exports` entry, run `pnpm build:workspace`.
- Don't run `pnpm test`, `pnpm build:workspace` or `pnpm b4push` while `pnpm dev` is live — they rewrite `dist/` under the watchers. `pnpm check` is safe.

## Automation

lefthook pre-commit formats staged `*.md`/`*.mdx` and re-adds them. `pnpm install` installs lefthook and the worktree pre-push hook.

## Worktree push policy (enforced)

Pushing from a git worktree under `worktrees/` is forbidden: only the manager session in the main checkout pushes, after merging topic branches locally. CI runs on every push, so child pushes multiply CI cost on intermediate state and pre-empt the manager's review.

- `.git/hooks/pre-push` (source `scripts/hooks/pre-push`, installed by `scripts/install-git-hooks.sh`) enforces this. It is deliberately not managed by lefthook, which reads config from the worktree toplevel and would skip it. Reinstall with `pnpm init-worktree`.
- Child agents commit locally and report the branch and SHAs; do not retry a blocked push. `ALLOW_WORKTREE_PUSH=1` is a human-only bypass — **never set it in agent prompts** or pass it to children.

## Repository map

- `zfb.config.ts` — the one config entry: `zudoDoc({ ...settings, chromeBindingsModule })`. Collections, plugins and markdown wiring are package-owned (`zudoDocPreset()`); there is no root `plugins/` directory.
- `packages/zudo-doc/` is the framework (chrome, routes, islands, plugins, preset, CSS); `create-zudo-doc` (scaffold CLI), `doc-history-server` and the opt-in `search-worker` sit beside it.
- `src/`, `pages/lib/`, `src/chrome-bindings.tsx` — **showcase** code demonstrating every feature with real data; a fresh scaffold has none of it. Chrome customization goes through `chromeBindingsModule` (contract in `packages/zudo-doc/AGENTS.md`).
- `.claude/`, `.codex/`, `.agents/skills/` and every `CLAUDE.md`/`AGENTS.md` are published under `/docs/claude/` and `/docs/codex/` by `docSources`, so never put private notes in them. Machine-local overrides (`CLAUDE.local.md`, `AGENTS.override.md`, `*.local.*`) stay untracked; `node scripts/agent-workflows/check.mjs` fails when such a file, or any untracked file, would be collected.

## Docs, i18n and the doc skill

- "Update docs" means the showcase content in `src/content/docs/` (EN) and `src/content/docs-ja/` (JA).
- **Bilingual rule:** create or update both EN and JA versions. Exceptions and the writing workflow: `src/content/AGENTS.md`.
- The default locale is served unprefixed (`/docs/…`, Japanese at `/ja/docs/…`) through the route split in `pages/`. There is no `prefixDefaultLocale` option.
- `scripts/setup-doc-skill.sh` (`pnpm setup:doc-skill`) generates a gitignored `.claude/skills/<name>/SKILL.md` — never track it; edit the script instead. The script is also the template copied to scaffolds.

## Doc history and CI

Doc history lives in the standalone `@takazudo/zudo-doc-history-server` so expensive `git log --follow` walks never block the site build: a server on 4322 in dev (proxied by the doc-history plugin), a batch CLI in CI's parallel `build-history` job. The env-var decision table (`SKIP_DOC_HISTORY`, `DOC_HISTORY_SKIP_POSTBUILD`, `GEN_DOC_HISTORY`) is documented on `shouldGeneratePostBuild` in `packages/zudo-doc/src/plugins/internal/doc-history/index.ts`. CI jobs, including E2E, use full clones (`fetch-depth: 0`) so pages get real git dates. One-time Cloudflare operator setup is done; read `docs/ops/workers-cutover.md` before a fresh cutover or account change.

## Feature Change Checklist

**This is the one canonical ordering** — `packages/create-zudo-doc/AGENTS.md` points here; do not fork it. A feature's field census lives in `packages/zudo-doc/src/config.ts`, and a generated project's config is one diff-from-defaults `zfb.config.ts`. When adding or removing a feature, update in order:

1. **`packages/zudo-doc/src/config.ts`** — the field on `ZudoDocConfig` with a `@default` JSDoc (enforced by `config-jsdoc.test.ts`); defaults in the browser-safe `src/settings-defaults.ts`.
2. **`packages/zudo-doc/src/preset.ts`** — wire any new plugin or collection in `zudoDocPreset()`. Generated projects never wire plugins directly.
3. **`packages/create-zudo-doc/src/zfb-config-gen.ts`** — `DEFAULT_MIRROR` (a hand-kept copy; the generator can't import the package), `buildDesiredConfig()`, `FIELD_ORDER`.
4. **`packages/create-zudo-doc/src/features/<name>.ts`** — register in `features/index.ts` (or `scaffold.ts` for `skillSymlinker`/`claudeSkills`/`claudeSkillsWriting`/`changelog`). Most features need only step 3; add a `postProcess` patch or template files only when no package-owned equivalent exists. Add a CLI flag via `FEATURES` in `src/constants.ts`.
5. **`packages/create-zudo-doc/templates/features/<name>/files/`** — only for a genuine gap.
6. **`packages/create-zudo-doc/src/scaffold.ts`** — dependencies in `generatePackageJson()`.
7. **`packages/create-zudo-doc/src/__tests__/scaffold.test.ts`** — manifest-shape assertions and the settings-drift guard.
8. **`src/config/settings.ts`** — keep the showcase demonstrating the field.
9. Run the `l-update-generator` skill to verify no drift remains.

**Template counterpart rule:** this also applies to incremental improvements (token migrations, icon sizing, spacing). Files under `packages/create-zudo-doc/templates/base/` with a showcase counterpart must change together; `pnpm check:template-drift` verifies, except files in `.template-drift-allowlist`, which need manual review.

**e2e fixture sync:** a field added to `src/config/settings.ts` must be mirrored into every `e2e/fixtures/*/src/config/settings.ts`, or allowlisted in `.fixture-settings-drift-allowlist` with a `# reason:` comment (CI: `scripts/check-fixture-settings-drift.mjs`). The check diffs `settings.ts`, not `zfb.config.ts`, because every `zfb.config.ts` is an identical shell with no field names.

**Content typography (`.zd-content`) ships once from `packages/zudo-doc/src/content.css`.** Never re-inline it into any `global.css`. Generated projects see a change only after a new package release and a `create-zudo-doc` pin bump.

## Where else to look

- `TESTING.md` (test strategy and required checks), `RELEASE.md` (releases, toolchain bumps), `CONTRIBUTING.md` (setup).
- Directory-scoped files load when working there (Codex and Grok read `AGENTS.md` from the root down to the working directory; Claude Code reads the sibling `CLAUDE.md`, which imports it): `src/AGENTS.md` (components, tokens, CSS rules), `src/config/AGENTS.md` (tags), `src/content/AGENTS.md` (doc writing), `e2e/AGENTS.md` (fixtures), `packages/*/AGENTS.md` (the zudo-doc one also holds the theme-pack author contract).

## Agent skills and tool entry points

- **Shared workflow skills are canonical in `.agents/skills/<name>/SKILL.md`:** `l-release`, `l-release-audit`, `l-release-recover`, `l-zudo-bump` and `l-deps-bump`. Codex reads `.agents/skills/` directly. `node scripts/agent-workflows/sync.mjs` generates the Claude Code (`.claude/skills/<name>/`) and Grok Build (`.grok/skills/<name>/`) entry points from them, plus the legacy aliases `l-make-release` and `zudo-doc-version-bump`. Never edit a generated entry; edit the canonical skill and re-run the sync. `node scripts/agent-workflows/check.mjs` (part of `pnpm check:agent-workflows` and b4push) fails on a stale or hand-edited entry.
- Other project skills still live in `.claude/skills/`; any agent can read those `SKILL.md` files directly. `.codex/skills/` links the ones Codex needs.
- Codex resources live in `.codex/`: `config.toml` (project settings), `agents/` (role profiles), `rules/` (command safety rules), `hooks.json` plus `hooks/` (shell-tool checks). Refresh the documentation skill with `pnpm setup:doc-skill:codex`; its generated `zudo-doc-wisdom` output is machine-local and ignored.
- Use `pnpm` and the existing `package.json` script rather than invoking an equivalent tool directly.

## Branches

`main` is the only release and deploy branch. A `develop` branch, when one exists, is integration-only: PR Checks and Starter Demos Verify run on PRs to it, but nothing publishes or deploys from it (publish workflows prove the tag commit is on `origin/main`; deploy workflows trigger on `main` pushes only). The PR preview deploy is skipped for PRs into `develop`. It returns to `main` through a normal, history-preserving merge PR.
