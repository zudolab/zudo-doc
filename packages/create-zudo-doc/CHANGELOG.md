# Changelog

All notable changes to `create-zudo-doc` are documented in this file.

The format is based on Keep a Changelog, and release notes are generated from the changelog MDX pages.

## [Unreleased]

No unreleased changes yet.

## [19.4.0] - 2027-01-01

### Other Changes

- New projects use `@takazudo/zudo-doc` at `^19.4.0` and, when document history is enabled, `@takazudo/zudo-doc-history-server` at `^19.4.0`.

## [19.3.3] - 2026-12-30

### Other Changes

- New projects use `@takazudo/zudo-doc` at `^19.3.3` and, when document history is enabled, `@takazudo/zudo-doc-history-server` at `^19.3.3`.

## [19.3.2] - 2026-12-30

### Other Changes

- New projects use `@takazudo/zudo-doc` at `^19.3.2` and, when document history is enabled, `@takazudo/zudo-doc-history-server` at `^19.3.2`.
- New projects pin ZFB, its runtime and Markdown WASM to 10.2.1. Projects that include the Cloudflare adapter pin it to the same version.

## [19.3.1] - 2026-12-26

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^19.3.1` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.3.1`.
- New standalone projects pin the ZFB family to 10.2.0.
- New projects that enable the design token panel pin `@takazudo/zdtp` 0.12.0.
- New projects that enable doc history pin `diff` at `^8.0.4 || ^9.0.0 || ^10.0.0`.

## [19.3.0]

Release date: 2026-12-24

### Features

- `-v` / `--version` prints the `create-zudo-doc` version. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))
- Unknown keys in a `--preset` file, including unknown `metaTags` keys, print a warning naming them. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))

### Bug Fixes

- Unknown flags, a value flag without its value, and extra positional arguments are errors that name the arguments, point to `--help` and exit with status 1. They used to be ignored and the wizard started. A boolean flag no longer takes the next argument, so `--yes my-docs` scaffolds into `my-docs`. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))
- A failed dependency install prints the package manager's error output, keeps the install command in the next steps and exits with status 1. It used to print "Done! Your project is ready" and exit 0. A failed `git init` now prints git's message (it stays non-fatal). ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))
- Cancelling a prompt prints `Cancelled.` and exits with status 1 instead of exiting 0 silently. Without a terminal and without `--yes` or `--preset`, the CLI explains what to pass and exits with status 1 instead of showing a prompt and exiting 0. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))

### Other Changes

