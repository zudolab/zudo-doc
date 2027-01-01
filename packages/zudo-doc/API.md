# @takazudo/zudo-doc — Current Public API Contract

This document enumerates the **stable surface** of `@takazudo/zudo-doc`.

The package exposes one current contract. Removed compatibility aliases and
descriptor integration wrappers are intentionally absent; consumers use the
named exports and `./plugins/*` entrypoints listed below.

## Drift Guards (authoritative)

Several parts of this surface are already protected by existing tooling — do NOT add duplicate guards:

- **Wind tokens and authored CSS variables** — `pnpm lint:tokens`, `pnpm check:package-wind-manifest`, and `pnpm exec zfb wind audit --project-root . --fail-on error` cover different parts of the contract. Audit success alone does not prove emitted-rule coverage.
- **Z-index tokens** — package `theme.css` carries defaults; `./z-index-defaults` and token snapshots guard the registry. Consumers override specific `--z-index-*` variables in `:root`.
- **`doclayout` slot anchors** — parity between `packages/zudo-doc/src/doclayout/anchors.ts` and the scaffolded doc-layout is enforced by `pnpm check:template-drift`.

New snapshot guards (added in `packages/zudo-doc/src/__tests__/public-api-snapshot.test.ts` and `packages/zudo-doc/src/__tests__/ejectable-snapshot.test.ts`) cover the previously-unguarded surfaces: the `package.json#exports` keyset, the `PresetSettings`/`Settings` field set, and the ejectable-component list.

---

## 1. Subpath Exports (188 total)

The full `package.json#exports` keyset is the contract. Any addition or removal requires a deliberate, reviewed change that will fail the snapshot guard.

