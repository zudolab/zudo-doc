# ADR: Package-owned route-injection seam

Status: **Accepted** (A0, epic Package-First Finale #2356 / sub-issue #2357).
Implemented by A1 (#2361). Supersedes the route-injection sketch in #2361.

## Context

The package-first migration moved every `pages/lib/*` rendering/data module into
`@takazudo/zudo-doc` behind injected-context factories. The remaining host
surface is the ~16 `pages/*.tsx` route stubs themselves. The goal of this seam is
to let `@takazudo/zudo-doc` **own the doc routes** so a generated project can ship
an (almost) empty `pages/`, while keeping the current stubs and gating the new
path behind a dormant flag.

zfb provides the mechanism: a plugin's `setup(ctx)` hook exposes
`ctx.injectRoute(pattern, entrypoint)` and `ctx.addVirtualModule(specifier, loader)`.
As of zfb 2.13.1, injected static and dynamic routes render in both build and
dev. User `pages/` files retain precedence when they intentionally shadow an
injected route.

## Decisions

### 1. How a package entrypoint obtains project context

A new package-shipped plugin `@takazudo/zudo-doc/plugins/routes` is added by the
preset's `buildPlugins()` as a **bare-specifier descriptor** (never an imported
function — preserves the node-free config eval-graph guard). Its `setup(ctx)`:

1. Calls `ctx.addVirtualModule("virtual:zudo-doc-route-context", loader)` where
   the loader returns ESM source exporting a **serializable** payload:
   `settings` (pure data — verified no function-valued fields), the host UI-string
   `translations` table, and `tagVocabulary`. Shape:
   `export const routeContext = { settings, translations, tagVocabulary };`
   (`JSON.stringify` of `plugin.options`, which the preset fills from settings).
2. Calls `ctx.injectRoute(pattern, entrypoint)` for each derived route (Decision 3),
   in the **same hook**.

Every package route **entrypoint** (`@takazudo/zudo-doc/routes/*`) imports the
**serializable config** from the virtual module and the **importable
registries/defaults** from package subpaths — never raw host functions, never
`@/` aliases. It reconstructs the full injected context from those two sources.

Host-injected dependencies in the current stubs and how each is reproduced
package-side **without `@/`** (all already exist as package factories/pure fns):

| Host stub injects | Package-side reproduction (no `@/`) |
|---|---|
| `buildNavTree`, `collectAutoIndexNodes`, `groupSatelliteNodes`, `isNavVisible`, `loadCategoryMeta` | `@takazudo/zudo-doc/sidebar-tree` (+ the package `docs` helpers); `buildNavTree` accepts the optional `buildHref` injection |
| `buildBreadcrumbs` | `@takazudo/zudo-doc/sidebar-tree` |
| TOC headings | the prepared document's `headings` (`content.prepare(ref)` in `getStaticProps`), filtered by `selectTocHeadings` from `@takazudo/zudo-doc/extract-headings` with `tocMinDepth`/`tocMaxDepth` read from the virtual-module `settings` |
| `toRouteSlug`, `toSlugParams`, `toHistorySlug`, `toTitleCase` | `@takazudo/zudo-doc/slug` (pure) |
| `collectTags` / `resolveTag` | `@takazudo/zudo-doc/tag-helpers`, parameterized by `settings` + `tagVocabulary` from the virtual module |
| category-metadata loading | `loadCategoryMeta` from `@takazudo/zudo-doc/sidebar-tree` (memoized per resolved dir) |
| `getNavSectionForSlug`, `getNavSubtree`, `getCategoryOrder` | `@takazudo/zudo-doc/nav-scope`, parameterized by `settings.headerNav` |
| URL helpers (`withBase`, `docsUrl`, `versionedDocsUrl`, `navHref`, `isDefaultLocaleOnlyPath`) | `makeUrlHelpers(settings, i18n)` from `@takazudo/zudo-doc/url-helpers` |
| `mergeLocaleDocs` | `@takazudo/zudo-doc/locale-merge` (pure) |
| `stableDocs` / identity-stable docs (content bridge) | `loadDocsCorpus(ctx.content, settings)` lists every docs collection from the request's zfb content view; `createChromeLoader` / `createRouteContextLoader` build the route context per docs corpus — revision, collection names and listed-array identity (Decision 5) |
| `resolveNavSource`, `resolveVersionedLocaleSource`, `loadNavSourceDocs` | `createNavSourceDocs(ctx)` from `@takazudo/zudo-doc/nav-source-docs` |
| `buildDocRouteEntries` | `createDocRouteEntries(ctx)` from `@takazudo/zudo-doc/doc-route-entries` |
| route enumeration (sitemap) | `createRouteEnumerators(ctx)` from `@takazudo/zudo-doc/route-enumerators` |
| `t` / `getLocaleLabel` / `defaultLocale` / `locales` (i18n) | reconstructed as a `FactoryI18n` from virtual-module `settings` + `translations` (i18n is entirely settings-derived except the UI-string table, which rides in the virtual module) |
| `components` allowlist (`CategoryNav`, `CategoryTreeNav`, `SiteTreeNav`, `HtmlPreview`, `Details`, `Island`, `PresetGenerator`, …) | the package `mdx-components` factory builds the locale-bound nav wrappers + extras from injected `settings` + active `locale`; these are **package defaults**, not host functions in the virtual module. Showcase-only slots (`PresetGenerator`) get a package stub. The serializable virtual module carries **no component functions**. |

Rule: **virtual module = serializable data only** (`settings`, `translations`,
`tagVocabulary`). **Everything callable is an importable package subpath.** No
host function and no Preact component ever travels through the virtual module.

### 2. zfb content import specifier from inside the package

> **Status update (zfb content view):** zfb no longer exports `getCollection`,
> `getContentSnapshot` or `setContentSnapshot`. Each page-module function
> receives the request's `ContentView` as `ctx.content`; the package imports
> `@takazudo/zfb/content` for types only. The text below is historical.

The host's `zfb/content` is a **tsconfig `paths` alias** (`tsconfig.pages.json`),
typecheck-only and host-scoped — it does **not** resolve from
`node_modules/@takazudo/zudo-doc/dist`. The package must use the **real published
specifier `@takazudo/zfb/content`** (exports map `./content` →
`./dist/content.js`), exactly as the package's own components already import
`@takazudo/zfb` / `@takazudo/zfb/plugins`. `@takazudo/zfb/content` exports
`getCollection`, `getContentSnapshot`, `setContentSnapshot` as real runtime
functions reading `globalThis.__zfb.contentSnapshot`; node resolution finds the
sibling `@takazudo/zfb` package, so `getCollection` is callable at build (and,
once upstream dev rendering lands, at dev). Confirmed against zfb
`0.1.0-next.62`.

### 3. Pattern → entrypoint derivation (route catalog: 16 route templates, several gated)

`setup()` derives patterns from `settings.locales` / `settings.versions`.
zfb route grammar matches `pages/` filenames.

Static:

- `/` → root index entrypoint
- `/404` → 404 entrypoint
- `/robots.txt` → robots entrypoint
- `/docs/[[...slug]]` → default-locale doc catch-all
- `/docs/tags` and `/docs/tags/[tag]` → gated on `settings.docTags`
- `/api/ai-chat` → SSR route, injected with `opts.prerender: false`, gated on `settings.aiAssistant`
- `/sitemap.xml` → sitemap entrypoint (uses `createRouteEnumerators`), gated on `settings.sitemap` (#3931/#3933 — a disabled sitemap is now absent (404) rather than a served-but-empty `<urlset>`)

Per non-default locale (`Object.keys(settings.locales)`), for each `{locale}`:

- `/[locale]` → locale index
- `/[locale]/docs/[[...slug]]`
- `/[locale]/docs/tags` and `/[locale]/docs/tags/[tag]` (docTags)
- `/[locale]/docs/versions` (when versions configured)

Versions (`settings.versions`):

- `/docs/versions` (+ `/[locale]/docs/versions`)
- `/v/[version]/docs/[[...slug]]`
- `/v/[version]/[locale]/docs/[[...slug]]`

The `[locale]` / `[version]` dynamic params are **single patterns** whose
`paths()` enumerates the concrete locale/version values — A1 injects the dynamic
pattern once, not one per concrete value (matching how the current stubs work).

### 4. The dormant `settings.packageOwnedRoutes` gate

> **Status update (#2518):** default-on since #2404 — the "dormant" framing
> below is historical.

Add `settings.packageOwnedRoutes?: boolean` (default **false**) to the package
`PresetSettings` and the showcase `src/config/settings.ts`. `buildPlugins()` adds
the routes-plugin descriptor **only when true**. Decision: **internal/advanced —
do NOT surface it in `create-zudo-doc` settings-gen or the e2e fixtures this
epic.** A fast-follow flips it on. (Add a `.fixture-settings-drift-allowlist`
entry with a `# reason:` comment so the drift check stays green, since it is not
mirrored into fixtures.)

### 5. Memoization preservation

> **Status update (zfb content view):** the anchor is now the frozen array
> `ctx.content.list(name)` returns, which is identity-stable per (content
> revision, collection). `loadDocsCorpus` memoizes the draft-filtered array on
> it and lists every collection on each request so zfb's dev tracing records
> the dependency. The route context is reused only for an identical corpus:
> same `content.revision`, same docs collection names and the same listed
> arrays (`sameDocsCorpus`; the four most recently used contexts). The revision
> string alone is not an identity — independent providers can share it (#4850). The snapshot text below is historical.

The entrypoint's content bridge must reproduce the **snapshot-anchored
`WeakMap`** pattern (`pages/lib/_nav-source-cache.ts` `stableDocs`): anchor the
memo on `getContentSnapshot().collections[name]` (the one array stable across the
whole build), so every repeat caller within a build gets the **same** bridged +
draft-filtered array instance, and `buildNavTree`'s identity fast-path +
`buildDocRouteEntries`'s `memoizeDerived` short-circuit. No-snapshot
(fs-fallback / unit tests) path stays unmemoized. `memoizeDerived` already ships
from `@takazudo/zudo-doc/nav-source-cache`; A1 reuses it and adds the
`stableDocs` anchor inside the package (it now imports `@takazudo/zfb/content`
directly rather than the host `zfb/content` alias).

### 6. Precedence / no-op

`injectRoute` drops a package route whose URL shape collides with an existing
user `pages/` route — **user `pages/` wins, injected dropped, silently**
(zfb `0.1.0-next.62` `injectRoute` doc). With the flag dormant **and** the stubs
present, flipping `packageOwnedRoutes` on in a real project is therefore a clean
no-op: every injected route collides with the kept stub and is dropped. Harmless
and reversible — the seam can be enabled for testing without changing output
while the stubs exist.

## Consequences

- A1 (#2361) implements `packages/zudo-doc/src/plugins/routes.ts`, the package
  route entrypoints under `packages/zudo-doc/src/routes/*`, the
  `packageOwnedRoutes` settings field, the preset wiring, and the new
  `package.json#exports` entries (append convention).
- Flag-off ⇒ byte-unchanged build; the node-free preset eval-graph guard stays
  green (descriptor is a bare specifier).
- zfb 2.13.1 renders injected static and dynamic routes in both dev and build.
  Kept host stubs still win collisions, and `/` remains a separate exception
  because zfb does not permit injecting the root route.

### Island registration under injected routes (DocHistory) — #2480

zfb registers a client island only when the `"use client"` module is reachable
from the scanned page/route import graph. Most package islands (BodyEndIslands,
SearchWidget, enlarge/mermaid) are imported directly by the package factories, so
the injected route graph reaches them. **DocHistory is the exception**: it is a
host-bound slot (`ctx.hostBindings.DocHistory`, default a no-op stub in
`chrome/derive.tsx`), so nothing statically imported the real
`@takazudo/zudo-doc/doc-history` island on the injected path. `DocHistoryArea`
still emitted a `data-zfb-island-skip-ssr="DocHistory"` marker → the marker had
**no matching registry entry** and the History button never hydrated under
`packageOwnedRoutes: true` + `docHistory: true`.

Fix (#2480): the injected chrome shim `routes/_chrome.tsx` **statically imports**
the real `DocHistory` island and threads it via `createChrome(routeCtx, { DocHistory })`
— the same "island-scanner contract" the host `pages/lib/_chrome.ts` documents.
The import MUST stay static (a dynamic/type-only import stops zfb's scanner from
walking it). SSR output is unchanged (the island is skip-SSR and `DocHistoryArea`
gates on `settings.docHistory`), so no host `_register-islands.ts` re-export is
needed — the package registers the island itself. Regression coverage:
`__tests__/route-injection-build.test.ts` (Case DH + the published-shape guard in
the no-src case).

- **`diff` peer implication:** `DocHistory` carries a lazy `import("diff")`.
  Statically importing it pulls `diff` into the injected chrome scan graph for
  every `packageOwnedRoutes: true` project — identical to the pre-existing host
  path. `diff` is already an **optional** `peerDependency` and generated projects
  ship it; `docHistory: true` consumers need it regardless. A hand-assembled
  `packageOwnedRoutes` consumer with `docHistory: false` and no `diff` may now
  need `diff` resolvable at build. This is an accepted tradeoff — you cannot keep
  the static import (required for scanner reachability) *and* avoid bundling
  DocHistory when the feature is off.

### Host-callables channel — `chromeBindingsModule` (#2501)

Under `packageOwnedRoutes: true`, hosts had **no way to pass
`ChromeHostBindings`** at all: the injected chrome shim `routes/_chrome.tsx`
called `createChrome(routeCtx, { DocHistory })` with everything else at stub
defaults, and Decision 1 forbids callables in the route-context virtual module.
So the host-bound slots (`frontmatterRenderers`,
`buildFrontmatterPreviewEntries`, `SearchWidget`, `loadTagsForLocale`, …)
silently stayed stranded on injected routes — e.g. the FrontmatterPreview table
never rendered there (`buildFrontmatterPreviewEntries` defaults to `() => []`).

Decision: a host module **PATH is a string** — serializable — so it rides
`settings` without violating the data-only rule. New optional setting
`settings.chromeBindingsModule?: string`, a project-root-relative path (e.g.
`"./src/chrome-bindings.tsx"`) to a host module with a **named export
`chromeBindings`**, built with `defineChromeBindings()` from
`@takazudo/zudo-doc/chrome-bindings` (#2693 — a typed adapter that per-slot
prop-checks the bindings and returns `ChromeHostBindings`, replacing the old
`as ChromeHostBindings` cast). The routes plugin's `setup(ctx)` registers a
SECOND virtual module, `virtual:zudo-doc-chrome-bindings`, that **re-exports**
the host module; the bundler imports the actual callables through that
re-export. `routes/_chrome.tsx` imports it and spreads the result BEFORE the
scanner-reachable `DocHistory` binding:
`createChrome(routeCtx, { ...chromeBindings, ...defineChromeBindings({ DocHistory }) })`.
The statically imported real `DocHistory` deliberately wins on package and
generated routes: its scanner-reachable registration is required for
hydration, while a callable supplied only through the virtual module is not
scanner-safe. Every other host slot remains intact.

- **Data-only rule holds.** Only the PATH is serialized into `settings` (and
  thus into the route-context virtual module); the chrome-bindings virtual
  module is loader-emitted ESM source (a one-line re-export), not JSON payload.
- **Registered UNCONDITIONALLY** — the shim always imports the specifier.
  Setting absent → the loader emits `export const chromeBindings = {};` and
  behavior is byte-identical to before. With `settings.docHistory` on, the
  loader additionally emits a static import of `.zfb/doc-history-meta.json`
  as a default `docHistoryMeta` (seeding `{}` when missing; the host module's
  bindings spread after it and win) — a bundle-time import, because loaders
  run before `preBuild` writes the manifest (#4708). Setting present but the resolved file
  missing → the plugin **throws at setup**, naming the resolved absolute path
  and the setting name (never a silent empty fallback).
- **Compiled route modules are injected directly (#4838).** The plugin resolves
  each `@takazudo/zudo-doc/routes/*` subpath through the package `exports` map
  (`createRequire` from the plugin module) and passes that compiled
  `dist/routes/*.js` path to `injectRoute` unchanged. zfb 7.2.0 documents a
  compiled ESM `.js` entrypoint as a supported injected route — including
  tsup's `export { Page as default, frontmatter, paths }` list form, reading
  its default export and `paths()` — so
  nothing reverse-maps a compiled path to TSX, reads the in-repo `src/`, or
  copies sources into the consumer. Route modules and their imports share the
  one `bundle:false` `dist/` graph, so island and `"use client"` identity is the
  same module a host `pages/` re-export reaches. Verified on extracted tarballs,
  a real pnpm symlink install in a nested workspace, and an isolated package
  with `src/` and `routes-src/` both removed (no `.zudo-doc/` is written).
  `routes-src/` and the `./routes-src/*` export remain shipped as a public
  compatibility surface; their retirement is a separate decision (#4837).
  Superseded history: from #4267 to #4838 the plugin copied published
  `routes-src/` into `<projectRoot>/.zudo-doc/routes-src/` and injected those
  `.tsx` copies, because older zfb could not read `paths()` from compiled `.js`
  and its build shadow rewrote injected sources as relative imports. Existing
  consumer `.zudo-doc/` directories are left in place; current builds neither
  write nor read them.
  Validation history of that staging shape: zfb 2.17.0 + zudo-doc 5.25.0 green (#4226); zfb 2.18.0 +
  zudo-doc 5.25.0 green across 11 consumer topologies (ten fully green; the
  eleventh resolved every shim and then failed at render for an unrelated
  duplicate-preact reason) in the wave-1 probe for
  zudolab/zudo-doc#4271; a report on that same 2.18.0 + 5.25.0 cell (#4267) did
  not reproduce — see `../findings/4267-shadow-tree-probe.md` for the full
  evidence.
- **SSR-presentational contract only.** Client islands defined INSIDE the
  bindings module are NOT guaranteed to register on injected routes — scanner
  reachability through the virtual re-export is not part of the contract
  (contrast the #2480 static `DocHistory` import above, which IS on the
  scanner's static-import graph). Hosts needing a hydrating island on injected
  routes still need a statically-imported registration path.
- **Primary chrome and named header registry.** The same object is the
  sanctioned markup seam: optional `Header`, `Footer`, `Sidebar`, `Toc`,
  `Breadcrumb`, and `DocPager` keys replace those package components, while
  callable `headerRightComponents` resolve the serializable names in
  `settings.headerRightItems`. Missing keys keep package defaults; unknown or
  reserved header names fail loudly.
- **Fresh stubs already consume it.** Both generated default and locale doc
  stubs import `virtual:zudo-doc-chrome-bindings`. When doc history is enabled,
  generation preserves the whole object and overlays only the statically
  reachable `DocHistory` island. Presentational customization therefore does
  not require a route fork.

Regression coverage: `__tests__/route-injection-build.test.ts` (Case CB — the
FrontmatterPreview table appears with the setting, stays absent without it, and
the missing-file error names the resolved path).

### Design-token-panel config channel — `designTokenPanelConfigModule` (#2658)

Closes the last feature-island gap on injected routes: package-owned routes
had no `DesignTokenPanelBootstrap` mount at all (the pre-#2658 `doc-body-end-
islands/index.tsx` deliberately omitted it — the zdtp `PanelConfig` was a
441-line host-owned file with no package-side equivalent), so
`designTokenPanel: true` did nothing under `packageOwnedRoutes`.

Decision (decision wave #2653, "Approach (a)"): ship a **package-default**
`PanelConfig` builder (`@takazudo/zudo-doc/design-token-panel-config`,
`buildDesignTokenPanelConfig(mode)`) derived from the shipped token manifest
and the bundled `defaultColorSchemes`, so the panel works with **no host
config file**. A host that wants full customization still can, via a THIRD
optional setting, `settings.designTokenPanelConfigModule?: string` — the
**exact same mechanics** as `chromeBindingsModule` above: a project-root-
relative path to a host module with a named export
`buildDesignTokenPanelConfig`, re-exported through a THIRD virtual module,
`virtual:zudo-doc-design-token-panel-config`, registered unconditionally by
the same `setup(ctx)` hook.

- **Data-only rule holds**, same as `chromeBindingsModule` — only the PATH
  travels through `settings`.
- **Registered UNCONDITIONALLY.** Setting absent → the loader re-exports the
  PACKAGE DEFAULT (`export { buildDesignTokenPanelConfig } from
  "@takazudo/zudo-doc/design-token-panel-config";` — NOT an empty fallback,
  since there is no meaningful "empty" `PanelConfigBuilder`). Setting present
  but the resolved file missing/empty-string/a-directory → the plugin
  **throws at setup**, naming the resolved absolute path and the setting name
  (never a silent fallback to the package default) — all three guard cases
  mirror `chromeBindingsModule`'s exactly.
- **Different from `chromeBindingsModule` in one important way: scanner
  reachability IS part of this contract.** Unlike the chrome-bindings channel
  (SSR-presentational only — see the caveat above), the real
  design-token-panel **island component** is NOT itself carried
  through the config virtual module — it is a separate, statically-imported
  component. Only the PanelConfig *data* (mode-scoped builder) travels through
  the `designTokenPanelConfigModule` re-export; the component itself is always
  reachable by zfb's island scanner regardless of whether a host configured
  this setting.
- **Where the virtual specifier is imported (revised by #3396, epic #3394).**
  Originally `design-token-panel-bootstrap.tsx` imported
  `virtual:zudo-doc-design-token-panel-config` directly, which made the whole
  chrome graph un-bundleable without the routes plugin (see the amended bullet
  below). It now imports the package-default builder as a plain module, and the
  override channel lives in a **routes-only configured wrapper**,
  `routes/_design-token-panel-bootstrap.tsx`:
  - the wrapper is the only module in the package importing the virtual
    specifier, and it lives in the routes graph, which zfb always bundles with
    the plugin active (the routes plugin injects the compiled
    `dist/routes/*` modules, and the compatibility `routes-src/` copier still
    takes every non-test file in `src/routes/`);
  - `routes/_chrome.tsx` threads it through the existing
    `hostBindings.DesignTokenPanelBootstrap` slot, spread BEFORE
    `...chromeBindings` so a host's own slot value still wins;
  - it is a **component-level** seam, deliberately not a module-level setter.
    The route/SSR module graph and the hydrated island bundle are separate
    graphs, so a setter called during route evaluation would configure only the
    server-side copy of the bootstrap module while the client re-evaluated it
    and kept the default. Passing the builder as an argument from a component
    that lives inside the island bundle is the only shape that survives that
    boundary;
  - the wrapper's exported identifier (`ConfiguredDesignTokenPanelBootstrap`)
    is DISTINCT from `DesignTokenPanelBootstrap` on purpose. `chrome/derive.tsx`
    still statically imports the package default as the slot default, so both
    components sit in the scanned graph; sharing a name would trip zfb's
    "island marker name collision" diagnostic and silently drop one of them.
    The `displayName` must equal the export identifier — zfb registers islands
    by the scanner-visible export name.
  - **Self-contained `pages/` stubs (was a known gap; bounded by #3414).** A
    host rendering docs through a self-contained `pages/` stub (the
    locked-manifest shape, #2653) calls `createChrome` directly and so gets the
    package default, not the wrapper — `designTokenPanelConfigModule` does not
    apply to those pages. That was worse than a per-page gap, because
    `runDesignTokenPanelBootstrapOnce`'s latch is per SESSION: both islands
    share it, so whichever one ran first in the browser session won for the
    whole SPA session. Hard-load a stub page first and the host's builder never
    applied to ANY page, with no diagnostic (#3406). Two changes bound it:
    - **Derive-level skip.** `chrome/derive.tsx`'s `deriveBodyEndIslands` does
      not use the package default as the slot default when
      `settings.designTokenPanelConfigModule` is set, the host supplied no
      explicit `chromeBindings.DesignTokenPanelBootstrap`, and
      `packageOwnedRoutes` is on. The slot resolves to `undefined`, which
      `createDesignTokenPanelIsland` already renders as nothing — no island
      marker, no pre-hydration toggle shim (a null-rendering stub component
      would instead emit a marker zfb's island registry has no entry for). So a
      stub page can no longer poison the latch with the wrong builder, and the
      configured island is the genuine first caller from any entry page. The
      `packageOwnedRoutes: false` carve-out matters: with no routes plugin
      there is no configured island anywhere, so skipping would drop the panel
      entirely rather than defer it.
    - **Origin-tagged diagnostic.** The latch records which island won
      (`"default" | "configured"`) and its builder; a later call carrying a
      DIFFERENT builder `console.warn`s in the browser, naming
      `designTokenPanelConfigModule` and the
      `chromeBindings.DesignTokenPanelBootstrap` workaround. Builder identity
      (not just origin) is the gate: with the setting absent the virtual module
      re-exports exactly the package-default builder, so the very common
      default-then-configured sequence is a genuine no-op and must stay silent.
    - **Consequence, deliberate:** under that configuration stub-rendered pages
      show no panel. A host that wants one there threads its builder through
      `chromeBindings.DesignTokenPanelBootstrap`, which wins everywhere and is
      exempt from the skip.
    - **Rejected (#3414):** full config precedence via zdtp `handle.destroy()`
      → re-`configurePanel()`. zdtp 0.5.0 sanctions destroy-first
      reconfiguration (`RECONFIGURE_RULE = 'reject-with-error'` in
      `dist/config/panel-config.d.ts`, and PORTABLE-CONTRACT.md §1's
      "Same-prefix-different-config THROWS" rule: "To re-configure a prefix,
      call `handle.destroy()` first, then `configurePanel` again"), but it needs
      `bootstrapDesignTokenPanel` to return a
      disposer — a change to the frozen `./design-token-panel-bootstrap`
      subpath (API.md) — plus named rebuild-listener teardown, for marginal
      gain over the skip.
- **Slot default lives at the chrome seam (gate-2 fix, Wave-5 confirm
  #2659).** The static import + slot wiring sit in `chrome/derive.tsx`'s
  `deriveBodyEndIslands` — `hostBindings.DesignTokenPanelBootstrap` DEFAULTS
  to the package island — not in `routes/_chrome.tsx`. Originally the wiring
  mirrored the #2480 `DocHistory` shape (explicit threading in
  `routes/_chrome.tsx` only), which left any OTHER `createChrome` caller —
  specifically the locked-manifest self-contained doc stub (#2653), which
  calls `createChrome(routeCtx)` with no `hostBindings` — silently emitting
  NO panel island under `designTokenPanel: true` (the confirm gate's blocking
  finding on #2658). Defaulting at the seam gives every consumer the
  settings-gated island with zero explicit wiring, while the component slot
  still accepts a host override. If a host supplies a whole `BodyEndIslands`
  override, the derive seam composes the package-owned panel island alongside
  it; the host override does not replace or duplicate the panel mount.
  ~~Consequence: `@takazudo/zudo-doc/chrome` now transitively imports
  `virtual:zudo-doc-design-token-panel-config`, so a `packageOwnedRoutes: false`
  host that bundles chrome must register/alias that module itself (the package
  vitest config aliases it to the package default for fast tests).~~ **Retired
  by #3396** — the chrome graph carries no `virtual:` specifier any more, so no
  alias is needed anywhere (the vitest alias was removed with it) and chrome
  bundles outside a zfb build. See the "Where the virtual specifier is
  imported" bullet above.
- **Lazy activation contract (zdtp 0.5.0, #3984; sourcing amended by #4018).**
  The bootstrap has NO eager zdtp value import at all. It reads the five
  activation constants from the in-package mirror
  `src/design-token-panel-constants.ts` — vendored from the
  `@takazudo/zdtp/constants` leaf across the whole peer range
  (`^0.5.2 || ^0.6.0 || ^0.7.0`) and conformance-tested against it, so an
  optional peer stays optional (#4009; see the dep-implication bullet below).
  The names and semantics below are unchanged.
  `DEFAULT_STORAGE_PREFIX`, `DEFAULT_TOGGLE_EVENT`, and `resolveToggleEventName`
  define the prefix and toggle channels; `EAGER_LOAD_GATE_KEY_SUFFIXES` and
  `EAGER_LOAD_GATE_STATE_FAMILY` define the persisted signals (public
  PORTABLE-CONTRACT.md §1 and §6.2). Fixed flags honor `acceptedValues` and
  `requiredConfig`, including the active config's `domTweaker` requirement.
  This host intentionally accepts only `:autoload="1"`; auto-remembered
  `:autoload="auto"` stays lazy. State keys match exactly the suffixes zdtp
  registers in `READABLE_STATE_KEY_SUFFIXES` (via
  `EAGER_LOAD_GATE_STATE_FAMILY.matchesKey`) for the active literal prefix —
  **not** an open-ended numeric `-state-vN` family (corrected in zdtp 0.5.1,
  #4001; the registry only grows when the loader learns to read a new format
  version). Raw blank, JSON null, `{}`,
  and `[]` are empty; malformed JSON, non-empty collections, and all parsed
  primitives (including JSON `""`, `0`, and `false`) activate. Sibling pack
  namespaces remain isolated, and the default `zudo-doc-tweak` prefix is
  unchanged. The root module and `tokenpanel-shell` payload remain behind
  `import()`.
  The 0.5.0 lifecycle contract still requires destroy-first reconfiguration;
  destroy releases dock space but does not clear applied token overrides.
  `PanelInstanceHandle` exposes `instanceId`, `open`, `close`, `toggle`, and
  `destroy`, with no public clear-applied handle or root API. Pack switches
  therefore retain the config-driven clear through the outgoing apply sink.
- **`@takazudo/zdtp` dep implication (UNCHANGED by #3396; RESOLVED by #4018):**
  the static import that makes `DesignTokenPanelBootstrap` the seam default
  (`chrome/derive.tsx`) is retained — it is required for scanner reachability —
  but the zdtp **package** edge it used to drag along is gone.

  *History (kept, not deleted).* From #2660 through #4018 that same import made
  `@takazudo/zdtp` an **unconditional build-time dependency** of every
  `createChrome` consumer, even `designTokenPanel: false` projects (the
  "Could not resolve '@takazudo/zdtp'" failure class from #2660). It was
  recorded here as the ACCEPTED, permanent contract per #2668 — with the
  generator's unconditional `"@takazudo/zdtp"` dependency as the scaffold-side
  guarantee — on the reasoning that there was no way to keep the static import
  *and* avoid bundling zdtp when the feature is off. That reasoning was wrong
  about the last step, and the contract broke a real consumer that honored the
  `optional: true` peer declaration (#4009).

  *Current contract.* #4018 removed the last static package edge: the four data
  constants the bootstrap needed are vendored at
  `src/design-token-panel-constants.ts` (conformance-tested against the real
  `@takazudo/zdtp/constants` on every default-lane run), the panel payload stays
  behind the rejection-handled `import("@takazudo/zdtp")` in `loadZdtp()` —
  which esbuild tolerates with the package absent, proved by real build in
  #4015 — and the generator's zdtp dependency is now gated on the
  `designTokenPanel` feature, matching the already-conditional
  `@takazudo/zdtp/styles.css` import. A packed-tarball build with zdtp removed
  from `node_modules` holds the line (`route-injection-build.slow.test.ts`).
  The `diff` peer implication above is NOT affected — its import is an
  unguarded `await import()` and remains build-fatal when absent.

  **Runtime load is a separate concern from this build-time contract**
  (#3282): `DesignTokenPanelBootstrap` no longer imports `@takazudo/zdtp`
  eagerly at its own module scope — it `import()`s zdtp lazily, on the first
  `toggle-design-token-panel` dispatch, or eagerly-but-post-mount when a
  persisted-state probe finds saved panel state under the active storage
  prefix (see the docblock in `design-token-panel-bootstrap.tsx`). That only
  changes WHEN the browser fetches zdtp's bytes; it does not change whether
  the bundler needs `@takazudo/zdtp` resolvable at build time — the dynamic
  import specifier still has to resolve to produce the lazy chunk, so the
  dependency implication above is unchanged.
- **Mode-scoped BUILDER, not a resolved config** (#2610): the virtual module
  re-exports a `(mode: "light" | "dark") => PanelConfig` function, never a
  plain object — `@takazudo/zudo-doc/design-token-panel-bootstrap`'s
  `DesignTokenPanelBootstrap` island passes it straight to
  `bootstrapDesignTokenPanel`, which rebuilds the panel per light/dark mode on
  every `color-scheme-changed` toggle.
- `storagePrefix: "zudo-doc-tweak"` is preserved unchanged in the package
  default (the existing user-save carry-over guarantee) — a host overriding
  via `designTokenPanelConfigModule` may choose its own prefix if desired.

Regression coverage: `__tests__/route-injection-build.slow.test.ts` (Case DTP
— exactly one island marker + a client-bundle registry match with and without
a host body-end override, the host's builder reaching the bundle with the
setting, and the missing-file error naming the resolved path);
`plugins/__tests__/routes.test.ts` (fast,
isolated `setup()` coverage of all three guard cases without a full build);
`design-token-panel-config/__tests__/index.test.ts` (the package-default
builder's tab structure, mode-scoping, and the unchanged `storagePrefix`).