- Generated MCP projects pin the Cloudflare CLI `cf` 1.4.0. ([#4987](https://github.com/zudolab/zudo-doc/issues/4987))

## [19.2.0] - 2026-12-23

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^19.2.0` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.2.0`.

## [19.1.4] - 2026-12-23

### Bug Fixes

- New projects install `@types/node` `^26.6.12`, which matches the Node.js 26 `engines` floor. Earlier versions installed the Node.js 22 types (#4909).

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^19.1.4` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.1.4`.
- New standalone projects pin the ZFB family to 10.1.0.
- New projects that enable the design token panel pin `@takazudo/zdtp` 0.11.5. The panel package API is unchanged.
- New projects that select the MCP preset pin the Cloudflare CLI `cf` 1.3.0.

## [19.1.3] - 2026-12-21

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^19.1.3` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.1.3`.
- New projects that enable the design token panel pin `@takazudo/zdtp` 0.11.4. The panel package API is unchanged.

## [19.1.2] - 2026-12-21

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^19.1.2` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.1.2`.

## [19.1.1] - 2026-12-20

### Other Changes

- Raise the `typescript` floor to `^7.1.2`.
- New projects depend on `@takazudo/zudo-doc` `^19.1.1` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.1.1`.

## [19.1.0] - 2026-12-20

### Other Changes

- New standalone projects pin the ZFB family to 10.0.1 and exclude `@takazudo/*` from pnpm trust downgrade checks. This keeps both locally built Darwin packages in the lockfile. The existing `undici-types@6.21.0` exception and release-age setting are unchanged. Nested projects use their parent workspace policy.
- New projects depend on `@takazudo/zudo-doc` `^19.1.0` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.1.0`.

## [19.0.1] - 2026-12-20

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^19.0.1` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.0.1`.

## [19.0.0] - 2026-12-19

### Breaking Changes

- New projects pin the ZFB family to 10.0.0: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected. ZFB 10.0.0 writes static output under decoded UTF-8 paths. Rebuild after upgrading, and drop host rules that rewrote requests to encoded on-disk names. Static projects need no configuration change beyond that rebuild.

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^19.0.0` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^19.0.0`.
- New projects that enable the design token panel pin `@takazudo/zdtp` 0.11.3. The panel package API is unchanged.

## [18.0.0] - 2026-12-19

### Features

- Add three starter templates: `minimal`, `standard` and `icon-navs`. Minimal seeds one Getting Started page with every optional feature off except the footer copyright. Standard seeds ten English or Japanese pages in Getting Started, Guides and Components, each with a header navigation entry, and keeps the ordinary feature defaults. Icon Navs is Standard plus Rounded `categoryIcons` (`rocket`, `book-open`, `components`). See Starter Templates ([#4940](https://github.com/zudolab/zudo-doc/issues/4940)).
- Choose a template with the new wizard step "Choose a starter template" (after the project name and language, Standard preselected), the `--template <id>` flag, the preset `"template"` field or the API `template` option. The template supplies feature defaults; preset values and explicit flags or feature lists still win, and `--template` overrides a preset. An unknown identifier fails before any files are written. Without a template, `--yes`, `--preset` and API runs keep the earlier three-page Getting Started output ([#4941](https://github.com/zudolab/zudo-doc/issues/4941), [#4942](https://github.com/zudolab/zudo-doc/issues/4942)).
- The Setup Preset Generator adds a starter template select that applies the template's feature defaults and exports `"template"` and `--template` ([#4944](https://github.com/zudolab/zudo-doc/issues/4944)).

### Starter navigation and footer

- The Icon Navs template also sets `categoryIcons.headerNav: true`, so its Getting Started, Guides and Components header links show their icons ([#4956](https://github.com/zudolab/zudo-doc/issues/4956)).
- Every scaffold with the footer copyright on, including all three templates, writes `Copyright © <year> Your Name. Built with zudo-doc.` with `zudo-doc` linked to `https://zudo-doc.zudolab.dev/` ([#4956](https://github.com/zudolab/zudo-doc/issues/4956)).
- The Minimal template now keeps the footer copyright on; every other optional feature stays off. `--no-footer-copyright` and preset or API feature lists still win. The Setup Preset Generator's Minimal option matches ([#4956](https://github.com/zudolab/zudo-doc/issues/4956)).

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^18.0.0` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^18.0.0`.

## [17.1.1] - 2026-12-19

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^17.1.1` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^17.1.1`.

## [17.1.0] - 2026-12-18

### Other Changes

- New projects depend on `@takazudo/zudo-doc` `^17.1.0` and, when doc history is enabled, `@takazudo/zudo-doc-history-server` `^17.1.0`. The `categoryIcons` setting has no CLI choice; add it to `zfb.config.ts` after scaffolding.
- New projects pin the ZFB family to 9.2.0: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected. Static projects need no configuration change. 9.2.0 does not change the generated scaffold shape.
- New projects that select the MCP preset pin `@modelcontextprotocol/sdk` 1.32.3, matching the `@takazudo/zudo-doc` peer.
- New projects that select the MCP preset pin the Cloudflare CLI `cf` 1.2.0.

## [17.0.2] - 2026-12-16

### Other Changes

- New projects pin the ZFB family to 9.1.0: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected. Static projects need no configuration change. 9.1.0 does not change the generated scaffold shape.
- The initializer and generated projects require Node.js 26.15.0 or later. Generated `package.json` files declare `engines.node` as `>=26.15.0`. Generated installation docs state that floor.
- New projects that enable the design token panel pin `@takazudo/zdtp` 0.11.2. The panel package API is unchanged.

## [17.0.1] - 2026-12-14

### Other Changes

- New projects pin the ZFB family to 9.0.3: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected. Static projects need no configuration change. 9.0.2 and 9.0.3 do not change the generated scaffold shape.
- Projects with the design token panel pin `@takazudo/zdtp` 0.11.1. The panel package API is unchanged.
- New projects pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^17.0.1`.

## [17.0.0] - 2026-12-12

### Breaking Changes

- The MCP preset follows ZFB 9's Cloudflare preview. It generates `cloudflare.config.ts` instead of `wrangler.jsonc` and pins the Cloudflare CLI `cf` 1.1.0 instead of Wrangler. `pnpm preview` runs `zfb-adapter-cloudflare package --mode preview && zfb preview`, which serves the packaged `.cloudflare/output/v1/` with Workerd. The `preview:worker` script is removed. `deploy` runs the build, `zfb-adapter-cloudflare package --mode production` and `cf deploy --prebuilt --mode production`; authenticate with `cf auth login` instead of `wrangler login`. Generated `.gitignore` files list `.cloudflare/` instead of `.wrangler/`.

### Other Changes

- Projects with the design token panel pin `@takazudo/zdtp` 0.11.0.
- New projects pin the ZFB family to 9.0.1: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected. Static projects need no configuration change.

## [16.0.1] - 2026-12-09

### Other Changes

- New projects pin the ZFB family to 8.3.0: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected.
- New projects with the design token panel enabled pin ZDTP 0.10.5.
- The MCP preset pins Wrangler 4.172.1.
- Scaffold pins for `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` are `^16.0.1`.

## [16.0.0] - 2026-12-08

### Breaking Changes

- The initializer and generated projects require Node.js 26.13.1 or later. Generated `package.json` files declare `engines.node` as `>=26.13.1`.
- Generated pnpm settings live in `pnpm-workspace.yaml`. Install scripts are approved with `allowBuilds`. `trustPolicyExclude` lists `undici-types@6.21.0`. A generated project no longer includes `.npmrc`.
- Scaffold pins for `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` are `^16.0.0`.

### Other Changes

- New projects pin the ZFB family to 8.2.0: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected.
- New projects with the design token panel enabled pin ZDTP 0.10.4.
- The MCP preset pins Wrangler 4.171.1.

## [15.0.3] - 2026-12-02

### Bug Fixes

- Generated instructions pass zfb flags with the separator each package manager requires. npm uses `npm run dev:zfb -- <flags>`. pnpm, Yarn and Bun pass the flags directly. (#4864)

### Other Changes

- New projects pin the ZFB family to 8.1.4: `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` when the MCP preset is selected.
- New projects with the design token panel enabled pin ZDTP 0.10.3.

## [15.0.2] - 2026-12-01

### Other Changes

- New projects pin the ZFB family to 8.1.2. The MCP preset also pins Wrangler 4.170.0.
- New projects with the design token panel enabled pin ZDTP 0.10.2.

## [15.0.1] - 2026-11-30

### Other Changes

- A fresh scaffold pins `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm` and, for MCP projects, `@takazudo/zfb-adapter-cloudflare` to 8.1.0, and `@takazudo/zudo-doc` to `^15.0.1`.
- Design-token-panel projects pin `@takazudo/zdtp` 0.10.1.

## [15.0.0] - 2026-11-29

### Breaking Changes

- Generated doc-route stubs (`pages/docs/[[...slug]].tsx` and the i18n locale stub) read docs from zfb's per-request content view through `createChromeLoader`, and prepare each document in `getStaticProps`.
- A fresh scaffold pins `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm` and, for MCP projects, `@takazudo/zfb-adapter-cloudflare` at 8.0.0. This requires the ZFB 8.0.0 family. 7.x does not provide the content view.
- Design-token-panel projects pin `@takazudo/zdtp` 0.10.0. 0.10.0 requires zfb `^8.0.0`.
- MCP scaffolds pin Wrangler 4.169.1.
- Scaffold pins for `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` are `^15.0.0`.

## [14.0.0] - 2026-11-24

### Breaking Changes

- **Breaking:** the `--[no-]claude-resources` and `--[no-]codex-resources` flags (and the `claudeResources` / `codexResources` preset feature names) are replaced by `--[no-]claude-code-docs` and `--[no-]codex-docs` (`claudeCodeDocs` / `codexDocs`), with no aliases. These features now emit `docSources` preset entries (`claude-code` and `codex`) in the generated `zfb.config.ts` instead of the removed `claudeResources` and `codexResources` settings, so their pages live below `/docs/<mount>/`. See Document Sources.

### Other Changes

- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^14.0.0`.
- A fresh scaffold pins `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` at 7.2.0. MCP projects also pin `@takazudo/zfb-adapter-cloudflare` at 7.2.0. 7.2.0 keeps the Linux arm64 npm CLI and CSS carrier, and updates the `url` crate to 2.5.9 for RUSTSEC-2026-0592. Production bundles and the public config surface are unchanged, so a fresh scaffold needs no config migration.
- Design-token-panel projects pin `@takazudo/zdtp` 0.9.10. 0.9.10 keeps the zfb peer `^5.1.2 || ^6.0.0 || ^7.0.0`, which already admits zfb 7.2.0, and builds against zfb 7.2.0 and zudo-doc 13.0.1.
- MCP scaffolds pin Wrangler 4.167.0.

## [13.0.1] - 2026-11-19

### Other Changes

- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^13.0.1`, and `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` at 7.1.0. MCP projects also pin `@takazudo/zfb-adapter-cloudflare` at 7.1.0. 7.1.0 publishes the Linux arm64 npm CLI and CSS carrier again, so a Linux arm64 npm install of a new project receives `@takazudo/zfb-linux-arm64-gnu`. Linux x64, macOS and Windows npm installs are unchanged.
- Design-token-panel projects pin `@takazudo/zdtp` 0.9.9. 0.9.9 keeps the zfb peer `^5.1.2 || ^6.0.0 || ^7.0.0` and builds against zfb 7.1.0.
- MCP scaffolds pin Wrangler 4.165.0.

## [13.0.0] - 2026-11-16

### Breaking Changes

- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^13.0.0`, and `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` at 7.0.0. MCP projects also pin `@takazudo/zfb-adapter-cloudflare` at 7.0.0. ZFB 7 suspends the Linux arm64 npm CLI and CSS distribution, so a Linux arm64 npm install of a new project no longer receives a native carrier. Linux x64, macOS and Windows npm installs are unchanged.
- Design-token-panel projects pin `@takazudo/zdtp` 0.9.8, which accepts the ZFB 7 peer. MCP scaffolds pin Wrangler 4.163.0.

## [12.0.1] - 2026-11-14

### Other Changes

- `create-zudo-doc` 12.0.0 was tagged but never published to npm: its publish-time scaffold pin freshness check refused the Wrangler 4.161.0 pin after Wrangler 4.162.0 was released. 12.0.1 is the first published 12.x release of `create-zudo-doc`; read the 12.0.0 notes when upgrading from 11.0.0.
- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^12.0.1`.
- MCP scaffolds pin Wrangler 4.162.0 instead of 4.161.0.

## [12.0.0] - 2026-11-13

### Breaking Changes

- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^12.0.0`.

## [11.0.0] - 2026-11-13

### Breaking Changes

- The `tauri` and `tauriDev` features are removed, so the generator no longer scaffolds `src-tauri/`, `src-tauri-dev/`, the Tauri scripts, or `findInPage: true`. Versions already published still offer them. The "Retired Tauri Desktop Modes" guide lists the clean-up steps. (#4758)
- `--tauri` and `--tauri-dev`, including `=true` and any other enabling value, fail with a clear error before any files are written. JSON presets and programmatic `features` arrays that list `tauri` or `tauriDev` are rejected before writing. (#4758)
- `--no-tauri`, `--no-tauri-dev`, `--tauri=false` and `--tauri-dev=false` are still accepted as unadvertised no-ops, so older exported commands keep working. New output never emits them. (#4758)
- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^11.0.0`.

### Features

- New `--content-signals <list>` flag, written in the `robots.txt` syntax (`search=yes,ai-input=yes,ai-train=no`), and the matching `contentSignals` preset JSON field and programmatic API option (an object of booleans) set the generated project's `contentSignals`. Invalid names, values, duplicates, empty entries and preset shapes are rejected before any files are written. Without them nothing is emitted. (#4767)

### Other Changes

- Generated projects pin ZDTP 0.9.7, and MCP scaffolds pin Wrangler 4.161.0.

## [10.0.3] - 2026-11-11

- No package-specific changes.

## [10.0.2] - 2026-11-11

### Bug Fixes

- Prompt handlers reject a missing `@clack/prompts` 1.x value before treating it as a string. (501d41ab)

### Other Changes

- Generated projects pin `typescript` at `^7.0.2`. (13e71d71)
- `docHistory` scaffolds pin `diff` at `^8.0.4 || ^9.0.0`. (501d41ab)
- Generated projects pin ZDTP 0.9.4.

## [10.0.1] - 2026-11-11

### Bug Fixes

- CLI help, the theme-pack prompt, and pack hints now say that `"default"` is an alias of Graphite and that Classic's slug is `"classic"`. (f2e9ef42)

## [10.0.0] - 2026-11-10

### Breaking Changes

- The Classic theme pack's slug is now `classic`. Choosing Classic writes `themePack: "classic"`, and `--theme-pack classic` (or `"themePack": "classic"` in a preset) selects it. `--theme-pack default` is rejected as an unknown pack. (f3f3dd66)
- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^10.0.0`, and the ZFB family at `^6.0.1`. (9e586638)

### Other Changes

- Generated projects pin ZDTP 0.9.3. (e7bd75da)
- MCP scaffolds pin Wrangler 4.160.0. That pin is not applied to every Cloudflare project. `@cloudflare/workers-types` 5.20261110.1 is the workspace devDependency, not a generated-project pin. Adapter-mode `zfb preview` treats Wrangler 4.85.0 as a minimum; a newer version logs that it is above the tested baseline and proceeds.

## [9.1.5] - 2026-11-08

### Bug Fixes

- Generated projects with `docHistory` enabled now render the body-foot view-source link and the Created/Updated block, through the `@takazudo/zudo-doc` 9.1.5 pin that supplies the doc-history manifest by default. (8df74e68)

### Other Changes

- Generated projects now pin `@takazudo/zdtp` 0.9.1, which adds a non-visual `data-zdtp-version` marker on the mounted Design Token Panel shell. (5891ec5c)

## [9.1.4] - 2026-11-06

### Bug Fixes

- The generated `setup-doc-skill.sh` checks `AUTHORING.md` in the main worktree its doc skill points at, not the current worktree, so a run from a linked worktree no longer names a missing file or drops a valid pointer. (b473b687)
- Locale links and guidance in the generated doc skill are decided once per locale against the main worktree, so a linked worktree can no longer link or mention a locale directory main lacks, or skip one main has; a symlink left by an earlier run for a now-skipped locale is removed. (ce3ec772, a171c56a)
- The generated `setup-doc-skill.sh` validates the default docs directory and lists `SKILL.md` categories from the main worktree, and resolves that worktree from the porcelain `git worktree list` output, so checkout paths containing spaces and bare main repositories work. (53feb9e5)

## [9.1.3] - 2026-11-06

### Features

- Every generated project now ships an editorial policy: `AUTHORING.md` (readers, scope, categories pre-filled from the scaffold's choices, and a minimal page-placement procedure), plus an `AGENTS.md` pointer and a `README.md` entry point that both lead to it. The generated `CLAUDE.md` gains a "Documentation structure" section pointing at the same file. (0d162828, 947aa27f)
- The scaffolded `zudo-doc-writing` skill reads `AUTHORING.md` first and runs placement checks before adding pages; `setup-doc-skill.sh` Update mode gains a placement check that folds the create-vs-update decision into it. (0d162828, 947aa27f)

### Bug Fixes

- Generated projects pin the ZFB 5.2.2 family, bringing client-router fixes for form submission (native encoding, form ownership, shadowed form properties, submit activation) and SVG/xlink URL resolution against the document base. Framework and history-server pins advance together to `^9.1.3`. (3e7f4620)
- With the MCP feature enabled, the Cloudflare deployment section is appended to the generated `README.md` instead of replacing it. (0d162828, 947aa27f)

### Other Changes

- Generated Cloudflare projects pin Wrangler 4.158.0, satisfying the release-time scaffold freshness check. (3e7f4620)

## [9.1.2] - 2026-11-03

### Bug Fixes

- Generated projects pin the ZFB 5.2.0 family, bringing native link-target and form-action handling plus cancellation of obsolete navigation during same-document history traversal. Framework and history-server pins advance together to `^9.1.2`. (aaef3135)

### Other Changes

- Generated Cloudflare projects pin Wrangler 4.157.0, satisfying the release-time scaffold freshness check.

## [9.1.1] - 2026-10-30

### Other Changes

- MCP-enabled projects pin Wrangler 4.156.0. (3a45511f)

## [9.1.0] - 2026-10-28

### Other Changes

- With the design token panel enabled, generated projects now pin `@takazudo/zdtp` 0.9.0. The panel no longer depends on Preact, so generated projects install no Preact; undo on a generic token tab now also clears the edited value from `:root`. (09442500)
- The `zudo-doc-writing` skill (`claudeSkillsWriting` feature) now asks for the intended sidebar tree and each destination's behavior before any navigation configuration. It separates a header dropdown, a shared sidebar hierarchy, a curated editorial tree and an umbrella tree, links the editorial navigation guides, and warns that a dropdown or a list of section pages never creates a sidebar parent. (1b906785, 1dc8b3a6)
- MCP-enabled projects pin Wrangler 4.154.0. (36137132)
- The `fs-extra` dependency range is refreshed to `^11.4.1`. (07381de5)

## [9.0.0] - 2026-10-27

### Features

- The theme-pack prompt offers Graphite first and Classic second, and writes `themePack: "default"` when Classic is chosen for a light/dark project. New projects get the Graphite look by default. (d8c2e5ae)

### Other Changes

- Generated projects now pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` 9.0.0 and the zfb 5.1.5 family: `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm`, plus `zfb-adapter-cloudflare` when the Cloudflare adapter is selected. (c63f8df0)
- MCP-enabled projects pin Wrangler 4.153.0. (185bdafe)

## [8.1.3] - 2026-10-26

### Other Changes

- Generated projects now pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` 8.1.3, which includes the polished theme-pack heading hierarchy.

## [8.1.2] - 2026-10-26

### Other Changes

- Generated projects now pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` 8.1.2 and the zfb 5.1.4 family: `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm`, plus `zfb-adapter-cloudflare` when the Cloudflare adapter is selected. (833fbc78)

## [8.1.1] - 2026-10-26

### Other Changes

- Generated projects now pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` 8.1.1 and the zfb 5.1.3 family: `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm`, plus `zfb-adapter-cloudflare` when the Cloudflare adapter is selected. (62648582)
- With the design token panel enabled, generated projects now pin `@takazudo/zdtp` 0.8.7. It keeps the panel closed after Close/Escape during its open-recovery window, and preserves early panel clicks across page swaps. (62648582)

## [8.1.0] - 2026-10-25

### Other Changes

- Generated projects now pin the zfb 5.1.2 family (`@takazudo/zfb`, `zfb-runtime`, `zfb-md-wasm`, and `zfb-adapter-cloudflare` when the Cloudflare adapter is selected).

## [8.0.0] - 2026-10-24

### Breaking Changes

- Generated projects now use the ZFB 5.0.1 family and zudo-doc 8.x. Upgrade existing projects' ZFB packages together; Node.js 24 remains the minimum.

### Other Changes

- The initializer and generated projects accept Node.js 24 or later without an upper version cap. Node 24 LTS remains the CI-verified line. (d5336a24b)
- Generated Cloudflare MCP projects use MCP SDK 1.32.2.

## [7.1.0] - 2026-10-23

### Other Changes

- New projects pin the published zfb 4.7.0 family, including the optional Cloudflare adapter when MCP is enabled. (f118e4e0, 2b222e31, 957c252d, 81fcc982)
- MCP-enabled projects pin Wrangler 4.152.0. (abe8d9d9, 348a71ac)

## [7.0.0] - 2026-10-15

### Breaking Changes

- Generated projects and the initializer now require Node.js 24 LTS (`>=24 <25`); Node 22 is no longer supported. Generated `package.json` files declare `engines.node: ">=24 <25"`. (98c94df73, 2001f82d0)

### Other Changes

- New projects pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^7.0.0`.
- New projects pin the published zfb 4.5.2 family, including the optional Cloudflare adapter when MCP is enabled, and Wrangler 4.151.0 for MCP projects. (e5b7de457, d5e0d7078)

## [6.2.0] - 2026-10-14

### Bug Fixes

- The generated `tsconfig.json` no longer sets `baseUrl` and declares its alias as `"@/*": ["./src/*"]`, so a new project typechecks under both TypeScript 5.9 and TypeScript 7 (which rejects `baseUrl` with TS5102). (4d5e801ed)

### Other Changes

- New projects pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^6.2.0`, and the zfb family (`@takazudo/zfb`, `zfb-runtime`, `zfb-md-wasm`, and `zfb-adapter-cloudflare` when the MCP feature is enabled) at 4.5.0. (48a224468, 4f9d0c26f)
- The `--mcp-deploy cloudflare` preset pins `wrangler` 4.150.0.

## [6.1.1] - 2026-10-12

### Other Changes

- New projects pin the zfb family (`@takazudo/zfb`, `zfb-runtime`, `zfb-md-wasm`, and `zfb-adapter-cloudflare` when the MCP feature is enabled) at 4.3.3, picking up the RUSTSEC-2026-0333 frontmatter parser fix, and pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^6.1.1`. (bbc70837e)
- `create-zudo-doc` 6.1.0 was not published to npm (its publish was stopped because zfb 4.3.3 was released meanwhile), so this is the first `create-zudo-doc` release whose projects include the 6.1.0 sidebar changes: the `initialPathMode` option and explicit-only disclosure persistence. No scaffold configuration change is required.

## [6.1.0] - 2026-10-12

### Other Changes

- New projects pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^6.1.0`, picking up the sidebar `initialPathMode` option and explicit-only disclosure persistence. No scaffold configuration change is required.

## [6.0.2] - 2026-10-12

### Other Changes

- New projects pin the zfb family (`@takazudo/zfb`, `zfb-runtime`, `zfb-md-wasm`, and `zfb-adapter-cloudflare` when the MCP feature is enabled) at 4.3.2, picking up the zudo-wind `ignoreAttributes` fix for MDX, and pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^6.0.2`. No scaffold configuration change is required. (a0997719)

## [6.0.1] - 2026-10-12

### Other Changes

- New projects pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^6.0.1`, picking up the header logo font tokens and the `mdxExtras` typing and sidebar payload fixes. No scaffold configuration change is required.

## [6.0.0] - 2026-10-11

### Breaking Changes

- Generated projects target `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` `^6.0.0` on the zfb 4.3.1 family. The emitted project uses zudo-react and zudo-wind: `tsconfig.json` extends the package base, the CSS entry holds plain `:root` tokens, and Tailwind and Preact are not installed. Existing 5.x projects should follow the [migration guide](https://zudo-doc.takazudomodular.com/docs/guides/migrating-to-zudo-doc-6/) instead of re-running the initializer. (b9dd43b0d)
- With the design token panel enabled, the project pins `@takazudo/zdtp` 0.8.6, which owns its Preact dependency. The generator no longer adds `preact`. (fe4e83d9d)

### Features

- Adds the `--agent-export` and `--mcp` choices, plus a `--mcp-deploy cloudflare` preset that emits a Cloudflare Workers MCP deployment pinned to `@modelcontextprotocol/sdk` 1.32.1 and `wrangler` 4.149.0. `llmsTxt` stays selected by default; agent export and MCP remain opt-in. (c8a4b0ca7, 5f481822a, 3fabb05fc)

## [5.28.2] - 2026-09-28

### Bug Fixes

- New projects pin the zfb family at 2.22.1, including fixes for development live reload stalls, lazy startup rendering, and content invalidation at startup. Development reverse proxies must forward WebSocket upgrades for live reload. (8f85de3d5)

## [5.28.1] - 2026-09-27

### Other Changes

- New projects pin the zfb family at 2.22.0, including the md-wasm workerd entries and fixes for workspace staging and development watching. No scaffold configuration change is required. (8083a1329)

## [5.28.0] - 2026-09-27

### Other Changes

- Generated projects pin zfb, zfb-runtime, and zfb-md-wasm to `2.21.1`, including SSR, collection filtering, startup, and workspace reload fixes. Projects with the design token panel enabled now pin zdtp to `0.8.5`, recovering orphaned or empty SPA panel roots and preserving open intent during initial mounting. No configuration migration is required. (6686f2da6, e82e57551, fafdcf7fc)

## [5.27.0] - 2026-09-24

### Bug Fixes

- Generated projects now check links to headings with escaped punctuation or code spans correctly (59d47f68a).
- New projects use the zfb 2.20.2 toolchain, which fixes injected-route dependency staging in workspace packages (e22acafdf).

### Other Changes

- Generated projects now pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` to `^5.27.0`.

## [5.26.5] - 2026-09-23

### Bug Fixes

- New projects ignore the `.zudo-doc/` route-source staging directory generated by package-owned routes (848264b9c). Existing projects scaffolded on 5.26.4 or earlier need to add this entry by hand after bumping — see the `@takazudo/zudo-doc` changelog for that release.
- Generated projects now pin `@takazudo/zudo-doc` and its history server to `^5.26.5`.

## [5.26.4] - 2026-09-22

### Other Changes

- Generated projects now pin `@takazudo/zudo-doc` to `^5.26.4`, so a fresh scaffold picks up this release's two mobile-drawer dismissal fixes: the drawer closes on Escape with focus restored to the toggle, and the toggle's X is clickable while the drawer is open instead of being covered by the backdrop.
- Generated projects that enable the design token panel now pin `@takazudo/zdtp` to `0.8.2`. That release is dependency housekeeping only — its published tarball differs from `0.8.1` in `package.json` and `CHANGELOG.md` alone, with no shipped code change — so existing projects need no config migration.

## [5.26.3] - 2026-09-21

### Other Changes

- Generated projects now pin `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` to `2.20.1`. The 2.20.1 release is lockstep metadata only — no upstream package reports a package-specific change, and the published-tarball delta is limited to each package's own version field plus its platform-binary pins. Existing projects need no config migration. (07d700356)
- Generated projects that enable the design token panel now pin `@takazudo/zdtp` to `0.8.1`. The 0.8.1 release makes token-manifest `modes` rows independently editable per side (committing the pair as `light-dark()`), keeps `readonly` rows display-only in the Palette Check view, and prefers a stored override equal to `item.default` over the manifest pair. The `@takazudo/zudo-doc` peer range already admitted it, so existing projects need no config migration.

## [5.26.2] - 2026-09-20

- No package-specific changes.

## [5.26.1] - 2026-09-20

### Other Changes

- Generated projects now pin `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` to `2.20.0`. zfb 2.20 narrows `allocate_build_tempdir` error context while preserving bundler error text byte-for-byte; the runtime has no package-specific change, and md-wasm moves its over-ceiling build opt-in from an environment variable to `--allow-over-ceiling` without changing artifact sizes. Existing projects need no config migration. (684014b4d)

## [5.26.0] - 2026-09-20

### Other Changes

- Generated projects now pin `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` to `2.19.0`. zfb 2.19 adds the opt-in `ZFB_KEEP_BUILD_SHADOW=1` build-diagnostics mode and adopts a YAML parser patch verified equivalent across all 18 upstream baseline cases. The runtime has no package-specific behavior change; md-wasm rebuilds its artifacts without changing exports or public APIs. Existing projects need no config migration. (4c2048528)

## [5.25.0] - 2026-09-16

### Bug Fixes

- The generated `scripts/check-links.js`'s MDX id scan no longer lets an escaped `\<` in prose start a fake tag that swallows a later element's static `id` across a blank line, wrongly reporting a valid anchor as broken. Projects that copied `scripts/check-links.js` from the template can re-copy it to pick up the fix. (0ea5eeae6)

### Other Changes

- New scaffolds no longer add a `.zudo-doc/` entry to the generated `.gitignore`. The staging step it was for was removed from `@takazudo/zudo-doc`'s route injection — see that package's changelog. (54a3f12a9)
- Generated projects now pin `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` to `2.18.0` (e4d4b64b3). That release reworks package-injected routes and plugin virtual modules and changes no API, export, or config default, so existing projects need no migration.

## [5.24.2] - 2026-09-15

### Bug Fixes

- Generated projects list `diff` only when doc history is enabled (directly, or through `bodyFootUtil`), and no longer list `katex` by default. Projects that turn on `math: true` install `katex` themselves (`pnpm add katex`). (c778ca989)

## [5.24.1] - 2026-09-15

### Other Changes

- Generated projects now pin `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` to `2.17.0`. That release updates the YAML frontmatter parser and changes no API, so existing projects need no migration (a30a832b3)

## [5.24.0] - 2026-09-13

- No package-specific changes.

## [5.23.0] - 2026-09-13

### Features

- Newly generated projects now include a `check:images` script so broken local image references are caught consistently in local and CI quality gates. (5236acde9)

## [5.22.1] - 2026-09-13

### Other Changes

- Updated generated Design Token Panel projects to use `@takazudo/zdtp` 0.8.0. (81c6571e)

## [5.22.0] - 2026-09-11

### Features

- Generated projects pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^5.22.0`. Hosts can edit `docMetainfoFields` and `docHistoryUi` in `zfb.config.ts` to select metadata fields and retain dates without the history viewer. The generated config retains package defaults; no new CLI flags were added. (`06044fa30`)

## [5.21.0] - 2026-09-09

### Features

- Generated projects pin `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^5.21.0`, so a fresh scaffold can add a home-page `introMarkdown` / `sitemapHeading` to its `zfb.config.ts` by hand. There is no new CLI flag — the emitted config keeps the package defaults and stays diff-from-defaults. (`77ed96b3f`)

## [5.20.0] - 2026-09-09

### Bug Fixes

- Made the generated documentation-skill setup script work on stock macOS Bash 3.2 and corrected its locale/config handling, including checking that the documentation symlink exists before emitting locale guidance. (`85b603e33`, `f6b699fe0`)
- Fixed the generated link checker to recognize IDs and links when quoted attributes contain `>`, and reduced repeated scanning by parsing each page once. (`0e52271b9`, `7c0144e51`)

### Other Changes

- Updated the Design Token Panel feature's emitted `@takazudo/zdtp` pin to `0.7.0`. Fresh scaffolds use the compatible panel integration without a migration. (`e0fc27fbd`, `9554dbbea`)

## [5.19.1] - 2026-09-08

### Other Changes

- A generated project's `package.json` now pins `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` at `2.16.0`, and `@takazudo/zdtp` at `0.5.2` when the Design Token Panel feature is enabled (`47c149385`). Both upstream releases are drop-in for a fresh scaffold — zfb 2.16.0 fixes an `ETXTBSY` crash when first executing a just-written esbuild binary, zdtp 0.5.2 is additive — so no public API, export, config default, or engine requirement moves and a fresh scaffold needs no migration.

## [5.19.0] - 2026-09-07

### Features

- The first positional argument is now a **destination path**, not just a project name. `create-zudo-doc sub/ref-doc` creates `sub/ref-doc` and derives the project name from the final segment (`ref-doc`); previously it failed with a project-name validation error because the one argument meant both the directory to create and the name written into the generated `package.json`. Relative (`../ref-doc`) and absolute destinations are accepted; `.`, `..`, and a filesystem root are rejected because they name no final segment. `--name` still takes a bare package name and now acts as an explicit override of the derived name while the positional continues to supply the directory. The resolved destination is followed consistently by dependency install, `git init`, and the printed `cd <dest>` hint. The programmatic `CreateOptions` API is unchanged — there `projectName` still doubles as the directory. (5a928d51e)

### Bug Fixes

- The printed `cd` target is quoted when the destination contains whitespace, which a path destination may now legally do, and an empty destination no longer resolves the target directory to the current working directory. (134248eba)

### Other Changes

- The EN and JA `create-zudo-doc` reference pages and the package README document the destination argument: an accepted-forms table, both verbatim error messages, the `--name` override, a scaffolding-into-a-subdirectory example, and a note that the programmatic API has no `destination`. (dc83c4615)

## [5.18.2] - 2026-09-06

### Bug Fixes

- `@takazudo/zdtp` is added to a generated project only when the Design Token Panel is enabled. It had been an unconditional direct dependency of every scaffold — which is how generated projects avoided the `@takazudo/zudo-doc` bundling bug fixed in this same release — so every project without the panel installed and carried a package it never used. With that bug fixed upstream, the dependency is now gated on `designTokenPanel`. (a93ff2293)
- Six feature flags now default on, matching the FEATURES catalog: `--sidebar-resizer`, `--sidebar-toggle`, `--toc-toggle`, `--doc-history`, `--llms-txt`, and `--asset-viewer`. A scaffold created without explicit flags now includes these features; pass the matching `--no-` flag to opt out. (6d0d3bfb9)

### Other Changes

- The CLI reference table was contradicted by the change above and has been corrected: the default column now matches the catalog, and the previously-missing `--[no-]asset-viewer` row was added in catalog position. The package README's feature list was corrected the same way. (c908f7f9a, f006d4ada)

## [5.18.1] - 2026-09-06

### Other Changes

- Generated projects now pin `@takazudo/zdtp` at `0.5.1` (was `0.5.0`). A newly scaffolded project picks up zdtp's panel-width, header-overflow, and doc-adoption fixes, plus the persisted `spawn-ordinal` storage key that keeps multiple panels in stable cascade positions across client-side navigation. (4a72db50d)
- Generated projects inherit the page-loading spinner contrast fix through `@takazudo/zudo-doc@^5.18.1` — see that package's 5.18.1 notes for the new `--color-page-loading-spinner` token and the reduced-motion change. (4fa1651b2)

## [5.18.0] - 2026-09-06

### Other Changes

- A generated project now pins `@takazudo/zdtp` at `0.5.0` (was `0.4.14`), matching the peer requirement of the `@takazudo/zudo-doc` released alongside it (`a55182f9c`).

## [5.17.2] - 2026-09-05

### Bug Fixes

- Prevent generated documentation-skill setup scripts from overwriting real files or directories when creating symlinks (`559e7a1`)
- Detect locale settings inside spread `zudoDoc(...)` configurations when generating documentation skills (`c1658c9`)

## [5.17.1] - 2026-09-04

### Other Changes

- Newly generated projects now use the zfb 2.15.1 package family (`e54438e96`). This is a documentation-only upstream release with no behavior change — the shipped wasm artifacts are byte-size identical to 2.15.0 and a fresh scaffold needs no migration.

## [5.17.0] - 2026-09-04

### Features

- `check-links` now reports protocol-relative hrefs (`//host/path`) as informational notices rather than passing over them silently (`67afa352f`).

### Bug Fixes

- `check-links` no longer treats protocol-relative URLs (`//host/path`) as broken local links (`319169bf3`).

### Other Changes

- Newly generated projects now use the zfb 2.15.0 package family (`d9f5b2f64`). `ts` and `typescript` code fences resolve to the TypeScript grammar and `tsx` to TypeScriptReact, where both previously fell back to JavaScript highlighting.

## [5.16.2] - 2026-09-03

- No package-specific changes.

## [5.16.1] - 2026-09-02

### Other Changes

- Newly generated projects now use the zfb 2.14.3 package family. (`7e79f961a`)

## [5.16.0] - 2026-09-02

- No package-specific changes.

## [5.15.0] - 2026-09-01

### Features

- Added one ordered locale-plan contract across the API, CLI, presets, prompts, scaffold output, and generated guidance, allowing new projects to select and emit any supported set of locales. (`10e34ca0`, `5a990248`, `c9543772`)

### Bug Fixes

- Newly generated multi-locale projects now localize generated Claude/Codex resource routes by default instead of keeping them limited to the default locale. (`26ecad11`)

### Other Changes

- Updated newly generated projects to use the zfb 2.14.2 package family. (`1c1f8f26`)

## [5.14.0] - 2026-08-31

### Features

- Added the `--asset-viewer` feature flag. Generated projects now emit `assetViewer: true` in `zfb.config.ts`, enabling the package-owned viewer for files under `public/assets/` without adding a host route stub or extra template files. (`45dc50cdb`)
- Generated doc-history projects now use the package-owned `run-parallel` command for their concurrent development servers, removing `npm-run-all2` and reporting unsupported trailing arguments instead of silently ignoring them. (`9402ff157`, `3ebfa6e9c`)

### Bug Fixes

- Updated the generated link checker to recognize valid unquoted HTML attributes, decode character references, resolve percent-encoded routes, and avoid serialized-markup false positives. (`db9a07018`)

### Other Changes

- Updated newly generated projects to use the zfb 2.14.0 package family and `@takazudo/zdtp` 0.4.14. (`dbe8553c7`, `038870c94`)

## [5.13.1] - 2026-08-28

### Bug Fixes

- Stopped scaffolding the unused `minisearch` and `pagefind` dependencies into search-enabled projects. Search is served by zudo-doc's own generated search-widget script, so neither package was ever loaded. (`7915fe55`)
- Renamed the search feature from "Pagefind search" to "Full-text search" in the CLI prompt, the generated CLAUDE.md, and the README flag table, which no longer describe an integration the generated project does not use. The `search` feature key and its `--[no-]search` flag are unchanged. (`7915fe55`)

### Other Changes

- Updated newly generated projects to use the zfb 2.13.1 package family. (`c36fd4d0`)

## [5.13.0] - 2026-08-27

### Other Changes

- Updated newly generated projects to the zfb 2.12.0 package family, including its standalone CSS compiler and abort-safe client-router swap behavior. (`9cf3fd4b`)

## [5.12.1] - 2026-08-24

### Other Changes

- Updated newly generated projects to use the zfb 2.10.1 package family. (`e995a459`)

## [5.12.0] - 2026-08-23

- No package-specific changes.

## [5.11.0] - 2026-08-23

### Other Changes

- Updated newly generated projects to use the zfb 2.10.0 package family and the 5.11.0 zudo-doc package family. (`acaa01cf`)