The former `@takazudo/zudo-doc/routes-src/*` source imports and physical
`routes-src/` distribution are removed without a deprecation period (#4837).
This is a breaking change for direct source importers. Where a corresponding
entry exists in `package.json#exports`, use its public `@takazudo/zudo-doc/routes/*`
subpath (for example, `routes/docs-slug`, without `.tsx`). Helpers without a
public export have no supported replacement. Sites using normal route injection
through `zudoDoc()` need no source-path migration; user route overrides retain
priority. Internal `dist/` paths are not public import APIs.

### Core

| Subpath | Description |
|---|---|
| `.` | Type-only root barrel for shared public contracts; runtime imports use the topic subpaths below |
| `./config` | `zudoDoc(userConfig?)` — the single-entry config API. Merges user fields over documented defaults for every settings field, auto-supplies the Wave-3 package defaults, and returns a complete `ZfbConfig`. Also exports `ZudoDocConfig` (the JSDoc-documented user-facing settings reference) + `DEFAULT_SETTINGS`. THE documented config API (epic #2651, Wave 4 #2657) — `zudoDocPreset()` remains the internal fragment builder it calls |
| `./preset` | `zudoDocPreset()` — zfb config preset factory (internal fragment builder; `./config` is the documented API) |
| `./settings` | `Settings` / `PresetSettings` type definitions |
| `./factory-context` | `FactoryContext` / `ChromeContext` / `RouteContext` / `ChromeHostBindings` — the full shared type surface for package factories and chrome wiring (types only, node-free) |
| `./chrome-bindings` | `defineChromeBindings(input)` — compile-time-checked widening adapter that builds a host's `ChromeHostBindings` object from the narrower, call-site-precise `ChromeBindingsInput` type; component callbacks use zfb `Component<P>` and renderable slot values use `Child`; exports exact props for every component slot, including `HeaderSlotProps`, `FooterSlotProps`, `SidebarSlotProps`, `TocSlotProps`, `BreadcrumbSlotProps`, and `DocPagerSlotProps`; use it instead of a raw object literal or an `as`/`as unknown as` cast on `ChromeHostBindings` (drift detection, #2674) |
| `./route-context` | `createRouteContext(payload, { stableDocs })` — reconstructs the full `RouteContext` callable surface from the serializable `RouteContextPayload` and a docs bridge. `createRouteContextLoader(payload)` returns `(content: ContentView) => Promise<RouteContext>`, which loads the docs corpus from a zfb content view (`loadDocsCorpus`) and reuses a context only for an identical corpus: same `content.revision`, same docs collection names and the same `content.list()` arrays (four most recently used contexts). Independent providers that report the same revision never share a context; the native host provider (used by the `zfb dev` server) opens a new generation per view, so in development the context is rebuilt on every request. `getDocPageStaticProps(ctx, toc)` prepares a doc route's entry (`content.prepare(entry.ref)`) and returns `{ props: { prepared, headings } }`. `ctx` is a `DocPageStaticPropsContext`: a zfb `StaticPropsContext` is assignable, and so is `{ content, props }` when `props` is the `DocRouteProps` value (`kind: "entry"` or `kind: "autoIndex"`) that route's `paths()` returned. An alias route passes the `paths()` item through with no cast. An auto-index adds no props. Also exports `docsCollectionNames`, and the `RouteContext` / `RouteContextPayload` / `TagInfo` / `DocsBridge` / `DocsCorpus` / `DocPageStaticPropsContext` types |
| `./chrome` | `createChrome(context, hostBindings?)` — assembles a `ChromeContext` from a `RouteContext` + `ChromeHostBindings` (stub defaults) and wires all page-chrome factories; returns the `Chrome` surface. `createChromeLoader(payload, hostBindings?)` returns `(content: ContentView) => Promise<{ routeCtx, chrome }>` for page modules; both are reused only for views with an identical docs corpus (see `./route-context`) |
| `./eject` | `EJECTABLE` map + `eject()` function + `ZudoDocJson` type — ejectable component registry for the `zudo-doc eject` CLI |
| `./eject-logo` | `ejectLogo()` + config-rewrite/site-name-resolution types — implementation behind the `zudo-doc eject logo` CLI (issue #3050). Not registered in `EJECTABLE` — it renders a fresh SVG and rewrites a config field rather than copying source, so the bin special-cases `eject logo` ahead of the `EJECTABLE` lookup. |
| `./asset-components` | SSR-only asset authoring factories: `createAssetCard()` for `<Asset>` cards and `createAssetCode()` for requested manifest excerpts. |
| `./theme-cli` | `listThemePacks()` / `formatThemeList()` / `applyThemePack()` + config-rewrite/provenance types — implementation behind the `zudo-doc theme list\|apply <slug>` CLI (issue #2824) |
| `./component-tokens` | `COMPONENT_TOKENS` const + `ComponentToken` / `ComponentTokenCategory` / `ComponentTokenName` types — the `--zdc-*` component-level CSS custom property registry. Consumers read this to discover every rebrand knob; redefine the listed `cssVar`s in `:root` to override defaults. **Snapshot-guarded** (`component-tokens-snapshot.test.ts`). |

### `ChromeHostBindings` Slots (`./factory-context`)

The genuinely host-bound chrome slots — bindings the serializable route-context
payload deliberately does not carry (host content / project config, not
serializable settings). Every slot is OPTIONAL; `createChrome` fills any
omitted slot with a package-default stub that reproduces the pre-host-collapse
behaviour byte-for-byte.

| Slot | Default when absent |
|---|---|
| `Header` | The package `HeaderWithDefaults`; receives `HeaderSlotProps` |
| `Footer` | The package `FooterWithDefaults`; receives `FooterSlotProps` |
| `Sidebar` | The package `SidebarWithDefaults`; receives `SidebarSlotProps` |
| `Toc` | The package desktop `Toc` island component; receives `TocSlotProps` |
| `Breadcrumb` | The package `Breadcrumb`; receives `BreadcrumbSlotProps` |
| `DocPager` | The package `DocPager`; receives `DocPagerSlotProps` |
| `SearchWidget` | The package `SearchWidget` bound to the site base |
| `headerRightComponents` | `{}` (only built-in names resolve); maps project-owned string names in `headerRightItems` to exact `HeaderRightComponentProps` renderers. Built-in names are reserved. |
| `docHistoryMeta` | `{}` (no Created/Updated block) |
| `sidebarsConfig` | `{}` (auto-generated tree only) |
| `frontmatterRenderers` | `{}` |
| `buildFrontmatterPreviewEntries` | `() => []` |
| `BodyEndIslands` | The package-island subset derived from `settings` |
| `DocHistory` | A no-op server boundary; use public `DocHistoryBoundary` from `./doc-history-area` for a real fixed-target history mount. It extracts server-only `ssrFallback` before client JSON transport. |
| `DesignTokenPanelBootstrap` | The settings-gated package bootstrap. Custom panel data belongs in `designTokenPanelConfigModule`; an implementation override is a fixed-target server boundary that owns its static Island mount and accepts no required props. |
| `mdxExtras` | Package SSR impls + a `PresetGenerator` stub |
| `docContentHeaderExtras` | Renders nothing. A renderer (not a component) called as `({ entry, slug, locale, isFallback?, version? }) => unknown` for `kind === "entry"` doc pages on all 4 doc routes (including versioned pages — it receives `version` and decides for itself). Renders between the `<h1>` and the metainfo/tags block in `DocContentHeader`. |
| `homeExtras` | Renders nothing. A renderer called as `({ locale }) => unknown` for the home hero. The `/` home route is never injected by the routes plugin (zfb rejects `/`), so this fires on injected `/[locale]` homes and on any host that threads it through `createChrome`; a `HomePageView` `extras` prop takes precedence when both are present. Rendered INLINE at the end of the links row, `/`-separated (#3012). |
| `routeBindings` | Absent. `(routeCtx) => ChromeHostBindings`, called by `createChrome` once per route context (one per content revision); the returned slots are spread over the static ones. Use it for replacements that read docs, such as navigation built from `routeCtx.loadNavSourceDocs`. |

`BodyEndIslandsDeps.ThemePackSwitcher` also accepts a fixed-target server boundary.
Boundaries statically import their client targets and return a Fragment; functions,
signals and fallback descriptions remain on the server. Normalize finite JSON
props before constructing the client description, using identical data for SSR and
serialization. Existing image/mermaid fallback exports remain public through
ordinary facades. Browser-safe defaults live in internal `settings-defaults.ts`
and are re-exported by `./config`; `./settings` is types-only, and the config eval
graph is not a browser import recipe.

Host islands rendered through `headerRightComponents` can preserve session-scoped props across navigation that retains the same persisted root by placing `data-zd-props-preserve` on the live island or an ancestor inside that root. The live side governs this opt-out. Putting the attribute on the persisted root preserves every nested island; preserved islands receive neither a `data-props` write nor a remount flag.

### `createHomePageView(ctx)` (`./home-page`)

Factory for the shared home-page (site index) body: hero (logo mask block or `home.image` picture,
`<h1>` siteName, description, primary link + GitHub + extras links row), the
`SiteTreeNav` idle Island, and the optional docTags section. Returns a
`HomePageView` component with props
`{ locale, extras?, heroLink?, tree, categoryOrder, tagCount, tags?, tagLimit? }`.

The `SiteTreeNav` island's `categoryIgnore` comes from
`settings.siteTreeNavIgnore` (default `[]`; the package hard-coded
`["inbox", "develop"]` before #3641). Top-level slugs listed in
`settings.siteTreeNavSecondary` (default `[]`) are moved out of the grid into a
row of small links under it, in the setting's order (`siteTreeNavIgnore` wins;
a category with no page stays in the grid).

`settings.siteTreeNavInitiallyCollapsed` (default `[]`) selects exact full
category slugs at any depth that start closed in package-owned default and
localized home pages and the `<SiteTreeNav />` / `<SiteTreeNavDemo />` MDX tags.
For example, `"zudo-wind/utilities"` has no `/docs` or locale prefix. Links
and toggles remain visible; descendants start hidden. An explicit
`HomePageView.initiallyCollapsedCategorySlugs` prop replaces the setting,
including `[]`. The raw island is props-only and sidebar expansion is separate.

`tagCount` (together with `settings.docTags`) gates the tags section. When
`tags` (the pre-resolved `TagItem[]` list `prepareHomeData` now also returns) is
provided and non-empty, the section renders the tag chips — capped at `tagLimit`
(default 30) with a "…" overflow indicator — plus a "see all tags" nav. When
`tags` is omitted, the section falls back to a single "All Tags" link (the
pre-tag-chips behaviour), so callers that pass only `tagCount` are unaffected.

`/` is never injected by the routes plugin (zfb rejects `/`), so this factory
exists so BOTH the package's `routes/index.tsx` / `routes/locale-index.tsx`
(which prepare the locale-specific nav tree / tag count with their own exact
data calls, then hand them to `HomePageView`) and host pages can render the
same body. **Not an eject target** — it is not registered in the `EJECTABLE`
map and has no `zudo-doc eject` CLI name.

**`heroLink` (optional):** `{ path: string; labelKey: string }` overrides the
default first hero link, which is otherwise `settings.headerNav[0]` +
`t("nav.overview", locale)`. `path` is locale-relative — the view prefixes it
with the locale-URL prefix and resolves it through `withBase`, same as the
default; `labelKey` resolves through `t(labelKey, locale)`.

**Extras precedence:** the resolved extra content is `extras ?? ctx.hostBindings.homeExtras?.({ locale })` —
the `extras` **prop** (an already-rendered value, the host-page path) wins over
the `hostBindings.homeExtras` **renderer** (the injected/bindings path) when
both are supplied. This value-vs-renderer split is intentional, not something
to unify: a host page already has its JSX in hand, while the injected path
only has a locale string at render time and must derive its own content from
it. **The resolved result renders INLINE at the end of the links row**
(`/`-separated from the primary link and/or the GitHub link — SEMVER-relevant
behavior change from the previous standalone-line-below-the-row placement,
#3012). A falsy value (`false`/`true`/`null`/`undefined` — e.g. a caller's own
`extras={cond && <Link />}`) renders no content and no separator.

### `toSidebarClientData(nodes, navigation?)` (`./sidebar`)

Copies validated navigation into `SidebarClientNode[]` and optional
`SidebarClientNavigation`. Both visible nodes and complete navigation roots retain
all current node fields except `description`; unknown fields are omitted.
Occurrence IDs, parents, expansion defaults, local parent and the opaque context
ID are preserved. Inputs are not mutated. Invalid transport values still fail,
even in discarded fields. Server builders and `SidebarNavNode.description` are
unchanged. Native header/sidebar factories use this helper automatically; custom
island hosts can pass its returned object to both SSR and hydration.

### `createHeaderWithDefaults(ctx)` (`./header-with-defaults`) — `sidebarNodes` override (#4219)

`HeaderWithDefaultsProps` accepts an optional `sidebarNodes` prop that overrides
the mobile-drawer tree the factory would otherwise build and pass to
`SidebarToggle`. It is resolved fresh on every render, against that render's
`lang`/`navSection`/`currentVersion` — there is no caching across renders.

```ts
sidebarNodes?:
  | SidebarNavNode[]
  | ((args: {
      lang: string;
      navSection: string | undefined;
      currentVersion: string | undefined;
      buildDefault: () => SidebarNavNode[];
    }) => SidebarNavNode[]);
```

- **Array**: no default tree is built and no version-href remapping is applied.
  Client fields are copied; descriptions and unknown fields are omitted after
  transport validation. Array/object identity is not retained.
- **Callback**: receives the render's resolved `lang`/`navSection`/
  `currentVersion` plus a **lazy** `buildDefault()` — calling it reproduces
  today's default tree (`buildSidebarNodes(lang, navSection, currentVersion)`,
  including its version-href remapping); the default tree is never built
  unless `buildDefault()` is actually called.
- **Omitted**: behavior is unchanged, byte-for-byte, including the empty tree
  the default builder returns when `navSection` is `undefined`.

```tsx
// Array override — a fixed tree, independent of lang/navSection/currentVersion.
<HeaderWithDefaults sidebarNodes={customNodes} />

// Callback override — extend the default tree instead of replacing it.
<HeaderWithDefaults
  sidebarNodes={({ buildDefault, navSection }) =>
    navSection === "guides" ? [...buildDefault(), pinnedNode] : buildDefault()
  }
/>
```

`sidebarNodes` is available on `createHeaderWithDefaults(ctx)` and on
`createChrome(...).HeaderWithDefaults` (which forwards it through). It is
**not** part of `HeaderSlotProps` (`./chrome-bindings`'s `Header` replacement
contract) — a full `Header` replacement via `defineChromeBindings` still owns
its own sidebar-tree data prep and does not receive this prop.

### UI Components

| Subpath | Description |
|---|---|
| `./header` | Header component |
| `./footer` | Footer component |
| `./sidebar` | Sidebar component |
| `./sidebar/types` | Sidebar type definitions |
| `./sidebar-tree` | Sidebar tree component |
| `./sidebar-tree-island` | Sidebar tree client island |
| `./sidebar-toggle-island` | Sidebar toggle client island |
| `./desktop-sidebar-toggle-island` | Desktop sidebar toggle client island |
| `./footer-clearance` | `keepAboveFooter(selector)`: lifts the fixed sidebar and TOC handles above the footer while it is in view |
| `./sidebar-resizer` | Sidebar resizer component |
| `./sidebar-prepaint` | Sidebar prepaint (flash-of-wrong-state prevention) |
| `./sidebar-utils` | Sidebar utility helpers |
| `./sidebar-with-defaults` | Sidebar with preset defaults wired |
| `./toc` | Table of contents component |
| `./desktop-toc-toggle-island` | Desktop TOC toggle client island |
| `./toc-prepaint` | TOC prepaint (flash-of-wrong-state prevention) |
| `./breadcrumb` | Breadcrumb component |
| `./theme` | Theme components |
| `./theme/color-scheme-provider` | Color scheme provider component |
| `./theme-toggle` | Theme toggle component |
| `./head` | `<head>` component |
| `./head-with-defaults` | `<head>` with preset defaults |
| `./header-with-defaults` | Header with preset defaults; `HeaderWithDefaultsProps.sidebarNodes` optionally overrides the mobile-drawer tree — see below |
| `./footer-with-defaults` | Footer with preset defaults |
| `./page-loading` | Page-loading overlay component |
| `./tab-item` | Tab item component |
| `./code-syntax` | Code syntax highlighting component |
| `./code-group` | Code group (tabbed code blocks) component |
| `./content-admonition` | Admonition (note/warning/tip) component |
| `./math-block` | Math block (KaTeX) component |
| `./details` | `<details>` content override component |
| `./icons` | Icon components |
| `./i18n-version` | i18n version switcher component |
| `./body-foot-util` | Body footer utility area |
| `./transitions` | View transitions support |
| `./image-enlarge` | Image enlarge island |
| `./mermaid-enlarge` | Mermaid enlarge island |
| `./ai-chat-modal` | AI chat modal island |
| `./doc-history` | Doc history island |
| `./site-tree-nav-island` | Site tree nav client island |
| `./search-widget` | Search widget component (`SearchWidget`, optional `disableBuiltInShortcut`) |
| `./search-widget-script` | Search widget client script and host commands (`openSearch`, `closeSearch`, `refreshSearch`, `SEARCH_COMMAND_EVENT`) |
| `./inline-version-switcher` | Inline version switcher component |
| `./versions-page` | Versions listing page component |
| `./tag-pages` | Tag index/detail page components |
| `./home-page` | `createHomePageView(ctx)` — home-page (site index) view factory; see below |
| `./home-hero` | `HomeHero(props)` — standalone home hero component; see below |
| `./category-nav` | Category navigation component |
| `./category-tree-nav` | Category tree navigation component |
| `./site-tree-nav` | Site tree navigation component; its `SiteTreeNavDeps.categoryIgnore` and `initiallyCollapsedCategorySlugs` fields are optional (omitted means nothing is hidden or collapsed) |
| `./doc-card-nav` | Server-side selected-document cards: `createDocCardNavWrapper`, `resolveDocCards`, `reportDocCardDiagnostics`, `isCanonicalDocSlug` |
| `./category-list` | Category-driven document listing (cards / two-column list): `createCategoryListWrapper`, `createCategoryListRenderer`, `resolveCategoryList`, `CategoryListView`, `assertValidCategoryListOptions`, and the `CategoryListOptions` types. Registered as the `<CategoryList>` MDX component and the `category-list` `home.sections` type |
| `./html-preview-wrapper` | `HtmlPreviewWrapper`, `HtmlPreviewWrapperInner`, `HtmlPreviewLoading` and the low-level preview components |
| `./design-token-panel-bootstrap` | Design token panel bootstrap wiring |

### HTML preview loading (`./html-preview-wrapper`)

The MDX `HtmlPreview` binding uses `HtmlPreviewWrapper`. Its `loading` prop takes precedence over `htmlPreview.loading` in `zudoDoc()` (or `globalConfig.loading` for direct wrapper callers). The exported `HtmlPreviewLoading` type has three values.

| Mode | Server output | When the iframe loads |
|---|---|---|
| `"eager"` (default) | Complete preview | During page parsing. Controls hydrate when visible. |
| `"visible"` | Reserved space | When the island becomes visible. |
| `"manual"` | Title, Run, optional viewport and source controls, reserved space | Once per Run. Stop removes the frame, including during loading. |

Manual previews reserve the requested positive height or 200px. The source disclosure follows `defaultOpen` independently of playback. Stopping preserves the viewport and disclosure. Navigating away resets the preview. The route locale supplies the playback labels. The optional `labels.run`, `stop`, `ready`, `loading` and `stopped` strings override them individually.

Use `HtmlPreviewWrapperInner` inside an existing island to avoid nesting islands. It supports manual playback directly. Visible scheduling belongs to the outer wrapper. The low-level `HtmlPreview` and `PreviewBase` exports still render their iframes immediately.

### Search widget host control (`./search-widget`, `./search-widget-script`)

`SearchWidget` renders one `<site-search>` element. `disableBuiltInShortcut` (default `false`) sets `data-disable-built-in-shortcut` and skips the document-level Cmd/Ctrl+K listener. The header slot still passes only its seven locale strings; a host that wants the opt-out renders `SearchWidget` itself and passes `base` plus `disableBuiltInShortcut`.

`./search-widget-script` keeps `SEARCH_WIDGET_SCRIPT` and adds:

| Export | Contract |
|---|---|
| `SEARCH_COMMAND_EVENT` | `"zudo-doc:search-command"` |
| `OpenSearchOptions` | `{ refresh?: boolean }` |
| `openSearch(options?)` | Opens the dialog. Refreshes the index unless `refresh` is `false` |
| `closeSearch()` | Closes the dialog |
| `refreshSearch()` | Drops the cached index and fetches `search-index.json` |

The helpers dispatch a `CustomEvent` on `document` and do not read browser globals at import time. The connected widget subscribes while it is connected and removes that listener on disconnect. The first connected `<site-search>` handles the command. `openSearch()` and the visible search button both refetch; `openSearch({ refresh: false })` and the built-in shortcut reuse a cached index (and still load when the cache is empty). The fetch URL stays `${data-base}search-index.json`. A later fetch cannot overwrite a newer one, and a disconnected widget ignores completions that were already in flight.

### Doc Page Assembly

| Subpath | Description |
|---|---|
| `./doc-page-shell` | Full doc page shell component |
| `./doc-page-renderer` | Doc page renderer factory |
| `./doc-page-props` | Doc page props types |
| `./doc-content-header` | Doc content header (title area) |
| `./doc-body-end` | Doc body end area |
| `./doc-body-end-islands` | Package-default body-end islands factory (package-owned routes) |
| `./doc-metainfo-area` | Doc metadata area (dates, author) |
| `./doc-history-area` | Doc history dropdown area |
| `./doc-tags-area` | Doc tags area |
| `./doc-pager` | Prev/next doc pager |
| `./doclayout` | Doc layout shell + slot anchors |

### Navigation & Routing

| Subpath | Description |
|---|---|
| `./nav-indexing` | Navigation indexing utilities |
| `./nav-indexing/types` | Navigation indexing type definitions |
| `./note-tray-index` | Note-tray index MDX component factory |
| `./nav-scope` | Navigation scope context |
| `./nav-data-prep` | Navigation data preparation |
| `./nav-source-cache` | Navigation source cache |
| `./nav-source-docs` | Navigation source for docs collections |
| `./doc-route-paths` | Doc route path builders |
| `./doc-route-entries` | Doc route entry generators — the zfb-typed binding of `./site-schema`'s builder (`props.entry` is zfb's `CollectionEntry`) |
| `./site-schema` | Browser-safe nav / breadcrumb / pager domain — see below |
| `./route-enumerators` | Route enumeration utilities |
| `./locale-merge` | Locale-aware content merging |
| `./tree-nav-shared` | Shared tree navigation primitives |

#### `./site-schema` — the browser-safe site-shape domain (#3395)

Everything needed to answer "what is the shape of this documentation site?" —
which routes exist, how they nest, what the previous/next page is, and what
breadcrumb trail leads to a slug — with none of the rendering, disk access, or
zfb engine coupling the rest of the package carries. A browser bundle, a Worker,
or a non-zfb tool can compute the same answers the SSG build computes.

**Exported functions**

| Export | Contract |
|---|---|
| `createDocRouteEntries(ctx)` | The "which routes exist" builder: an entry with `category_no_page: true` emits NO route; every category with children but no `index.mdx` emits one auto-index route. Generic over the entry shape; its memo is scoped per factory instance |
| `buildNavTree` | Flat doc list → recursive `DocNavNode[]`, including root-index node synthesis |
| `buildBreadcrumbs` | THE blessed breadcrumb contract — the route-time slug-split walk over `DocNavNode` that produces `props.breadcrumbs`. (The component-side `findPath` / `buildBreadcrumbItems` pair stays presentation detail and is deliberately NOT exported) |
| `collectAutoIndexNodes`, `groupSatelliteNodes`, `findNode`, `firstRoutedHref`, `isNavVisible` | Nav-tree walkers and the navigation visibility predicate |
| `resolveDocPrevNext` | Pager resolution, including the "a category's last page has no next" rule and `pagination_prev`/`pagination_next` overrides |
| `flattenTree`, `flattenSubtree`, `rewriteNavHref`, `remapNavChildHrefs` | Pre-order flattening and versioned-href remapping |
| `getCategoryOrder`, `getNavSectionForSlug`, `getNavSubtree` | `headerNav` `categoryMatch` scoping |
| `buildSidebarTree` | The underlying framework-agnostic tree builder |
| `extractHeadings` | MDX body → TOC `HeadingItem[]` |
| `schemaVersion` | Contract version (currently `1`) so consumers can fail closed on a change |

**Exported types** — `DocNavNode`, `AutoIndexNode`, `DocPageFrontmatter`,
`DocPageBaseProps` / `DocPageEntryProps` / `DocPageAutoIndexProps`,
`DocRouteEntry`, `BuildDocRouteEntriesArgs`, `DocRouteEntriesContext`,
`DocRouteEntriesAPI`, `NavSourceDocs`, `BreadcrumbItem`, `HeadingItem`,
`SidebarNode`, `CategoryMeta`, `SidebarFrontmatter`, `CollectionEntryLike`,
`DocEntryLike`, `PaginationOverrides`, `BuildHref`,
`NavScopeNode`, `NavScopeHeaderNavItem`.

`NavSourceDocs` + `DocNavNode` are the nav-manifest types. Every props/route
type is generic over the entry shape and defaults to the structural
`DocEntryLike`; `./doc-page-props` and `./doc-route-entries` re-bind them to
zfb's `EntryMeta`. The rendered entry branch (`DocPageEntryProps`) adds the
`prepared` document (`PreparedEntry`, whose `Content` renders the body) and its
TOC `headings`.

**Browser-safety contract, and the three guards that hold it.** Nothing
reachable from this subpath — through the bundled JS graph OR the transitive
`.d.ts` graph — may be a `node:*` builtin, `preact`, a `.css` file, a
`virtual:` module, or an `@takazudo/zfb*` package.

1. `src/__tests__/site-schema.test.ts` bundles the barrel with esbuild
   `platform: "neutral"`, records every specifier at resolve time, and walks the
   emitted declaration graph for the same violations.
2. `scripts/check-site-schema.mjs` repeats the bundle check against the built
   `dist/site-schema/index.js` in the `prepack` chain, so a publish cannot ship a
   graph the source-level guard would have rejected.
3. The `package.json#exports` keyset snapshot in
   `src/__tests__/public-api-snapshot.test.ts`.

### Package-Owned Routes (A2)

| Subpath | Description |
|---|---|
| `./routes/index` | Root index route |
| `./routes/404` | 404 route |
| `./routes/files-path` | Asset viewer catch-all route (enabled by `assetViewer`) |
| `./routes/sitemap.xml` | Sitemap XML route |
| `./routes/robots.txt` | Robots.txt route |
| `./routes/docs-slug` | Docs slug route |
| `./routes/docs-versions` | Docs versions route |
| `./routes/docs-tags-index` | Docs tags index route |
| `./routes/docs-tags-tag` | Docs tags tag detail route |
| `./routes/api-ai-chat` | AI chat API route |
| `./routes/mcp` | Read-only MCP endpoint at `<base>/mcp` (enabled by `mcp`) |
| `./routes/mcp-server-card` | MCP Server Card at `<base>/mcp/server-card` (enabled by `mcp`) |
| `./routes/ai-catalog` | AI Catalog at `/.well-known/ai-catalog.json` (enabled by `mcp` at a root `base`) |
| `./routes/locale-404` | Localized error document route |
| `./routes/locale-index` | Locale index route |
| `./routes/locale-docs-slug` | Locale docs slug route |
| `./routes/locale-docs-versions` | Locale docs versions route |
| `./routes/locale-docs-tags-index` | Locale docs tags index route |
| `./routes/locale-docs-tags-tag` | Locale docs tags tag detail route |
| `./routes/v-docs-slug` | Versioned docs slug route |
| `./routes/v-locale-docs-slug` | Versioned locale docs slug route |

### Plugins (zfb integration plugins)

| Subpath | Description |
|---|---|
| `./plugins/doc-history` | Doc history zfb plugin |
| `./plugins/img-src-check` | Post-build validation of site-absolute raw image sources; accepts `base` and `onBroken` options |
| `./plugins/llms-txt` | llms.txt generation zfb plugin |
| `./plugins/search-index` | Search index zfb plugin |
| `./plugins/doc-sources` | Document sources zfb plugin: bakes files outside `docsDir` (Claude Code / Codex presets and custom mappings) into documentation routes; always registered by `zudoDocPreset()` |
| `./plugins/routes` | Package-owned route injection zfb plugin. Registers the serializable route context, route-only asset bodies, and host chrome bindings virtual modules, then injects the enabled doc and asset route catalog |

### Utilities

| Subpath | Description |
|---|---|
| `./asset-page` | `createAssetPageView(ctx)` and the SSR asset-viewer components for code, image, video, PDF, and download-only files. zfb-bound (needs a `ChromeContext`) — the plain-prop `./asset-page/*` subpaths below render the same body without one. |
| `./asset-page/body` | `AssetPageBody` + `resolveAssetPageLabels()` + `renderAssetDetailsPrepaintScript()` — the zfb-free asset-viewer page body (zudolab/zudo-doc#4221). Plain props only, no `ChromeContext`/`@takazudo/zfb*`; does NOT provide `DocLayout` — the caller owns the outer page shell (including the `.zd-content` wrapper). `AssetPageBody` already embeds the `./asset-page/script` bootstrap and composes the `./asset-page/components` leaves internally, so this one import is enough to render a full page body. |
| `./asset-page/components` | The leaf presentational components `AssetPageBody` composes (`AssetHeader`, `AssetActions`, `AssetDetails`, `AssetImageStage`, `AssetVideoStage`, `AssetPdfStage`, `AssetDownloadPanel`, `AssetCodeBody`, `AssetLinkedFrom`, `AssetBodyLayout`, …) — zfb-free, importable individually to compose a custom layout. |
| `./asset-page/script` | `ASSET_PAGE_SCRIPT` (inline bootstrap) and `ASSET_DETAILS_PREPAINT_SCRIPT` / `ASSET_DETAILS_STORAGE_KEY` / `ASSET_DETAILS_HIDDEN_ATTR` (head pre-paint script + its storage key/attribute) — zfb-free string constants. |
| `./asset-path` | Browser-safe canonical asset path validation, segment-wise URL encoding/decoding, viewer/raw href builders, asset-viewer settings validation, and the dependency-free asset exclude-glob matcher. |
| `./asset-index-page` | `createAssetIndexPageView(ctx)` and the SSR asset directory index page. zfb-bound (needs a `ChromeContext`) — the plain-prop `./asset-index-page/*` subpaths below render the same body without one. |
| `./asset-index-page/body` | `AssetIndexPageBody` + `resolveAssetIndexPageLabels()` + `AssetTree` + `iconFor()` — the zfb-free asset index page body (zudolab/zudo-doc#4223). Plain props only, no `ChromeContext`/`@takazudo/zfb*`; does NOT provide `DocLayout` — the caller owns the outer page shell. `AssetIndexPageBody` already embeds the `./asset-index-page/script` bootstrap and the `./asset-index-page/tree` builder internally, so this one import is enough to render a full page body. |
| `./asset-index-page/tree` | Pure, zfb-free asset directory tree builder: `buildAssetTree()`, `AssetTreeNode`, `basename()`, `folderCount()`, `countLabel()`, `freezeTree()`. |
| `./asset-index-page/script` | `ASSET_INDEX_PAGE_SCRIPT` — inline bootstrap for the index page's expand/collapse-all disclosure controls. zfb-free string constant. |
| `./content` | MDX content rendering utilities |
| `./mdx-components` | MDX component map |
| `./metainfo` | Page metainfo utilities |
| `./url-normalizer` | URL normalization utilities |
| `./url-helpers` | URL building helpers |
| `./color-scheme-utils` | Color scheme utilities |
| `./render-markdown` | Safe markdown→HTML renderer |
| `./slug` | Canonical slug utilities |
| `./smart-break` | Smart line break utilities |
| `./use-modal-dialog` | `modalDialog(scope, options)` setup helper plus `ModalDialogOptions` and `ModalDialogResult` types |
| `./island-types` | Shared island prop types |
| `./robots` | Robots.txt generation utilities (`renderRobots`, `renderContentSignal`, `CONTENT_SIGNAL_KEYS`) |
| `./tags-audit` | Tag audit utilities |
| `./tag-helpers` | The tag ID contract: `TAG_ID_PATTERN` (`^[a-z0-9]+(?:-[a-z0-9]+)*$`), `isValidTagId`, `tagVocabularyProblems` / `assertValidTagVocabulary`, `createTagResolver({ vocabulary, governance })` (`resolve`, `resolvePageTags`, `label(id, locale)`, `description`, `group`, `entries`), `tagPagePath` / `tagIndexPath`, `compareTagViews`, and the `ResolvedTag` / `TagView` / `TagResolver` types. IDs are identity and URL segments; labels are presentation only. Tag pages, the footer taglist, page chips and the home tag list all read the route context's resolver (`ctx.tags`, `ctx.tagView`), so no chrome binding carries tag data. |
| `./github-helpers` | GitHub autolink helpers |
| `./compose-meta-title` | Meta title composition utilities |
| `./frontmatter-preview-data` | Frontmatter preview data extraction |
| `./frontmatter` | Frontmatter splitter (`matter()`) over the `yaml` package |
| `./extract-headings` | Heading extraction utilities |
| `./mcp` | `createMcpHandler()` for the read-only MCP endpoint, the discovery builders `buildMcpServerCard()` / `buildAiCatalog()`, `respondWithDiscoveryDocument()`, the discovery URL helpers and media-type constants. Requires the optional `@modelcontextprotocol/sdk` peer |

### Package Defaults (epic #2651, S4 #2654)

Overridable default data/builder modules, each moved from a `create-zudo-doc`-scaffolded
`src/config/*` singleton into the package. Node-free; `zudoDoc()` (#2657) merges a
project's `ZudoDocConfig` override over each default before threading it into
`zudoDocPreset()`.

| Subpath | Description |
|---|---|
| `./i18n-defaults` | `defaultTranslations` — the default UI-string translation table (`en`/`ja`/`de`, matches `PresetTranslations`) |
| `./color-schemes-defaults` | `defaultColorSchemes` — the default `Default Light` / `Default Dark` `{ ramps, map }` color schemes (`ColorScheme` from `./color-scheme-utils`) |
| `./docs-schema` | `buildDocsSchema(opts?)` — the default governance-aware docs-frontmatter zod schema builder; parameterized by `{ tagGovernance?, tagVocabulary? }`, never imports host singletons |
| `./z-index-defaults` | `defaultZIndexTiers` — the default 13-tier z-index scale (`content`=0 … `drag`=90) |
| `./frontmatter-preview-defaults` | `defaultFrontmatterPreviewIgnoreKeys` — the default frontmatter-preview ignore-key list (mirrors the default docs schema's field set) |
| `./directive-vocabulary-defaults` | `defaultDirectiveVocabulary` — the canonical seven MDX directives (`note`/`tip`/`info`/`warning`/`danger`/`caution`/`details`) |

### CSS Artifacts

| Subpath | Description |
|---|---|
| `./theme.css` | Default theme tokens and project-agnostic base rules |
| `./content.css` | `.zd-content` typography stylesheet (single source of truth) |
| `./wind.json` | Generated strict wind candidate manifest for package classes |
| `./page-loading.css` | Page-loading overlay stylesheet |
| `./features.css` | Feature CSS (code blocks, dual-theme, KaTeX, etc.) |
| `./compiled.css` | Browser-ready compiled package stylesheet |

### 6.0 consumer-facing type contract

The package uses the JSX and component types exported by zfb. These imports are
the supported public dialect for slots, component callbacks and intrinsic
element props:

```ts
import type { Child, Component, Description } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";

type ButtonProps = JSX.IntrinsicElements["button"];
type CustomRenderer = Component<{ label: string }>;
```

Use `Child` for component returns and render slots, `Description` when a value
specifically represents a zfb element description, and `Component<P>` for
component callbacks. Header right component registrations use
`Component<HeaderRightComponentProps>`. `BreadcrumbSlotProps.rightSlot` accepts
`Child`. The root `@takazudo/zudo-doc` export is type-only; import runtime
values from their topic subpaths.

`FrontmatterCellRenderer` remains the public domain name for a
`Component<FrontmatterCellRendererProps>`. `ThemePackDialogComponent` remains
the public domain name for `Component<ThemePackDialogProps>`; its `open` prop
is a `ReadonlySignal<boolean>` used only within the dialog's component tree.
`FrontmatterCellRenderer` is available from `./metainfo` and the root type
barrel; `ThemePackDialogComponent` is available from the root type barrel.
`EnlargeDialogProps` retains its name, uses `class`, and its `style` type is
`typeof ENLARGE_DIALOG_STYLE`. On the current 5.2.2 target the exported constant
is the literal object `{ position: "fixed", inset: 0, margin: "auto" }`; the old
3.x plan to change it to a string was superseded by native style support.

The modal helper keeps its existing subpath and exports this setup-only API:

```ts
import type { Listener, ReadonlySignal, Ref, Scope } from "@takazudo/zfb/zudo-react";

interface ModalDialogOptions {
  isOpen: ReadonlySignal<boolean>;
  onClose: () => void;
  navigateEvent?: string;
  backdropClickClose?: boolean;
  manageFocus?: boolean;
  restoreFocusOnly?: boolean;
  returnFocusRef?: Ref<HTMLElement>;
}

interface ModalDialogResult {
  dialogRef: Ref<HTMLDialogElement>;
  handleBackdropClick: Listener<Event>;
}

declare function modalDialog(scope: Scope, options: ModalDialogOptions): ModalDialogResult;
```

Import the helper and its types from the existing subpath:

```ts
import { modalDialog } from "@takazudo/zudo-doc/use-modal-dialog";
import type { ModalDialogOptions, ModalDialogResult } from "@takazudo/zudo-doc/use-modal-dialog";
```

The former `useModalDialog` name is removed. `ThemeToggle` keeps its existing
props; no Preact `VNode`/`ReactNode` types or React/Preact compatibility path
aliases are part of the 6.0 type surface.

---

## 2. `zudoDocPreset()` — Preset Options

Exported from `./preset`. Consumer projects call `zudoDocPreset({ settings, buildDocsSchema, directiveVocabulary })` and spread the result into `defineConfig(...)`.

`PresetSettings` is the full `Settings` interface (they are the same type). The `settings` object must conform to `Settings` from `./settings`.

### `Settings` — All Public Fields

These fields are the stable contract. The snapshot guard locks this set.

| Field | Type | Description |
|---|---|---|
| `colorScheme` | `string` | Color scheme identifier (references a scheme in the project's color-schemes config) |
| `colorMode` | `ColorModeConfig \| false` | Light/dark mode config, or `false` to disable |
| `siteName` | `string` | Site name used in `<title>` and OG tags |
| `siteDescription` | `string` | Default site description |
| `favicon?` | `string \| FaviconConfig \| false` | `<link rel="icon">` set. Omitted emits the four-file convention (`/favicon.svg`, `/favicon.ico`, `/favicon-32x32.png`, `/favicon-16x16.png`); `"auto"` emits one inline SVG data-URL icon seeded by `siteName`; any other string emits a single link with `type` inferred from the extension; a `FaviconConfig` (`{ svg?, png32?, png16?, ico? }`) emits only the slots it supplies, always in `svg → ico → png32 → png16` order; `false` emits none. The empty string `""` — top-level or in any `FaviconConfig` slot — throws a `TypeError` at config resolution (an empty `href` resolves to the current document per the HTML spec); an empty object `{}` is unaffected and emits nothing. |
| `headerBrand?` | `false \| HeaderBrandConfig` | Header brand icon (`{ icon: string }`) rendered first inside the existing `a[data-header-logo]` anchor as a decorative (`aria-hidden`) `currentColor` CSS mask; the anchor's classes, `href`, `title` and accessible name are unchanged. An `icon` starting with `/` goes through `withBase()`; anything else (`data:`, `https://…`) is used verbatim. Default `false` (site name only). `true`, arrays, other non-objects, or a missing/non-string/empty `icon` throw a `TypeError` at config resolution. When set, a theme pack's `[data-header-logo]::before` emblem is suppressed so the logo is not doubled. |
| `base` | `string` | Base URL path prefix |
| `trailingSlash` | `boolean` | Whether to add trailing slashes to URLs |
| `minifyHtml?` | `boolean` | Minify production HTML output from `zfb build`; defaults to `true` when omitted |
| `docsDir` | `string` | Path to English docs content directory |
| `entryDocSlug` | `string` | Route slug (no leading/trailing slashes, e.g. `"getting-started"` or `"overview/getting-started"`) of the doc page the versions page links to as "latest docs" / each past version's docs entry point. Not validated at runtime. |
| `defaultLocale` | `string` | Default locale code (e.g. `"en"`) |
| `locales` | `Record<string, LocaleConfig>` | Non-default locale configuration map; see `LocaleConfig` below |
| `mermaid` | `boolean` | Enable Mermaid diagram rendering |
| `transclude` | `boolean` | Enable `:::include` transclusion of other Markdown/MDX files; defaults to `false` |
| `noindex` | `boolean` | Set `noindex` on all pages |
| `contentSignals?` | `ContentSignalsConfig \| false` | [Content Signals](https://contentsignals.org) published as a `Content-Signal:` line in the `robots.txt` `User-agent: *` group, kept when `noindex` is set. `ContentSignalsConfig` is `{ search?, aiInput?, aiTrain? }`; each boolean renders as `search`, `ai-input` or `ai-train` `=yes`/`=no`, and an omitted key declares nothing. `false` (the default) or `{}` publishes no line. A non-object, an unknown key or a non-boolean value throws a `TypeError` at config resolution. |
| `editUrl` | `string \| false` | Base URL for "Edit this page" links |
| `githubUrl` | `string \| false` | GitHub repo URL for the GitHub link |
| `siteUrl` | `string` | Canonical site URL (for sitemap, OG) |
| `metaTags` | `MetaTagsConfig` | `<meta>` tag configuration |
| `head?` | `SiteHeadConfig` | Site-wide `<head>` extras injected into every page. Supports `preconnect`, `preload`, `stylesheets`, `alternateLinks`, and `meta` descriptors. Stylesheet entries accept `async: true` for non-render-blocking loading via the `media="print" + onload` pattern with a `<noscript>` fallback. Absent (the default) emits nothing — byte-identical to the pre-2.0.1 baseline. |
| `sitemap` | `boolean` | Enable sitemap generation |
| `docMetainfo` | `boolean` | Enable doc metadata area (Created/Updated/Author) |
| `docMetainfoFields` | `Array<"created" \| "updated" \| "author">` | Metadata fields to show; defaults to all three. `[]` renders nothing; `["updated"]` shows Updated even when its formatted date equals Created. |
| `docTags` | `boolean` | Enable doc tags display |
| `tagPlacement` | `TagPlacement` | Tag display position: `"after-title"` or `"before-pager"` |
| `tagGovernance` | `TagGovernanceMode` | Tag vocabulary enforcement: `"off"`, `"warn"`, or `"strict"` |
| `tagVocabulary` | `boolean` | Enable tag vocabulary |
| `llmsTxt` | `boolean` | Enable llms.txt generation |
| `agentExport?` | `boolean` | Generate the package-owned static agent documentation feed; defaults to `false` |
| `copyMarkdown?` | `boolean` | Show Copy Markdown on docs with an eligible export by default. Boolean frontmatter `copy_markdown` overrides it. Defaults to `true` and only affects the UI. |
| `mcp?` | `boolean` | Enable the stateless read-only MCP endpoint; requires `agentExport: true` and defaults to `false` |
| `math` | `boolean` | Enable KaTeX math rendering. Requires optional `katex` (`^0.18.2 || ^0.19.0`) and its local CSS; math-disabled builds succeed without it, but rendering a `<MathBlock>` throws during SSR/build |
| `cjkFriendly` | `boolean` | Enable CJK-friendly typography |
| `onBrokenMarkdownLinks` | `"warn" \| "error" \| "ignore"` | Severity for broken markdown links and site-absolute raw `<img src>` references: `warn` reports, `error` fails the build, and `ignore` skips checking. `srcset` is not checked. |
| `aiAssistant` | `boolean` | Enable AI chat assistant |
| `aiChatDemoMode` | `boolean` | Enable AI chat demo mode (no real API calls) |
| `aiChatAllowedOrigins` | `string[]` | Allowed origins for AI chat CORS |
| `aiChatGlobalDailyLimit` | `number \| false` | Exact Anthropic fetch-admission cap per UTC day; `false` disables the exact cap |
| `designTokenPanel` | `boolean` | Mount the package's own design token panel island |
| `bundleZdtp` | `boolean` | Bundle `@takazudo/zdtp` into the build. Default follows `designTokenPanel` (`bundleZdtp ?? designTokenPanel`). The chrome graph imports `@takazudo/zudo-doc/zdtp-loader-gate`, which does not import zdtp. `true` makes `zudoDoc()` register `@takazudo/zudo-doc/plugins/zdtp-loader`, replacing that gate with `@takazudo/zudo-doc/zdtp-loader`, including when `designTokenPanel` is false for a host-mounted panel. `false` with `designTokenPanel: true` throws at config resolution. A config that ends in `plugins: []` keeps the gate; include the zdtp-loader plugin when bundling is required. The same gate shape covers `diff` (`docHistory`) and `katex` (`math`). |
| `tocMinDepth` | `number` | Minimum heading depth for TOC |
| `tocMaxDepth` | `number` | Maximum heading depth for TOC |
| `sidebarResizer` | `boolean` | Enable sidebar resizer handle |
| `sidebarToggle` | `boolean` | Enable sidebar mobile toggle |
| `tocToggle` | `boolean` | Enable the desktop TOC collapse toggle |
| `reserveTocSpace?` | `boolean` | Reserve the desktop TOC column on docs with no eligible headings. Defaults to `true` when omitted, including existing configs that do not declare the field. Boolean frontmatter `reserve_toc_space` overrides it in either direction (`page.reserve_toc_space ?? reserveTocSpace ?? true`). The reservation is geometry only (no TOC landmark, list, title, mobile disclosure, or toggle). A real TOC still renders when this is `false`. `hide_toc: true` and `standalone: true` suppress the TOC and the reserved column. `wide` is independent. A custom `Toc` slot is not given a second rail. With `tocToggle` enabled, collapsing the TOC also releases the empty column; with `tocToggle` disabled, stored reader state does not apply. |
| `imageEnlarge` | `boolean` | Enable image enlarge on click |
| `dynamicPageTransition` | `boolean` | Enable client-side navigation on package pages (default `false`) |
| `clientRouterFallback?` | `"animate" \| "swap" \| "none"` | Behavior without native view transitions. Omit to use the router default (`"animate"`). This option alone leaves routing disabled. |
| `frontmatterPreview` | `FrontmatterPreviewConfig \| false` | Frontmatter preview panel config |
| `docHistory` | `boolean` | Enable git-based doc metadata generation and, unless `docHistoryUi` is false, the history dropdown. The dropdown's Compare view requires the optional peer `diff`; the build does not |
| `docHistoryUi` | `boolean` | Enable the doc history dropdown UI, history JSON, and dev proxy while retaining the preBuild dates manifest; defaults to `true`. When `false`, `DOC_HISTORY_SKIP_POSTBUILD` is redundant and a host's separate CI `build-history` job should be removed. |
| `assetViewerIndexing` | `AssetViewerIndexingConfig \| false` | Independently opt in generated asset-viewer pages to search, llms.txt, or sitemap output; defaults to `false`, and omitted subkeys are off |
| `bodyFootUtilArea` | `BodyFootUtilAreaConfig \| false` | Body footer utility area config |
| `htmlPreview` | `HtmlPreviewConfig \| undefined` | Global preview `head`, `css`, `js` and optional `loading` mode |
| `versions` | `VersionConfig[] \| false` | Multi-version config |
| `docSources` | `DocSourceEntry[]` | Document sources baked into `/docs/<mount>/<section>/…` (default `[]`). Preset entry: `{ id, preset: "claude-code" \| "codex", root, scanRoot?, mount? }`. Custom entry: `{ id, title, mount?, mappings: [{ id, root, include, exclude?, to?, format: "markdown" \| "code" \| "skill", missing?: "error" \| "skip", assets?: { include, exclude? } }] }`. Private to the build: never serialized into route context or browser payloads. Development regeneration: `zudo-doc sources watch`. |
| `defaultLocaleOnlyPrefixes` | `string[]` | URL prefixes that only render for the default locale |
| `footer` | `FooterConfig \| false` | Footer config |
| `headerNav` | `HeaderNavItem[]` | Header navigation items. Each item (and child) accepts `versioned?: boolean` (default `true`) — set `false` to suppress the `/v/{version}` prefix for a target that has no versioned counterpart. |
| `headerRightItems` | `HeaderRightItem[]` | Header right side items |
| `packageOwnedRoutes?` | `boolean` | Package-owned route injection seam. Default `true` (#2404). See ADR `docs/adr/route-injection-seam.md`. |
| `chromeBindingsModule?` | `string` | Project-root-relative path (e.g. `"./src/chrome-bindings.tsx"`) to a host module with a **named export `chromeBindings`**, built with `defineChromeBindings` (from `./chrome-bindings`) and typed `ChromeHostBindings` (type from `./factory-context`). Only consumed under `packageOwnedRoutes`: the routes plugin re-exports the module through `virtual:zudo-doc-chrome-bindings` so the injected chrome shim spreads real host bindings into `createChrome(...)`. Absent → byte-identical stub-defaults behavior; explicitly empty string → the build fails loudly at plugin setup; present but file missing → the build fails at plugin setup, naming the resolved absolute path. SSR-presentational only — client islands inside the module are not guaranteed to register on injected routes. See ADR `docs/adr/route-injection-seam.md` ("Host-callables channel — chromeBindingsModule"). |
| `themePack?` | `string` | Active theme-pack slug. Default `"default"` (the stock look — no pack stylesheet loaded). Must be a member of the resolved `themePacks` list; an unknown slug fails the build loudly at plugin setup. See ADR `docs/adr/theme-packs.md`. |
| `themePackSwitcher?` | `boolean` | Mount the bottom-right theme-pack switcher flyout (and its browse-all dialog). Default `false`. |
| `themePacks?` | `string[]` | Enabled theme-pack slugs, in switcher order. Default `undefined` (every bundled pack, `"default"` first then alphabetical). An explicit list is authoritative — may omit `"default"`, reorder freely; duplicate/unknown slugs fail the build loudly. |

### `LocaleConfig`

Each entry in `settings.locales` configures a non-default locale:

| Field | Type | Description |
|---|---|---|
| `label` | `string` | Display label in the language switcher |
| `dir` | `string` | Content directory for this locale |
| `description?` | `string` | Optional home page hero description. When omitted, falls back to `settings.siteDescription`; `""` intentionally leaves the description blank. |
| `ogImage?` | `string \| false` | `og:image` / `twitter:image` path for every page of this locale (root-absolute, base-prefixed). Overrides `metaTags.ogImage`; `false` disables the image. A page's `og_image` frontmatter wins. Validated by `assertValidLocaleOgImages`. |

`settings.locales` contains only non-default locales. The default locale always uses `settings.siteDescription` and has no locale-specific override.

Current limitations: `description` affects only the home page hero. `llms.txt` still uses the global `siteDescription` for every locale, and home pages still emit no `<meta name="description">`.

---

## 3. Wind Tokens and CSS Custom Properties

The package's `theme.css` defines the default CSS variables in `:root`.
`zudoDoc()` supplies `wind.tokens` mapping utility names to those variables and
registers `@takazudo/zudo-doc/wind.json`. Override variable values in `:root`
after the package imports, or deep-merge utility mappings through
`zudoDoc({ wind: { tokens: { colors: { accent: "var(--brand-accent)" } } } })`.
Reset is selected in `wind.reset`; `wind: false` disables generation. Remove
Tailwind directives and the retired `safelist.css`/`theme-no-reset.css` imports.
The retained public CSS exports are `theme.css`, `content.css`,
`page-loading.css`, `features.css`, and `compiled.css`.

**Guards:** `pnpm lint:tokens`, `pnpm check:package-wind-manifest`, native Wind
audit, emitted-rule tests and computed-style/browser evidence.

### Color Tokens

| Token group | Description |
|---|---|
| `--color-bg`, `--color-fg` | Base background and foreground |
| `--color-sel-bg`, `--color-sel-fg` | Selection colors |
| `--color-surface`, `--color-muted` | UI surface colors |
| `--color-accent`, `--color-accent-hover` | Accent / interactive |
| `--color-code-bg`, `--color-code-fg` | Code block colors |
| `--color-success`, `--color-danger`, `--color-warning`, `--color-info` | Semantic status colors |
| `--color-overlay` | Overlay/backdrop (theme-independent, always dark) |
| `--color-page-loading-overlay` | Page-loading overlay scrim (decoupled from lightbox) |
| `--color-page-loading-spinner` | Page-loading spinner ring. **Optional, and intentionally undefined** — the stylesheet's own `#fff` fallback pins the ring light because the scrim is theme-independent. Only set it (in step with `--color-page-loading-overlay`) if you retone the scrim; a scheme-flipping value such as `--color-fg` drops the ring to 3.02:1 in a light scheme |
| `--color-image-overlay-bg`, `--color-image-overlay-fg` | Image enlarge overlay |
| `--color-chat-user-bg`, `--color-chat-user-text` | AI chat user message |
| `--color-chat-assistant-bg`, `--color-chat-assistant-text` | AI chat assistant message |
| `--color-matched-keyword-bg`, `--color-matched-keyword-fg` | Search keyword highlight |
| `--color-zd-*` | Namespaced semantic aliases mirroring the 23 bare package color aliases; use these from embedder-owned components to avoid bare-token collisions. |

### Spacing Tokens

| Token group | Description |
|---|---|
| `--spacing-hsp-2xs`–`--spacing-hsp-2xl` | Horizontal spacing scale (2px–32px) |
| `--spacing-vsp-3xs`–`--spacing-vsp-2xl` | Vertical spacing scale (4px–56px) |
| `--spacing-icon-xs`–`--spacing-icon-lg` | Icon size scale (12px–24px) |
| `--spacing-image-overlay-inset` | Overlay button corner inset |

### Text (Typography) Tokens

| Token | Maps to | Description |
|---|---|---|
| `--text-micro` | 12px | Compact panel labels |
| `--text-caption` | 14px | Labels, timestamps |
| `--text-small` | 16px | Secondary text, nav items |
| `--text-body` | 19.2px | Paragraphs, default |
| `--text-title` | 22.4px | Card titles, section labels |
| `--text-heading` | 48px | Page headings |
| `--text-display` | 60px | Hero text |

### Font Tokens

| Token | Value | Description |
|---|---|---|
| `--font-sans` | `system-ui, sans-serif` | Sans-serif stack |
| `--font-mono` | `ui-monospace, monospace` | Monospace stack |
| `--font-weight-normal` | 400 | Normal weight |
| `--font-weight-medium` | 500 | Medium weight |
| `--font-weight-semibold` | 600 | Semibold weight |
| `--font-weight-bold` | 700 | Bold weight |

### Leading (Line Height) Tokens

| Token | Value |
|---|---|
| `--leading-tight` | 1.25 |
| `--leading-snug` | 1.375 |
| `--leading-normal` | 1.5 |
| `--leading-relaxed` | 1.625 |

### Radius Tokens

| Token | Value | Description |
|---|---|---|
| `--radius-DEFAULT` | 0.25rem (4px) | Default border radius |
| `--radius-lg` | 0.5rem (8px) | Large border radius |
| `--radius-full` | 9999px | Full (pill/circle) |

---

## 4. `doclayout` Slot Anchors (16)

Defined in `packages/zudo-doc/src/doclayout/anchors.ts` and exported via `./doclayout`. The scaffold tool (`create-zudo-doc`) injects these anchors into the generated doc-layout file.

**Authoritative drift guard:** `pnpm check:template-drift` verifies parity between `DOC_LAYOUT_ANCHORS` and the scaffolded doc-layout.

| Anchor ID | Kind | Comment format |
|---|---|---|
| `imports` | frontmatter | `// @slot:doc-layout:imports` |
| `frontmatter` | frontmatter | `// @slot:doc-layout:frontmatter` |
| `head-scripts` | body | `<!-- @slot:doc-layout:head-scripts -->` |
| `head-links` | body | `<!-- @slot:doc-layout:head-links -->` |
| `header-call:start` | body | `<!-- @slot:doc-layout:header-call:start -->` |
| `header-call:end` | body | `<!-- @slot:doc-layout:header-call:end -->` |
| `after-sidebar` | body | `<!-- @slot:doc-layout:after-sidebar -->` |
| `content-wrapper:start` | body | `<!-- @slot:doc-layout:content-wrapper:start -->` |
| `content-wrapper:end` | body | `<!-- @slot:doc-layout:content-wrapper:end -->` |
| `breadcrumb:start` | body | `<!-- @slot:doc-layout:breadcrumb:start -->` |
| `breadcrumb:end` | body | `<!-- @slot:doc-layout:breadcrumb:end -->` |
| `after-breadcrumb` | body | `<!-- @slot:doc-layout:after-breadcrumb -->` |
| `after-content` | body | `<!-- @slot:doc-layout:after-content -->` |
| `footer` | body | `<!-- @slot:doc-layout:footer -->` |
| `body-end-components` | body | `<!-- @slot:doc-layout:body-end-components -->` |
| `body-end-scripts` | body | `<!-- @slot:doc-layout:body-end-scripts -->` |

---

## 5. Ejectable Component List (19)

The eject surface exposed by `zudo-doc eject <component>`. Defined in `packages/zudo-doc/src/eject/index.ts` (exported as `@takazudo/zudo-doc/eject`; `EJECTABLE` map). Source files are shipped in the package's `eject/` directory.

**Snapshot guard:** `packages/zudo-doc/src/__tests__/ejectable-snapshot.test.ts` locks the list.

| CLI name | Package subpath | Default local destination |
|---|---|---|
| `asset-components` | `@takazudo/zudo-doc/asset-components` | `src/components/zudo-doc/asset-components` |
| `header` | `@takazudo/zudo-doc/header` | `src/components/zudo-doc/header` |
| `footer` | `@takazudo/zudo-doc/footer` | `src/components/zudo-doc/footer` |
| `breadcrumb` | `@takazudo/zudo-doc/breadcrumb` | `src/components/zudo-doc/breadcrumb` |
| `toc` | `@takazudo/zudo-doc/toc` | `src/components/zudo-doc/toc` |
| `sidebar` | `@takazudo/zudo-doc/sidebar` | `src/components/zudo-doc/sidebar` |
| `theme-toggle` | `@takazudo/zudo-doc/theme-toggle` | `src/components/zudo-doc/theme-toggle` |
| `page-loading` | `@takazudo/zudo-doc/page-loading` | `src/components/zudo-doc/page-loading` |
| `tab-item` | `@takazudo/zudo-doc/tab-item` | `src/components/zudo-doc/tab-item` |
| `doc-pager` | `@takazudo/zudo-doc/doc-pager` | `src/components/zudo-doc/doc-pager` |
| `content-admonition` | `@takazudo/zudo-doc/content-admonition` | `src/components/zudo-doc/content-admonition` |
| `code-group` | `@takazudo/zudo-doc/code-group` | `src/components/zudo-doc/code-group` |
| `details` | `@takazudo/zudo-doc/details` | `src/components/zudo-doc/details` |
| `sidebar-tree-island` | `@takazudo/zudo-doc/sidebar-tree-island` | `src/components/zudo-doc/sidebar-tree-island` |
| `sidebar-toggle-island` | `@takazudo/zudo-doc/sidebar-toggle-island` | `src/components/zudo-doc/sidebar-toggle-island` |
| `desktop-sidebar-toggle-island` | `@takazudo/zudo-doc/desktop-sidebar-toggle-island` | `src/components/zudo-doc/desktop-sidebar-toggle-island` |
| `image-enlarge` | `@takazudo/zudo-doc/image-enlarge` | `src/components/zudo-doc/image-enlarge` |
| `doc-history` | `@takazudo/zudo-doc/doc-history` | `src/components/zudo-doc/doc-history` |
| `site-tree-nav-island` | `@takazudo/zudo-doc/site-tree-nav-island` | `src/components/zudo-doc/site-tree-nav-island` |

### Ejected header frozen-script regeneration

The `header` payload includes `gen-nav-overflow-script.mjs` beside the editable
TypeScript sources. Editing `nav-active.ts` or `nav-class-tokens.ts` requires a
regeneration so the server-rendered classes and the client-router repaint stay
in lockstep:

```sh
node ./src/components/zudo-doc/header/gen-nav-overflow-script.mjs
```

Commit the rewritten `nav-overflow-generated-script.ts` with the customization.
The generator deliberately gets the current-path prelude and after-navigation
event from the installed `@takazudo/zudo-doc` package, while the active-match
functions and class tokens come from the local ejected files. It resolves its
`esbuild` transformer through the package's own dependency graph; the project
does not need to install a separate generator tool. The output remains a frozen
plain string, so its inline-script bytes and CSP hash do not depend on the
consumer bundler.

---

## Migration Notes

### 2.0 — page-chrome factories take a single `ChromeContext`

Every public page-chrome factory now takes the unified `ChromeContext` (from `./factory-context`)
instead of the pre-2.0 per-factory narrow context or deps-bag. This covers both the
component-level chrome factories (`createFooterWithDefaults`, `createHeaderWithDefaults`,
`createSidebarWithDefaults`, `createHeadWithDefaults`, `createDocTagsArea`,
`createDocHistoryArea`, `createDocContentHeader`, `createDocMetainfoArea`,
`createDocBodyEnd`) and the page-level composition factories (`createRenderDocPage`,
`createDocPageShell`, `createTagPages`, `createVersionsPageView`, `createDocPager`).
The `ChromeContext` includes a required `hostBindings` field. Passing a pre-2.0 deps-bag
compiles under tsc but throws at runtime — the factories now surface a clear actionable
error (`hostBindings` missing or null) instead of an opaque TypeError.

**Upgrade path:** use `createChrome(routeContext, hostBindings?)` (from `./chrome`)
to assemble a `ChromeContext` before calling the factories, or import the unified
type from `./factory-context` and construct it directly.

---

## MAJOR Version Intent

The Collapse Wiring Shells epic (#2420) introduced a breaking API change: every
public page-chrome factory (`createX`) now takes the unified `ChromeContext`
(from `./factory-context`) instead of a narrow per-factory context. The new
public subpaths `./route-context`, `./chrome`, and `./eject` are also part of
the updated stable surface.

**Version bump and publish are handled by the B4PUSH wave (#2431).** Do NOT run
`/l-make-release` here — that step belongs to the B4PUSH merge.

### Serializable homepage introduction

`HomeConfig` accepts `introMarkdown?: string` and `sitemapHeading?: string`
(default empty), alongside `wide`. `LocaleConfig` accepts the same optional
fields. Defined locale values win, including empty strings; blank sitemap
headings restore the translated `home.sitemapHeading` label.

`./home-intro/prepare` exports the async server/build preparation functions;
`./home-intro` exports the synchronous `CompactProse` view, locale resolver,
and serializable types. `RouteContextPayload.homeIntros` and
`RouteContext.homeIntros` carry the prepared result. See the
[full rendering and URL contract](src/home-intro/CONTRACT.md) for the supported
Markdown matrix, safety policy and exact adapter instructions.

### Full-colour home image

`HomeConfig.image?: HomeImageConfig` (`{ src, alt?, width?, height?, darkSrc? }`)
draws a real `<img>` in the home hero's logo box (320px, 1200:630,
`object-fit: contain`) instead of the logo. `src`/`darkSrc` must be
root-absolute site paths (base-prefixed at render; external, `//`, `data:`,
backslash and control-character values are rejected); `alt` defaults to `""`;
`width`/`height` are positive integers given together. With `darkSrc`, both
images are emitted `loading="lazy"` with `data-zd-home-image="light"|"dark"` and `features.css`
shows the one matching `html[data-theme]`. `assertValidHomeImage` (run by both
`zudoDoc()` and `zudoDocPreset()`) throws a `TypeError` naming the field.
Absent `image` leaves the hero output unchanged.

`HomeConfig.imageLayout?: "logo" | "large" | "banner" | "backdrop"` (default
`"logo"`, ignored without `image`) places the picture: the 320px logo box, a
560px side box, a full-width banner above a centred title, or a cropped
backdrop behind a centred copy panel (`.zd-home-backdrop*` in `features.css`;
the backdrop picture is decorative, `alt=""`). The hero root carries
`data-zd-home-hero-layout` for every layout except `"logo"`.

### `HomeHero` (`./home-hero`)

`HomeHero({ siteName, description?, logo?, image?, imageLayout?, base?, links?, logoHref? })`
is the home identity block as a standalone server component, needing no
`ChromeContext`; `createHomePageView` renders it. `links` are rendered
`/`-separated; `logoHref` overrides the default base-prefixing of `logo`. The
module also exports `homeAssetHref`, `assertValidHomeImage`,
`isRootAbsoluteSitePath` and the `HomeImageConfig`/`HomeImageLayout` types.
Hosts need the package CSS (for example `./compiled.css`).

### Social images and section covers

Two optional frontmatter fields, both root-absolute site paths validated with
`isRootAbsoluteSitePath`:

- `og_image` sets the page's `og:image` / `twitter:image`. Resolution order in
  `HeadWithDefaults` (which now takes `locale?` and `ogImage?` props): page
  `og_image`, then `locales[locale].ogImage` (`false` disables), then
  `metaTags.ogImage`.
- `cover` on a top-level section is carried as `DocNavNode.cover` /
  `SidebarNode.cover`. The home page turns it into a base-prefixed
  `SidebarNavNode.coverHref`, and `SiteTreeNav` renders it as a lazy, decorative
  1200×630 `<img class="zd-site-nav-cover">` at the top of that card. Neither
  field crosses the sidebar island boundary (`toSidebarClientData`).
