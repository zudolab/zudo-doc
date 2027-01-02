# create-zudo-doc

CLI scaffold tool for new zudo-doc sites. The `zudo-doc eject <component>` CLI and its `.zudo-doc.json` provenance marker are specified in `docs/eject-contract.md` (this package); the `zudo-doc` bin itself ships from `@takazudo/zudo-doc` so it is reachable in generated projects.

## Architecture (minimal scaffold)

The generator emits a locked minimal manifest: one config file (`zfb.config.ts`, `zudoDoc({ ...only fields the user chose })`), markdown content, and a few unavoidable root files. Layout, chrome, islands, default tokens and even the doc routes (`packageOwnedRoutes`) ship from `@takazudo/zudo-doc`.

1. Copy `templates/base/` verbatim (no injection anchors remain; `global.css` is patched by at most one feature's `postProcess`).
2. Generate the one `zfb.config.ts` with `src/zfb-config-gen.ts`, diff-from-defaults against `DEFAULT_MIRROR`, a hand-kept copy of the package's `DEFAULT_SETTINGS` (the generator cannot import the package).
3. Compose features. Most are **pure settings-field emission**; each `src/features/<name>.ts` header says why it has nothing (or little) to inject. Only `docHistory`, `designTokenPanel` and `tagGovernance` use a small `postProcess` patch.

Rules worth knowing:

- Base and i18n doc stubs always consume `virtual:zudo-doc-chrome-bindings`. The doc-history post-processor spreads the configured object first and replaces only `DocHistory` — it must never drop primary slots, `headerRightComponents` or `mdxExtras`.
- `CreateOptions` (`src/api.ts`) and `PresetJson` (`src/preset.ts`) must stay in parity, including preset-only options such as `changelogPackages` (#2922). Shape validators for `headerRightItems`/`metaTags`/`changelogPackages` live in `preset.ts`; extend them rather than re-implementing allowlists.
- `src/utils.ts`'s `resolveTargetDir`/`destinationLabel` is the one destination resolver; `scaffold.ts`, `api.ts` and `index.ts` must not re-derive `path.resolve(cwd, projectName)` (#4023).
- `src/cli.ts`: the first positional is a destination (may be a path); `--name` is a bare package name. Keep them split — the project-name grammar must keep rejecting a path in `--name`.
- `src/authoring-gen.ts`: `AUTHORING.md` is the one editorial policy; `README.md`, `AGENTS.md` and `CLAUDE.md` only point to it and must not reference optional skills.
- `src/templates.ts` (starter templates): precedence is template defaults < preset values < explicit CLI flags/feature choices. The showcase Preset Generator mirrors it in `src/lib/preset-generator-logic.ts`, guarded by `preset-generator-lists-sync.test.ts`.
- `src/preset.ts` resolves `--preset` JSON into `UserChoices`; it is unrelated to the package's `@takazudo/zudo-doc/preset`.
- `src/compose.ts` keeps the `Injection`/`applyInjections` machinery with an empty `ANCHOR_FILES` as infrastructure only; prefer a targeted `postProcess` patch.

### Template Directories

| Directory | Role |
|-----------|------|
| `templates/base/` | The static half of the minimal manifest (barebone, EN-only): the doc and home page stubs, the `global.css` `@import` chain, the extends-form `tsconfig.json`, `scripts/check-links.js`, `scripts/setup-doc-skill.sh` and favicons. It ships **no component overrides** — the package owns chrome and islands. `zfb.config.ts`, `package.json`, `CLAUDE.md`, `AGENTS.md`, `README.md`, `AUTHORING.md`, `.gitignore` and `pnpm-workspace.yaml` are generated, not copied. |
| `templates/features/*/files/` | Only `claudeSkills`, `claudeSkillsWriting` (both driven from `scaffold.ts`) and `i18n` have one. `tagGovernance` writes its vocabulary module inline from `postProcess`. The retired `tauri`/`tauriDev` features are rejected as positive flags/preset names (#4758); their negative forms are accepted as unadvertised no-ops. |

## Testing

- `pnpm test` runs the vitest suites in `src/__tests__/`. Rebuild (`pnpm build`) before CLI integration tests.
- The `l-generator-cli-tester` skill (argument: `<pattern>`) tests one generation pattern end to end; the `l-run-generator-cli-whole-test` skill runs every pattern and fixes failures. The pattern list lives in those skills.

## Adding a New Feature

Follow the **Feature Change Checklist in the repo-root `AGENTS.md`** — the single canonical ordering, starting at `packages/zudo-doc/src/config.ts`. No second copy is kept here because two hand-maintained orderings drifted. Afterwards run the `l-update-generator` skill.
