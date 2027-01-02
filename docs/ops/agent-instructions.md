# Agent instructions and workflow skills

How project instructions and shared workflow skills are laid out for Codex, Claude Code and
Grok Build, and where every rule from the former `CLAUDE.md`-canonical layout went
(#5018, request key HUMAN-270102-ZSK-W21).

## Layout

| Kind | Canonical | Tool entry points |
| --- | --- | --- |
| Instructions | `AGENTS.md` in each scoped directory | `CLAUDE.md` beside it: the single line `@AGENTS.md`, plus Claude Code specifics (root only). Codex and Grok read `AGENTS.md` natively; Grok also reads `CLAUDE.md`. |
| Shared workflow skills | `.agents/skills/<name>/SKILL.md` | Codex reads `.agents/skills/` natively. `.claude/skills/<name>/SKILL.md` and `.grok/skills/<name>/SKILL.md` are generated stubs (`node scripts/agent-workflows/sync.mjs`). |
| Other project skills | `.claude/skills/<name>/SKILL.md` (unchanged) | `.codex/skills/` symlinks where Codex needs one. |

`node scripts/agent-workflows/check.mjs` verifies the layout: every scoped `CLAUDE.md`
starts with `@AGENTS.md`, every generated entry is current, the legacy aliases resolve, and
no untracked or machine-local file would be collected by `docSources`.

## Instruction file inventory

| Scope | Former canonical | Now canonical | `CLAUDE.md` now | Notes |
| --- | --- | --- | --- | --- |
| repo root | `CLAUDE.md` (+ Codex-only `AGENTS.md`) | `AGENTS.md` | `@AGENTS.md` + web bootstrap, `/skill` invocation, generated-entry warning, doc-reviewer agent | The old root `AGENTS.md` Codex guidance moved into the new root `AGENTS.md` ("Agent skills and tool entry points"); new "Branches" section documents `develop`. |
| `e2e/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | Moved verbatim. |
| `packages/create-zudo-doc/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | `/l-generator-cli-tester` etc. reworded as tool-neutral skill references. The generator's own scaffolded `AGENTS.md`/`CLAUDE.md` output is unchanged. |
| `packages/doc-history-server/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | Moved verbatim. |
| `packages/search-worker/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | Moved verbatim. |
| `packages/zudo-doc/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | Moved verbatim (theme-pack author contract included). |
| `src/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | "invoke `/zudo-doc-design-system`" → read the skill by path. |
| `src/config/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | Moved verbatim. |
| `src/content/` | `CLAUDE.md` | `AGENTS.md` | `@AGENTS.md` | "invoke `/zudo-doc-writing-rules`" → read the skill by path. |
| `packages/zudo-doc/src/__tests__/fixtures/target-manifest/` | — | — | unchanged | Test fixture, not an instruction file; excluded from the migration and the check. |

Cross-references to `…/CLAUDE.md` sections in `README.md`, `CONTRIBUTING.md`, `TESTING.md`,
`.template-drift-allowlist`, `tsconfig.json`, `packages/zudo-doc/tsup.config.ts`,
`packages/zudo-doc/package.json` and `packages/doc-history-server/src/git-history.ts` now
name the `AGENTS.md` file. A remaining bare "CLAUDE.md" mention still resolves, because each
`CLAUDE.md` imports its `AGENTS.md`.

## Skill mapping

| New canonical skill | Replaces / absorbs | Preserved from the old skill |
| --- | --- | --- |
| `l-release` | `l-make-release` (alias kept), release half of `zudo-doc-version-bump` (alias kept) | `l-make-release` arguments (`<version>` or `<mode>`, `--confirm`), autonomy rule, RELEASE.md step map, Cloud Actions path, report; `zudo-doc-version-bump` arguments (`major`/`minor`/`patch` skip the proposal), conventional-commit classification, package-ownership routing table, six-note rules and the exact "No package-specific changes" wording. Its confirmations are kept: invoked as `zudo-doc-version-bump`, `l-release` runs in the `legacy-version-bump` mode (propose and wait unless `major`/`minor`/`patch`, ask before tagging, ask before publishing), recorded in `authorization.json`. The old local `git tag`/`git push`/`gh release create` steps are **not** carried over: RELEASE.md's guarded helpers and `release-actions.yml` replaced them. |
| `l-release-audit` | new (read-only) | Audits notes, guides, CLI, generated templates, public API and changelogs before step 3, and the A2/integration/tag/publication evidence after it. Writes nothing. |
| `l-release-recover` | "resume" rules of `l-make-release` | Re-runs only the unfinished step with the same inputs; never changes version, integration SHA or evidence identifiers; writes only with an `authorization.json` carrying the person's request and the confirmations its mode requires (never inferred from progress). |
| `l-zudo-bump` | new (procedure of the user-level `dev-bump-zudo-deps`) | `@takazudo/*` only, channel-preserving (stable/next), exempt from the release-age window. |
| `l-deps-bump` | new | Third-party dependencies, 24-hour minimum release age, `@takazudo/*` excluded, exact-version exceptions only. Uses `scripts/agent-workflows/deps-resolve.mjs`. |

## docSources privacy

`docSources` publishes `.claude/` (skills, commands, agents, every `CLAUDE.md`), `.codex/`
(config, agents, hooks, rules, skills, every `AGENTS.md` and `AGENTS.override.md`) and
`.agents/skills/`. It walks the filesystem, not git, so an untracked file in those places
would be published by a local build. `check.mjs` fails when any file under a collected path
is untracked (including ignored files such as a skill's `node_modules/`, see #5006) or when a
tracked collected file looks machine-local (`*.local.*`, `AGENTS.override.md`,
`CLAUDE.local.md`, `.env*`). Only the exact files `scripts/setup-doc-skill.sh` generates for
the machine-local `zudo-doc-wisdom` skill are exempt; any other file beside them is a finding.
Like docSources, the check skips a symlink only when it points into an actual output root
(`docsDir`, locale `dir`s and version `docsDir`s from `src/config/settings.ts`, plus `dist`,
`.zfb`, `.zfb-build`, `public/doc-sources`); any other linked directory, such as a content
fixture folder, is walked. `scripts/__tests__/agent-workflows-discovery.test.ts` runs the real
docSources discovery, asserts every untracked file it would publish is reported, and asserts the
skipped roots equal docSources' own excluded roots. `.grok/` is not a `docSources` root and is never published.
