# @takazudo/zudo-doc

Shared layout and content-rendering package, consumed by this repo's showcase (`workspace:*`) and by every `create-zudo-doc` project (npm). Components are zudo-react `.tsx` compiled by tsup with `bundle: false` — 1:1 source → `dist/`, so `"use client"` directives and island identity survive. The `package.json` `exports` map is the API surface; consumers import only declared subpaths, never physical `dist/` paths. The public contract (subpaths, `Settings`, Wind tokens, slot anchors, ejectable components) is in `API.md`.

**Note trays:** the sidebar, `NoteTrayIndex`, pager and home page must consume `src/note-tray-model/` (ordering, rank, grouping, dates) rather than re-derive tray behavior.

## Build: tsup (JS) + tsc (declarations)

`build` runs the three script generators (`gen-search-widget-script.mjs`, `gen-nav-overflow-script.mjs`, `gen-switcher-scripts.mjs`), then tsup (JS only, `dts: false`), then `tsc -p tsconfig.build.json --emitDeclarationOnly`. Generators must run first — tsup/tsc import their outputs.

- **Why two passes:** tsup's `dts: true` bundler is combinatorial in memory across entries; with `bundle: false` and hundreds of entries it OOMs even at an 8 GB heap. `tsc` emits per file, linearly, under the default heap. Do not re-enable tsup dts or add a raised `NODE_OPTIONS` heap.
- `src/search-widget-script/generated-script.ts` and `src/header/nav-overflow-generated-script.ts` are **committed** (unlike other generated files — see the generators' headers). `pnpm check:search-widget-drift` / `check:nav-overflow-drift` prove they match a fresh regeneration; tests and typecheck exercise the committed bytes.
- `dev` mirrors the split as two watchers (`dev:js` = `tsup --watch`, `dev:dts` = `tsc --watch`) joined by `run-parallel`. They write disjoint extensions. tsup uses `clean: !options.watch`: a watch session must not wipe the `.d.ts` it cannot regenerate, so a deleted/renamed source leaves stale output — run `pnpm build:workspace` after one. `predev` runs `ensure-workspace-build` because `dev:dts` needs the history server's declarations.

### A watcher exit tears down the whole dev session (accepted, #3129)

`run-parallel` aborts every sibling when one task exits non-zero, and root `pnpm dev` nests this package's `run-parallel` inside another. So a fatal `dev:dts` exit takes down `dev:js`, then `dev:zudo-doc`, then `zfb dev` and the history server. The signature is:

```
ERROR: "dev:dts" exited with 1.
ERROR: "dev:zudo-doc" exited with 1.
```

**This is accepted behavior, not a bug.** Mid-session both watchers survive ordinary errors (tsc reports and keeps watching; tsup logs a failed rebuild), so only fatal exits cascade: missing `tsconfig.build.json`, OOM, inotify exhaustion — or a syntax error present at launch, since tsup exits when its *first* build fails. Re-running `pnpm dev` usually suffices.

- inotify on WSL2: **`EMFILE`** means `fs.inotify.max_user_instances` (the one that bites — orphaned watchers accumulate); **`ENOSPC`** means `max_user_watches`. Match the errno before tuning; re-running fixes neither (see `/codex-sweep`, `/dev-clean-wsl`).
- **Do NOT add a `--continue-on-error` equivalent.** A surviving watcher next to a dead `dev:dts` leaves `dist/*.d.ts` frozen while the JS updates, which typechecks cleanly against stale types. A loud crash you re-run beats a quiet lie. If supervision is ever needed, restart with capped backoff indefinitely — see the `bin/run-parallel.mjs` header.

## `exports` and tsup entries

- New `.ts`/`.tsx` under `src/**` is compiled by the tsup `entry` globs; just add one `{ "types", "default" }` entry per line to `package.json#exports`, appended at the end of the map. Order is cosmetic.
- `exports` cannot carry comments (Node and esbuild reject a `"//"` key beside subpath keys), so the convention lives here and in `tsup.config.ts`.
- Sources the globs miss go at the `ENTRY APPEND POINT` in `tsup.config.ts#entry`, or are copied by the `onSuccess` chain.

## Package routes

The routes plugin (`src/plugins/routes.ts`) resolves each `@takazudo/zudo-doc/routes/*` subpath through `exports` and injects the compiled `dist/routes/*.js` directly. Keep `bundle: false`: route modules must share the package's one `dist/` graph so island identity and `"use client"` boundaries match what host `pages/` re-exports reach. `routes-src/` and the `./routes-src/*` export are removed (owner decision #4837); consumers use only declared `routes/*` subpaths. The seam spec for `settings.packageOwnedRoutes` is `packages/zudo-doc/docs/adr/route-injection-seam.md`: the route-context virtual module carries only serializable data, everything callable is an importable subpath, and routes read docs from the per-request `ctx.content` view (types only from `@takazudo/zfb/content`, never a module-level collection reader).

## Factory context and foundation primitives

`FactoryContext` (`./factory-context`) is exactly `{ settings, i18n, components, navSource }` — deliberately no generic `utils` bag, which would re-couple factories to the host's utilities. Factories and foundation primitives import no node builtins and no host `@/` alias (enforced by `check:no-host-alias-in-package` and the eval-graph guards).

`components` is an explicit allowlist of components the package cannot own. Adding a slot requires a real cross-package coupling reason and a row here:

| Slot | Why it can't live in the package |
|---|---|
| `CategoryNav`, `CategoryTreeNav`, `SiteTreeNav` | locale-aware; read the project's content collection |
| `HtmlPreview` | bound to the host's preview config |
| `Details` | `<details>` content override |
| `Island` | zfb `<Island>` pass-through — the host owns the import so the scanner walks it |
| `PresetGenerator` | showcase-only SSR shell; downstream projects stub it |

## `./preset` — `zudoDocPreset()`

- `buildDocsSchema` and `directiveVocabulary` are **passed in, not imported**, so the preset never re-imports project singletons and its import graph stays node-builtin-free.
- Plugins are **bare-specifier descriptors** (`{ name: "@takazudo/zudo-doc/plugins/<x>", options }`), never imported functions — importing them would drag `node:fs`/`node:path` into config evaluation.
- The node-free guard (`src/__tests__/preset.test.ts`) bundles `src/preset.ts` with esbuild `--platform=neutral` and fails on any reachable `node:*`. Non-negotiable; keep it green when adding imports.
- `zod` is a **required peer**: `dist/preset.js` imports it bare, and sharing the host's instance avoids a dual-zod `toJSONSchema` hazard.
- **`katex`, `diff` and `@takazudo/zdtp` stay off the default bundle graph** (#4877, #4882). Always-bundled modules import package-owned gates (`katex-loader-gate`, `diff-loader-gate`, `zdtp-loader-gate`) that do not name the peer. When the feature is on, `zudoDoc()` lists `plugins/{katex,diff,zdtp}-loader`, which `addVirtualModule`s the gate to re-export the real loader. A config with `plugins: []` keeps the gates and fails loudly on use (naming the loader plugin), even with the peer installed. Never alias the bare peer specifiers (that hijacks host imports), and never rely on a conditional dynamic import of the peer inside a gate — Rolldown still resolves the literal. The real katex/diff loaders hold rejection-handled dynamic imports; never add a static `export … from "katex"` there.

## Shipped CSS artifacts and Wind manifest

`theme.css`, `content.css`, `page-loading.css` and `features.css` are copied from `src/` to `dist/`; `gen-wind-manifest.mjs` produces `dist/wind.json`; one-shot builds also generate `compiled.css` (watch builds skip it). Consumer entry order:

```css
@layer zw-reset, zd-flow;
@import "@takazudo/zudo-doc/theme.css";
@import "@takazudo/zudo-doc/content.css";
@import "@takazudo/zudo-doc/page-loading.css";
@import "@takazudo/zudo-doc/features.css";
```

Add `@takazudo/zdtp/styles.css` only for a panel-enabled consumer. `content.css` owns the single `.zd-content` contract; keep `page-loading.css`'s theme-independent spinner fallback.

- `zudoDoc()` supplies the Wind fragment (manifest, var-backed tokens, `reset: "owned-v1"`, `dark: false`, breakpoints); consumers do not register the manifest. **No implicit numeric spacing scale is enabled** — do not add a bare `--spacing`. `wind` is a top-level engine option, not a `Settings` field. Override variables in `:root` after the imports or via `zudoDoc({ wind: { tokens } })`.
- No Tailwind imports or directives; keep bare `--color-*` and `--color-zd-*` names; never reintroduce the `--color-*: initial` reset. Unsupported utility forms need authored `zd-` CSS. Generated utilities are unlayered and follow authored CSS — check real specificity and computed values.
- `compiled.css` (entry `src/compiled.entry.css`) is built by native `zfb css` against the strict package manifest, never by scanning host content. Never hand-edit `dist/`; CSS-only edits do not trigger the tsup watcher, so rebuild.
- `check:prepack-contract`, `pnpm check:package-wind-manifest` and the native `zfb wind audit --fail-on error` cover different things; none proves emitted-CSS completeness on its own. Keep authored/emitted-rule tests and computed-style evidence.

## Theme-pack nav `:hover` guard (pack-author contract, epic #4032)

**Rule:** a pack (`src/theme-packs/*/pack.css`) whose nav `:hover` rule sets `color` or `background` must exclude `[aria-current="page"]` **on the anchor**, in both header DOM shapes and on the sidebar. Reference: the `a[data-nav-item]:not([aria-current="page"]):hover` / `[data-nav-item-dropdown] > a:not([aria-current="page"]):hover` pair in `phosphor/pack.css`.

- **Why:** the active item carries the inverted fill `NAV_TOP_ACTIVE` (`src/header/nav-class-tokens.ts`). An unlayered pack selector like `html[data-theme-pack="x"] [data-nav-item]:hover` outranks the Wind `text-bg` rule and repaints the active pill — measured down to 1.00:1 contrast.
- Guarding the `[data-nav-item-dropdown]` wrapper is ineffective: colors and `aria-current` live on the child `<a>` (`header.tsx`).
- **`:not([data-nav-active])` is not the same guard.** Header items never emit `data-nav-active`, and the sidebar's category and root rows (`sidebar-tree-island/index.tsx`) get `aria-current="page"` without it. Four packs shipped this mistake.
- **Exception, audit-gated:** a rule setting `color` and `background` together replaces the pill wholesale and may stay unguarded only while `pnpm theme-a11y:audit` proves it green.
- **Descendant color:** card links can color descendants via `group-hover:text-*` utilities that beat the anchor's inherited color, so a pack must also target them (see the `… a:hover *` companion rules in `brutalist/pack.css`). That is why the audit reads computed styles from rendered pages. The intended ink is the Link Color Rule in `src/CLAUDE.md` (rule 3).

Verification tooling: the `color-scheme-a11y` skill and `TESTING.md`'s "Theme A11y Audit".

## Shipped ambient type shims + tsconfig base

Three files ship from the package root (not `dist/`). Consumer-level regression proof lives in `route-injection-build.slow.test.ts` (target-manifest confirm case).

1. **`tsconfig.base.json`** — projects `extends` it. It ships the two shims via top-level **`files`, never `include`**: `files`/`include`/`exclude` are override-only across `extends`, so a base `include` either becomes the whole program of an extends-only project (its own files go unchecked) or is discarded by a project's own `include`. Consequently **a consumer must not declare its own top-level `files`** (it would drop both shims → confusing TS2307s). The base carries no `paths` and no `baseUrl` (TypeScript 7 rejects it, TS5102). `scripts/check-shim-artifacts.mjs` asserts the shape.
2. **`zfb-config-shim.d.ts`** — ambient `declare module "zfb/config"` that re-exports `@takazudo/zfb/config`, so there is no hand-sync duty. Never add a top-level `import`/`export` outside the `declare module` block — that makes the file a module and the block stops being ambient.
3. **`virtual-modules.d.ts`** — **generated** (gitignored) from `src/routes/_virtual.d.ts` by `scripts/copy-virtual-modules.mjs`, which rewrites the type import to the bare `@takazudo/zudo-doc/factory-context` subpath. Edit the source and rebuild; `scripts/check-virtual-modules.mjs` guards it.

### Owned JSX and project-local aliases

Host aliases go in the project tsconfig with explicitly relative targets (`"paths": { "@/*": ["./src/*"] }`); each entry resolves against its declaring file. The base owns `jsxImportSource: "@takazudo/zfb/zudo-react"`; use `Child`, `Component<P>` and `JSX.IntrinsicElements` from the owned runtime, never React/Preact types.

## Chrome bindings and island boundaries

- `chromeBindingsModule` / `defineChromeBindings` is the public customization boundary: partial objects allowed (omitted keys keep package defaults), exact call-side props for `Header`, `Footer`, `Sidebar`, `Toc`, `Breadcrumb`, `DocPager`, and named `headerRightComponents` kept separate from serializable `settings.headerRightItems`. The generator's doc-history patch must spread the object before replacing only `DocHistory`. Do not resurrect removed public aliases.
- Components declared only inside the virtual module are SSR-presentational unless a static island registration path exists.
- `DocHistory`, `DesignTokenPanelBootstrap` and `BodyEndIslandsDeps.ThemePackSwitcher` overrides are **fixed-target server boundaries**: they statically import one named client target, own the Island mount and return a Fragment. Never hand package code a dynamic raw client target to wrap. Panel configuration belongs in `designTokenPanelConfigModule`.
- **Island props transport** accepts finite JSON scalars, dense arrays and plain records; explicitly omit absent members and use the same normalized props for SSR and client. Reject functions, signals, descriptions, dates/classes, cycles, getters, symbols and `undefined` array elements — never hide invalid props behind a JSON round trip.
- Persisted island props refresh at `zfb:before-swap` into the incoming document only; unchanged identity/props keep native state. `data-zd-props-preserve` (on an island or an ancestor inside the persisted root) opts out of the refresh. Do not reintroduce blanket remount flags.
- Browser-safe defaults live in `settings-defaults.ts` (re-exported by `./config`); the config/preset graph is not a browser import recipe. `./settings` and the root barrel are type-only. Use `./route-context-payload` and `./site-schema` in browser code. Client entries must not import host virtual modules.

## Document sources (`docSources`) and localized asset routes

`docSources` bakes files outside `docsDir` into routes at `/docs/<mount>/<section>/…` (engine in `src/plugins/internal/doc-sources/`). Build and `zudo-doc sources watch` run the same `runDocSources()`; the plugin is always registered so empty configuration still reconciles stale output away.

- **Privacy.** `docSources` is filesystem configuration; it is stripped from the route-context virtual module and forced to `[]` in `route-context-payload`. Generated frontmatter carries only source id, mapping id and source-relative path — never an absolute path.
- **Ownership.** `.zfb/doc-sources/manifest.json` records every owned output with its hash. Everything is validated before the first write; an unowned or hand-edited file fails the run without mutation. Do not add "adopt existing output" logic.
- **Boundaries.** Symlinks are followed only into configured roots; docs/locale/version/public/out/state directories are excluded by real path.
- **Locales.** Detail MDX stays in the default `docsDir` and renders at other locales as body fallback with localized chrome (`generated: true` suppresses the untranslated banner, history, view-source and metainfo). Section and index pages are written per locale unless `defaultLocaleOnlyPrefixes` opts out. **Do not copy detail MDX into locale directories** — it would duplicate the source dump per locale on disk and in every `llms-full.txt`.
- **Asset routes** exist for every locale; every generated asset href must carry its active locale (an unprefixed fallback is a regression). Default-locale-only behavior is opt-in via `defaultLocaleOnlyPrefixes`.
