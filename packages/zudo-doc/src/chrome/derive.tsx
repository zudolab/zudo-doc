/** @jsxRuntime automatic */
// chrome/derive — internal shared derivations from the unified ChromeContext
// (epic Collapse Wiring Shells #2420, FACTORIES #2424).
//
// The 16 public factories now take the unified `ChromeContext` and derive their
// old narrow "deps" bag from it internally (breaking signature change — sole
// consumer). The genuinely MULTI-factory pieces of that derivation live here so
// Head / Header / Sidebar / doc-composition / page-views and `createChrome`
// share ONE implementation instead of copy-pasting it (no drift).
//
// Each host-bound value reads `ctx.hostBindings` with the SAME package-default
// stub the pre-collapse `routes/_chrome.tsx` hard-coded, so the injected
// (no-hostBindings) package path stays BYTE-IDENTICAL, while a host that threads
// its real bindings through the ChromeContext gets its real values back. The MDX
// nav wrappers prefer `ctx.components` (their allowlist) so a host can supply its
// exact wrapper functions — guaranteeing the host MDX render is byte-identical —
// and fall back to rebuilding them from the context for the injected path.
//
// This module is NOT in the preset eval graph (preset.ts never imports it), so
// its host/runtime dependency graph never touches the node-free config surface.

import { categoryIconLookup, type CategoryIconLookup } from "../category-icons/index.js";
import { Island } from "@takazudo/zfb";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import type { ChromeContext, FactoryComponent } from "../factory-context/index.js";
import type { ResolvedDateFormats, Settings } from "../settings.js";
import type { CategoryMeta } from "../sidebar-tree/types.js";

import { createComposeMetaTitle } from "../compose-meta-title/index.js";
import {
  generateCssCustomProperties,
  generateLightDarkCssProperties,
  SEMANTIC_RAMP_DEFAULTS,
  type ColorScheme,
  type Ramps,
} from "../color-scheme-utils.js";
import { createBodyEndIslands } from "../doc-body-end-islands/index.js";
import { createDesignTokenPanelIsland } from "../doc-body-end-islands/design-token-panel-island.js";
// Island-scanner contract (load-bearing, #2658 gate-2 fix from the Wave-5
// confirm #2659): the PACKAGE-DEFAULT DesignTokenPanelBootstrap island is the
// DEFAULT for the `hostBindings.DesignTokenPanelBootstrap` slot, so ANY
// `createChrome` consumer — the injected `routes/_chrome.tsx` path AND the
// locked-manifest self-contained doc stub (#2653), which calls
// `createChrome(routeCtx)` with NO hostBindings — gets the settings-gated
// panel island without threading it explicitly. The import MUST stay static
// (route → chrome → derive → bootstrap is the scanner-reachability chain; a
// dynamic/type-only import silently kills island registration — #2480 lesson).
//
// COUPLING NOTE (resolved #3396, epic #3394): this module — and therefore
// `@takazudo/zudo-doc/chrome` — used to transitively import
// `virtual:zudo-doc-design-token-panel-config`, which only the routes plugin
// registers, so a `packageOwnedRoutes: false` host had to alias the specifier
// to bundle chrome at all (and the package's own vitest config carried a
// matching alias). The bootstrap module now binds the package-default builder
// directly; the host `designTokenPanelConfigModule` override enters through the
// routes-only wrapper `routes/_design-token-panel-bootstrap.tsx`, which
// `routes/_chrome.tsx` threads into the `DesignTokenPanelBootstrap` slot
// consumed below. Keep this import free of `virtual:` specifiers.
//
// This static import is of the BOOTSTRAP component only, and since #4018 it
// pulls in NO `@takazudo/zdtp` package edge at all. Until then it did — the
// component statically imported `@takazudo/zdtp/constants`, which made an
// OPTIONAL peer a hard build-time requirement of every `createChrome`
// consumer (#2668's "accepted permanent contract", broken for real consumers
// per #4009). Those constants are now vendored at
// `../design-token-panel-constants.js`, and the only remaining reach is the
// `import("@takazudo/zudo-doc/zdtp-loader-gate")` inside `loadZdtp()` (#4201,
// #4877). The gate throws and does not import `@takazudo/zdtp`, so the island
// build emits NO zdtp chunks even when zdtp is installed, and a
// `designTokenPanel: false` project that leaves `bundleZdtp` unset need not
// install zdtp — including a consumer whose config ends in `plugins: []`.
// When zdtp is bundled (`bundleZdtp ?? designTokenPanel` is true), the
// preset's `plugins/zdtp-loader` replaces that gate with
// `@takazudo/zudo-doc/zdtp-loader`. The bare `@takazudo/zdtp` is never
// shadowed. The packed-tarball OPT-ZDTP case in
// route-injection-build.slow.test.ts and the A2 "zdtp-off" case hold both
// lines.
import { DesignTokenPanelBootstrap } from "../design-token-panel-bootstrap.js";
// Island-scanner contract (#2821, ADR theme-packs.md Decision 7): the
// theme-pack switcher flyout island is injected into the body-end islands the
// same way as DesignTokenPanelBootstrap above, so ANY `createChrome` consumer
// gets the settings-gated mount. The import MUST stay static (route → chrome
// → derive → component is the scanner-reachability chain; a dynamic or
// type-only import silently kills island registration — the #2480 lesson).
import { ThemePackSwitcher, type ThemePackSwitcherProps } from "../theme-pack-switcher/index.js";
import { createThemePackSwitcherIsland } from "../doc-body-end-islands/theme-pack-switcher-island.js";
import { resolveConfiguredThemePack } from "../theme-packs-registry/configured-theme-pack.js";
import { SearchWidget } from "../search-widget/index.js";
import { createMdxComponents } from "../mdx-components/index.js";
import { createAssetCard, createAssetCode } from "../asset-components/index.js";
import { createCategoryNavWrapper } from "../category-nav/index.js";
import { createNoteTrayIndexWrapper } from "../note-tray-index/index.js";
import { createCategoryTreeNavWrapper } from "../category-tree-nav/index.js";
import { createSiteTreeNavWrapper } from "../site-tree-nav/index.js";
import { createDocCardNavWrapper, type DocCardNavProps } from "../doc-card-nav/index.js";
import {
  createCategoryListWrapper,
  type CategoryListDeps,
  type CategoryListProps,
} from "../category-list/index.js";
import { WideSectionHeading } from "../content/wide-section-heading.js";
import { Details } from "../details/index.js";
import {
  HtmlPreviewWrapper,
  type HtmlPreviewLabels,
  type HtmlPreviewWrapperProps,
} from "../html-preview-wrapper/index.js";
import { createInlineVersionSwitcher } from "../inline-version-switcher/index.js";
import { createGetUnavailableVersions } from "../version-availability/index.js";
import {
  buildRootMenuItems as buildRootMenuItemsBase,
  buildLocaleLinksForNav as buildLocaleLinksForNavBase,
  remapVersionedHrefs,
  getThemeDefaultMode as getThemeDefaultModeBase,
} from "../nav-data-prep/index.js";
import { buildSidebarNavigation } from "../sidebar-utils/index.js";
import { withSectionCues } from "../section-cue/annotate.js";
import { crossSectionCue } from "../section-cue/decision.js";
// Relative, not a package subpath: `resolveDateFormats` is deliberately
// internal (absent from `package.json` exports) — the resolved roles are the
// public surface, the resolver is not.
import { resolveDateFormats } from "../date-format-resolve/index.js";

import { normalizeIslandData } from "./island-data.js";
export { normalizeIslandData } from "./island-data.js";

// ---------------------------------------------------------------------------
// Package-default host-only bindings (the stub defaults — moved verbatim from
// the pre-collapse `routes/_chrome.tsx`).
// ---------------------------------------------------------------------------

/** Package-default ramps — a neutral warm-grey fallback used when the project's
 *  real `colorSchemes` payload is `null` or a key is missing. The state ramp
 *  keeps real hues so danger/success/etc. read correctly even on the fallback.
 *
 *  NOTE: placeholder authored during the engine rewrite (#2585); the real
 *  Default Dark ramp values land in #2586 (DEFAULT_SCHEME + host wrappers). */
const GREY_RAMPS: Ramps = {
  base: [
    "oklch(0.965 0.000 0)",
    "oklch(0.705 0.000 0)",
    "oklch(0.480 0.000 0)",
    "oklch(0.300 0.000 0)",
    "oklch(0.185 0.000 0)",
  ],
  accent: [
    "oklch(0.755 0.000 0)",
    "oklch(0.700 0.000 0)",
    "oklch(0.470 0.000 0)",
  ],
  state: {
    danger: "oklch(0.640 0.170 25)",
    success: "oklch(0.680 0.145 145)",
    warning: "oklch(0.760 0.135 82)",
    info: "oklch(0.680 0.130 245)",
  },
};

/** Package-default color scheme used when `colorSchemes` is `null` or a key is
 *  missing. Exported so `createChrome` keeps the identical fallback. Base roles
 *  follow the epic's Default Dark defaults on the minimized 5-base ramp
 *  (bg={base:4}, fg={base:0}, selBg={base:2}, selFg={base:0}); semantics use
 *  `SEMANTIC_RAMP_DEFAULTS`. */
export const DEFAULT_SCHEME: ColorScheme = {
  ramps: GREY_RAMPS,
  map: {
    bg: { base: 4 },
    fg: { base: 0 },
    selectionBg: { base: 2 },
    selectionFg: { base: 0 },
    semantic: { ...SEMANTIC_RAMP_DEFAULTS },
    syntax: {},
  },
};

/** Package no-op DocHistory island stub — renders an empty fragment (the
 *  `DocHistoryComponent` contract requires a VNode, not null). */
function DocHistoryStub(
  _props: {
    slug: string;
    locale?: string;
    basePath?: string;
    displayLocale?: string;
    dateFormats?: ResolvedDateFormats;
  },
): Child {
  return <></>;
}

/** Island MDX binding (package default) — an SSR pass-through that renders its
 *  children, deliberately NOT the real `@takazudo/zfb` <Island> (see the long
 *  note in the original `routes/_chrome.tsx`). `when` is ignored at SSR time. */
function IslandPassthrough(props: {
  when?: "load" | "idle" | "visible" | "media";
  children?: Child;
}): Child {
  return props.children ?? null;
}

// ---------------------------------------------------------------------------
// dateFormat (settings -> resolved roles)
// ---------------------------------------------------------------------------

/**
 * Derive the single settings -> resolved-roles seam for the `dateFormat`
 * setting (#4075).
 *
 * `dateFormat` is per-role AND per-locale, so it can only collapse to a
 * concrete set of patterns once the render locale is known — hence a
 * `(locale) => ResolvedDateFormats` lookup rather than a plain value. Every
 * chrome surface that renders a date resolves through THIS helper so the
 * layering has exactly one implementation.
 *
 * It matters most for islands: `virtual:zudo-doc-route-context` is SSR-only,
 * so an island has no ambient access to settings. The only channel is zfb's
 * `<Island>` boundary, which JSON-stringifies the wrapper's props into
 * `data-props`. Resolving here and passing the RESULT keeps the browser free
 * of a second copy of the precedence rules.
 *
 * Results are memoized per locale: a page renders several dated surfaces and
 * the roles are locale-invariant within one render.
 */
export function deriveDateFormats(
  ctx: ChromeContext,
): (locale: string) => ResolvedDateFormats {
  const setting = ctx.settings.dateFormat;
  const cache = new Map<string, ResolvedDateFormats>();
  return (locale: string): ResolvedDateFormats => {
    const cached = cache.get(locale);
    if (cached) return cached;
    const resolved = resolveDateFormats(setting, locale);
    cache.set(locale, resolved);
    return resolved;
  };
}

// ---------------------------------------------------------------------------
// composeMetaTitle
// ---------------------------------------------------------------------------

/** Derive the meta-title composer from the context's site name. */
export function deriveComposeMetaTitle(ctx: ChromeContext): (title: string) => string {
  return createComposeMetaTitle(ctx.settings.siteName);
}

// ---------------------------------------------------------------------------
// Color-scheme CSS generators (Head)
// ---------------------------------------------------------------------------

function resolveHostScheme(ctx: ChromeContext, key: string): ColorScheme {
  // No colorSchemes payload at all → legitimately use the neutral default
  // (injected package path with no host schemes wired). Silent by design.
  if (!ctx.colorSchemes) return DEFAULT_SCHEME;
  const scheme = ctx.colorSchemes[key];
  if (!scheme) {
    // A scheme WAS wired but the requested key is missing — almost always a
    // typo in `colorScheme` / `colorMode.lightScheme` / `darkScheme`. Silently
    // falling back to the neutral grey scheme hides the misconfiguration, so
    // warn loudly (non-fatal) naming the missing key and the available ones.
    console.warn(
      `[zudo-doc] color scheme "${key}" not found in the configured ` +
        `colorSchemes — falling back to the neutral default scheme. ` +
        `Available schemes: ${Object.keys(ctx.colorSchemes).join(", ") || "(none)"}`,
    );
    return DEFAULT_SCHEME;
  }
  return scheme;
}

/** Derive the single-scheme / light-dark CSS-property generators bound to the
 *  context's `colorSchemes` payload (with the neutral grey-ramp fallback). */
export function deriveColorSchemeGenerators(ctx: ChromeContext): {
  generateCssCustomProperties: () => string;
  generateLightDarkCssProperties: () => string;
} {
  return {
    // Called only in single-scheme mode (colorMode false).
    generateCssCustomProperties: () =>
      generateCssCustomProperties(resolveHostScheme(ctx, ctx.settings.colorScheme)),
    // Called only in light/dark mode (colorMode truthy).
    generateLightDarkCssProperties: () => {
      const cm = ctx.settings.colorMode;
      if (cm) {
        return generateLightDarkCssProperties(
          resolveHostScheme(ctx, cm.lightScheme),
          resolveHostScheme(ctx, cm.darkScheme),
        );
      }
      return generateLightDarkCssProperties(DEFAULT_SCHEME, DEFAULT_SCHEME);
    },
  };
}

// ---------------------------------------------------------------------------
// nav data-prep (Header + Sidebar)
// ---------------------------------------------------------------------------

/** Derive the four nav data-prep builders (root menu items, locale-switcher
 *  links, sidebar nodes, theme default mode) bound to the context. The sidebar
 *  builder reads `ctx.hostBindings.sidebarsConfig` (default `{}`). */
export function deriveNavDataPrep(ctx: ChromeContext) {
  function buildRootMenuItems(
    lang: string,
    currentVersion: string | undefined,
    categoryIcons?: CategoryIconLookup,
  ) {
    return normalizeIslandData(
      buildRootMenuItemsBase(
        lang,
        currentVersion,
        ctx.settings.headerNav,
        (key, l) => ctx.t(key, l),
        (path, l, v, versioned) => ctx.navHref(path, l, v, versioned),
        categoryIcons,
      ),
    );
  }

  function buildLocaleLinksForNav(currentPath: string, lang: string, localeCount: number) {
    return normalizeIslandData(
      buildLocaleLinksForNavBase(currentPath, lang, localeCount, (path, l) =>
        ctx.buildLocaleLinks(path, l),
      ),
    );
  }

  const sidebarsConfig = ctx.hostBindings.sidebarsConfig ?? {};

  function sidebarIcons(
    lang: string,
    currentVersion?: string,
    source?: ReturnType<typeof ctx.loadNavSourceDocs>,
  ) {
    if (!ctx.resolveCategoryIcons) return;
    const { navDocs, categoryMeta } = source ?? ctx.loadNavSourceDocs(lang, currentVersion);
    return categoryIconLookup(ctx.resolveCategoryIcons(
      navDocs, lang, categoryMeta, (slug, loc) => ctx.docsUrl(slug, loc),
    ), ctx.settings.base);
  }

  function buildSidebarContext(
    lang: string,
    navSection: string | undefined,
    currentVersion: string | undefined,
    emptyWhenUnsectioned = true,
  ) {
    if (navSection === undefined && emptyWhenUnsectioned) return { nodes: [], navigation: undefined, categoryIcons: undefined };
    const source = ctx.loadNavSourceDocs(lang, currentVersion);
    const { navDocs, categoryMeta } = source;
    const explicitPrefixes = ctx.getCategoryOrder().filter((cm) => cm !== "!");
    const categoryIcons = sidebarIcons(lang, currentVersion, source);
    const result = buildSidebarNavigation(
      navDocs,
      lang,
      navSection,
      categoryMeta as unknown as Map<string, CategoryMeta>,
      sidebarsConfig as never,
      (d, l, meta) =>
        ctx.buildNavTree(
          d as never[],
          l,
          meta as Map<string, CategoryMeta> | undefined,
          (slug, loc) => ctx.docsUrl(slug, loc),
        ) as never[],
      explicitPrefixes,
    );
    const remap = (nodes: typeof result.nodes) => currentVersion
      ? remapVersionedHrefs(nodes, currentVersion, lang, (slug, v, l) => ctx.versionedDocsUrl(slug, v, l))
      : nodes;
    const cueForSlug = (slug: string) => crossSectionCue({
      currentSection: navSection,
      destinationSlug: slug,
      headerNav: ctx.settings.headerNav,
      sectionFor: (destination) => ctx.getNavSectionForSlug(destination),
      t: (key, locale) => ctx.t(key, locale),
      locale: lang,
    });
    const nodes = withSectionCues(remap(result.nodes), cueForSlug);
    const roots = withSectionCues(remap(result.navigation.roots), cueForSlug);
    return normalizeIslandData({
      nodes,
      ...(categoryIcons ? { categoryIcons } : {}),
      navigation: { ...result.navigation, id: `${currentVersion ?? "current"}:${result.navigation.id}`, roots },
    });
  }

  function buildSidebarNodes(...args: Parameters<typeof buildSidebarContext>) {
    const withoutIdentity = (nodes: import("../sidebar/types.js").SidebarNavNode[]): import("../sidebar/types.js").SidebarNavNode[] => nodes.map(({ occurrenceId: _id, children, ...node }) => ({ ...node, children: withoutIdentity(children) }));
    return withoutIdentity(buildSidebarContext(...args).nodes);
  }

  function getThemeDefaultMode() {
    return getThemeDefaultModeBase(ctx.settings.colorMode);
  }

  return { buildRootMenuItems, buildLocaleLinksForNav, buildSidebarNodes, buildSidebarContext, sidebarIcons, getThemeDefaultMode };
}

// ---------------------------------------------------------------------------
// SearchWidget slot (Header)
// ---------------------------------------------------------------------------

/** Derive the header SearchWidget: `ctx.hostBindings.SearchWidget` when the host
 *  supplies one, else the package `SearchWidget` bound to the site base. */
export function deriveSearchWidgetSlot(ctx: ChromeContext) {
  function SearchWidgetBound(props: import("../chrome-bindings.js").SearchWidgetSlotProps): JSX.Element {
    return SearchWidget({ ...props, base: ctx.withBase("/") });
  }
  return ctx.hostBindings.SearchWidget ?? SearchWidgetBound;
}

// ---------------------------------------------------------------------------
// BodyEndIslands (DocBodyEnd + page views)
// ---------------------------------------------------------------------------

/**
 * Derive the SSR props of the theme-pack switcher flyout island from the
 * context's resolved registry (ADR theme-packs.md Decision 7 "Switcher data
 * flow"): the lightweight serializable `{ active, order, base }` projection.
 * `themePackRegistry: null` (registry not threaded) → `null`, which renders
 * the whole feature inert — the same accepted coupling class as
 * `colorSchemes` for a `packageOwnedRoutes: false` host.
 */
function deriveThemePackSwitcherProps(ctx: ChromeContext): ThemePackSwitcherProps | null {
  // `== null` on purpose: a pre-#2819 host-built payload (or a minimal test
  // context) may omit the field entirely — treat `undefined` like `null`.
  const registry = ctx.themePackRegistry;
  if (registry == null) return null;
  return {
    active: resolveConfiguredThemePack(ctx.settings),
    order: registry.map((entry) => ({
      slug: entry.slug,
      name: entry.meta.name,
      mode: entry.meta.mode,
      description: entry.meta.description,
    })),
    // Base prefix WITH trailing slash — the head-with-defaults themePackBase
    // convention; the dialog (#2825) concatenates "theme-packs/index.json".
    base: ctx.withBase("/"),
  };
}

/**
 * Whether the package-default `DesignTokenPanelBootstrap` must NOT be used as
 * the slot default (#3414, the fix for #3406's entry-page-dependent latch).
 *
 * `runDesignTokenPanelBootstrapOnce` configures zdtp at most once per browser
 * session and both islands share that latch, so on a host that set
 * `designTokenPanelConfigModule` the FIRST page loaded decides the config for
 * the whole SPA session. A self-contained `pages/` stub (the locked-manifest
 * shape, #2653) calls `createChrome` with no hostBindings and would otherwise
 * mount the package default here — hard-load such a page first and the host's
 * builder never applies to any page, silently.
 *
 * Skipping the slot default on exactly that combination makes the configured
 * island the genuine first caller on every session, whatever the entry page.
 * Two deliberate boundaries:
 *
 * - An explicit `ctx.hostBindings.DesignTokenPanelBootstrap` still wins —
 *   `deriveBodyEndIslands` consults this only once that slot came back empty.
 *   That covers the injected-route path too, where `routes/_chrome.tsx`
 *   supplies `ConfiguredDesignTokenPanelBootstrap` through the same slot.
 * - `packageOwnedRoutes: false` is excluded: without the routes plugin there is
 *   no configured island anywhere, and `designTokenPanelConfigModule` is inert
 *   by its own contract — skipping there would drop the panel from every page
 *   rather than defer it to a better-configured one.
 *
 * The slot resolves to `undefined` rather than a null-rendering stub component:
 * `createDesignTokenPanelIsland` already treats an absent component as "render
 * nothing at all", so no `<Island>` marker and no pre-hydration toggle shim
 * reach the HTML. A stub component would emit a marker under a name zfb's
 * island registry does not carry, which zfb reports as an unmatched marker.
 *
 * Exported because `header-with-defaults` must apply the SAME predicate to the
 * `trigger:design-token-panel` header item: a page whose slot resolved to
 * `undefined` mounts no island AND no pre-hydration toggle shim, so a header
 * toggle button rendered there would dispatch into a document with no listener
 * and no click queue — a dead button. The two gates must stay in lockstep.
 */
export function skipsPackageDefaultDesignTokenPanel(settings: Settings): boolean {
  return Boolean(settings.designTokenPanelConfigModule) && settings.packageOwnedRoutes !== false;
}

/**
 * Derive the body-end islands. The package owns the settings-gated
 * DesignTokenPanelBootstrap + ThemePackSwitcher mounts even when a host
 * supplies a BodyEndIslands override; the override is composed with those
 * package islands rather than replacing them. Without an override,
 * `createBodyEndIslands` already contains the same package islands, so the
 * two paths are deliberately exclusive.
 *
 * The components default to the statically imported package islands
 * (#2658 gate-2 fix; #2821), preserving route → chrome → derive → component
 * scanner reachability for bare `createChrome(routeCtx)` callers. A host may
 * still replace the DTP component through
 * `hostBindings.DesignTokenPanelBootstrap`, as a fixed-target server boundary. The package retains settings gates and
 * toggle-shim ownership; the supplied boundary owns its Island mount.
 *
 * Since #3396 the injected package routes use that same slot: `routes/_chrome.tsx`
 * supplies `ConfiguredDesignTokenPanelBootstrap`, which is identical to the
 * default except that its builder comes from
 * `virtual:zudo-doc-design-token-panel-config` (i.e. a host's
 * `designTokenPanelConfigModule`). The default below is what every non-routes
 * `createChrome` caller keeps getting — EXCEPT under the one condition
 * {@link skipsPackageDefaultDesignTokenPanel} describes.
 */
/** Fixed targets remain visible to the scanner; factories only select server views. */
function DefaultDesignTokenPanelBoundary() {
  return <><Island when="load"><DesignTokenPanelBootstrap /></Island></>;
}
function DefaultThemePackSwitcherBoundary(props: Parameters<typeof ThemePackSwitcher>[0]) {
  return <><Island when="load"><ThemePackSwitcher {...props} /></Island></>;
}

export function deriveBodyEndIslands(ctx: ChromeContext) {
  const designTokenPanelDeps = {
    DesignTokenPanelBootstrap:
      ctx.hostBindings.DesignTokenPanelBootstrap ??
      (skipsPackageDefaultDesignTokenPanel(ctx.settings)
        ? undefined
        : (DefaultDesignTokenPanelBoundary as unknown as FactoryComponent)),
  };
  const themePackSwitcherDeps = {
    themePackSwitcherProps: deriveThemePackSwitcherProps(ctx),
    ThemePackSwitcher: DefaultThemePackSwitcherBoundary,
  };
  const HostBodyEndIslands = ctx.hostBindings.BodyEndIslands;

  if (!HostBodyEndIslands) {
    return createBodyEndIslands({
      settings: ctx.settings,
      ...designTokenPanelDeps,
      ...themePackSwitcherDeps,
      pendingUntilHydrated: true,
    });
  }

  const DesignTokenPanelIsland = createDesignTokenPanelIsland({
    designTokenPanel: ctx.settings.designTokenPanel,
    ...designTokenPanelDeps,
  });
  const ThemePackSwitcherIsland = createThemePackSwitcherIsland({
    themePackSwitcher: ctx.settings.themePackSwitcher === true,
    ...themePackSwitcherDeps,
    pendingUntilHydrated: true,
  });
  type BodyEndIslandsProps = {
    basePath: string;
    aiChatBodyLabel?: string;
    forceImageEnlarge?: boolean;
  };
  const HostBodyEnd = HostBodyEndIslands as unknown as (
    props: BodyEndIslandsProps,
  ) => JSX.Element;

  function BodyEndIslands(props: BodyEndIslandsProps): JSX.Element {
    const addsForcedImageEnlarge =
      props.forceImageEnlarge === true && !ctx.settings.imageEnlarge;
    const ForceImageEnlarge =
      addsForcedImageEnlarge
        ? createBodyEndIslands({
            settings: {
              aiAssistant: false,
              imageEnlarge: true,
              mermaid: false,
              dynamicPageTransition: false,
              designTokenPanel: false,
              themePackSwitcher: false,
            },
          })
        : null;
    return (
      <>
        <HostBodyEnd
          {...props}
          forceImageEnlarge={addsForcedImageEnlarge ? false : props.forceImageEnlarge}
        />
        {ForceImageEnlarge ? <ForceImageEnlarge basePath={props.basePath} /> : null}
        <DesignTokenPanelIsland />
        <ThemePackSwitcherIsland />
      </>
    );
  }

  return BodyEndIslands as ReturnType<typeof createBodyEndIslands>;
}

// ---------------------------------------------------------------------------
// DocHistory island slot (DocHistoryArea)
// ---------------------------------------------------------------------------

/** Derive the DocHistory island: `ctx.hostBindings.DocHistory` when supplied,
 *  else the package no-op stub. */
export function deriveDocHistorySlot(ctx: ChromeContext) {
  return (ctx.hostBindings.DocHistory ?? DocHistoryStub) as typeof DocHistoryStub;
}

// ---------------------------------------------------------------------------
// unavailableVersions (inline + header version switchers)
// ---------------------------------------------------------------------------

/**
 * Derive `getUnavailableVersions(slug, locale)`, shared by the inline
 * breadcrumb switcher (`deriveInlineVersionSwitcher` below) and the header
 * dropdown switcher (`createHeaderWithDefaults`) — the genuinely
 * multi-factory piece of #3215's availability computation, so both callers
 * wire the SAME implementation instead of re-deriving the recipe.
 */
export function deriveGetUnavailableVersions(
  ctx: ChromeContext,
): (slug: string | undefined, locale: string) => ReadonlySet<string> | undefined {
  return createGetUnavailableVersions({
    versions: (ctx.settings as { versions: Array<{ slug: string }> | false }).versions,
    resolveNavSource: ctx.resolveNavSource,
    toRouteSlug: ctx.toRouteSlug,
    // Hrefs are irrelevant to availability — bound to docsUrl only because
    // ctx.buildNavTree's buildHref param is required, mirroring the same
    // throwaway binding route-enumerators/doc-route-entries use.
    buildNavTree: (docs, locale, categoryMeta) =>
      ctx.buildNavTree(docs, locale, categoryMeta, (slug, loc) => ctx.docsUrl(slug, loc)),
    collectAutoIndexNodes: ctx.collectAutoIndexNodes,
  });
}

// ---------------------------------------------------------------------------
// inline version switcher (renderDocPage)
// ---------------------------------------------------------------------------

/**
 * Derive the inline version-switcher builder bound to the context.
 *
 * `getUnavailableVersions` is optional so a caller that already built one
 * (e.g. `createRenderDocPage`, which also emits it as the SPA-rewire client
 * payload — #3243) can pass that SAME instance instead of a second one being
 * derived here. `createGetUnavailableVersions` owns a per-(locale, version)
 * nav-source cache, so two independently-derived instances would each
 * resolve the nav source and rebuild the auto-index tree from scratch on
 * their first call per (locale, version) — doubling that work on every
 * versioned route. Defaults to deriving its own when omitted, so this stays
 * backward-compatible with a bare `deriveInlineVersionSwitcher(ctx)` call.
 */
export function deriveInlineVersionSwitcher(
  ctx: ChromeContext,
  getUnavailableVersions: (
    slug: string | undefined,
    locale: string,
  ) => ReadonlySet<string> | undefined = deriveGetUnavailableVersions(ctx),
) {
  return createInlineVersionSwitcher({
    settings: ctx.settings,
    defaultLocale: ctx.defaultLocale,
    t: ctx.t,
    docsUrl: ctx.docsUrl,
    versionedDocsUrl: ctx.versionedDocsUrl,
    withBase: ctx.withBase,
    getUnavailableVersions,
  });
}

// ---------------------------------------------------------------------------
// MDX components factory (renderDocPage) + SiteTreeNavWrapper (createChrome)
// ---------------------------------------------------------------------------

/**
 * Derive the locale-aware `createMdxComponents` factory plus the
 * `SiteTreeNavWrapper` (also exposed by `createChrome`). The nav wrappers
 * (CategoryNav / CategoryTreeNav / SiteTreeNav) PREFER `ctx.components` — their
 * documented allowlist — so a host can pass its exact wrapper functions and the
 * MDX render stays byte-identical; they fall back to rebuilding from the context
 * for the injected package path. The content overrides (Details / HtmlPreview /
 * Island / PresetGenerator + any host extras) come from `ctx.hostBindings.mdxExtras`
 * merged over the package defaults.
 *
 * `createMdxComponentsBound(lang, currentVersion?)` (#3218) threads the active
 * version through to the nav wrappers as a `currentVersion` prop — see
 * `createMdxComponents()`'s `CategoryNavBound`/etc — so `resolveNavSource`
 * resolves the version's doc collection and emitted hrefs get remapped via
 * `versionedDocsUrl`, mirroring `buildSidebarNodes`' two-step above. This works
 * for BOTH the package-default wrapper (built from `versionedDocsUrl` below)
 * and a host-supplied `ctx.components` override, since the prop injection
 * happens one layer up in `createMdxComponents()`, after the wrapper choice.
 */
/**
 * Category-list dependencies bound to a chrome context (#4802). Shared by the
 * `<CategoryList>` MDX binding and the `category-list` home section so both
 * resolve through the same nav source, tag vocabulary and date formats.
 */
export function deriveCategoryListDeps(ctx: ChromeContext): CategoryListDeps {
  return {
    defaultLocale: ctx.defaultLocale,
    docTags: ctx.settings.docTags,
    resolveNavSource: ctx.resolveNavSource as never,
    buildNavTree: ((docs: unknown[], locale: string, categoryMeta: Map<string, unknown>) =>
      ctx.buildNavTree(docs as never[], locale, categoryMeta as never, (slug, loc) =>
        ctx.docsUrl(slug, loc),
      )) as never,
    toRouteSlug: ctx.toRouteSlug,
    resolvePageTags: (ids, where) => ctx.tags.resolvePageTags(ids, where),
    tagLabel: (id, locale) => ctx.tags.label(id, locale),
    t: (key, locale) => ctx.t(key, locale),
    versionedDocsUrl: ctx.versionedDocsUrl,
    dateFormat: ctx.settings.dateFormat,
  };
}

export function deriveMdxComponents(ctx: ChromeContext) {
  const CategoryNavWrapper =
    ctx.components.CategoryNav ??
    (createCategoryNavWrapper({
      defaultLocale: ctx.defaultLocale,
      resolveNavSource: ctx.resolveNavSource as never,
      buildNavTree: ((docs: unknown[], locale: string, categoryMeta: Map<string, unknown>) =>
        ctx.buildNavTree(
          docs as never[],
          locale,
          categoryMeta as Map<string, CategoryMeta>,
          (slug, loc) => ctx.docsUrl(slug, loc),
        )) as never,
      findNode: ctx.findNode as never,
      firstRoutedHref: ctx.firstRoutedHref as never,
      versionedDocsUrl: ctx.versionedDocsUrl,
      crossSection: (currentSlug, destinationSlug, locale) => crossSectionCue({
        currentSection: currentSlug?.trim() ? ctx.getNavSectionForSlug(currentSlug) : undefined,
        destinationSlug,
        headerNav: ctx.settings.headerNav,
        sectionFor: (slug) => ctx.getNavSectionForSlug(slug),
        t: (key, loc) => ctx.t(key, loc),
        locale,
      }),
    }) as unknown as FactoryComponent);

  const CategoryTreeNavWrapper =
    ctx.components.CategoryTreeNav ??
    (createCategoryTreeNavWrapper({
      defaultLocale: ctx.defaultLocale,
      resolveNavSource: ctx.resolveNavSource as never,
      buildNavTree: ((docs: unknown[], locale: string, categoryMeta: Map<string, unknown>) =>
        ctx.buildNavTree(
          docs as never[],
          locale,
          categoryMeta as Map<string, CategoryMeta>,
          (slug, loc) => ctx.docsUrl(slug, loc),
        )) as never,
      groupSatelliteNodes: ctx.groupSatelliteNodes as never,
      findNode: ctx.findNode as never,
      versionedDocsUrl: ctx.versionedDocsUrl,
      crossSection: (currentSlug, destinationSlug, locale) => crossSectionCue({
        currentSection: currentSlug?.trim() ? ctx.getNavSectionForSlug(currentSlug) : undefined,
        destinationSlug,
        headerNav: ctx.settings.headerNav,
        sectionFor: (slug) => ctx.getNavSectionForSlug(slug),
        t: (key, loc) => ctx.t(key, loc),
        locale,
      }),
    }) as unknown as FactoryComponent);

  const SiteTreeNavWrapper =
    ctx.components.SiteTreeNav ??
    (createSiteTreeNavWrapper({
      resolveCategoryIcons: (docs, locale, meta) => categoryIconLookup(
        ctx.resolveCategoryIcons?.(docs as never[], locale, meta as Map<string, CategoryMeta>,
          (slug, loc) => ctx.docsUrl(slug, loc)), ctx.settings.base),

      defaultLocale: ctx.defaultLocale,
      resolveNavSource: ctx.resolveNavSource as never,
      buildNavTree: ((docs: unknown[], locale: string, categoryMeta: Map<string, unknown>) =>
        ctx.buildNavTree(
          docs as never[],
          locale,
          categoryMeta as Map<string, CategoryMeta>,
          (slug, loc) => ctx.docsUrl(slug, loc),
        )) as never,
      groupSatelliteNodes: ctx.groupSatelliteNodes as never,
      getCategoryOrder: ctx.getCategoryOrder,
      versionedDocsUrl: ctx.versionedDocsUrl,
      categoryIgnore: ctx.settings.siteTreeNavIgnore,
      initiallyCollapsedCategorySlugs: ctx.settings.siteTreeNavInitiallyCollapsed,
      dateFormat: ctx.settings.dateFormat,
      t: (key, locale) => ctx.t(key, locale),
    }) as unknown as FactoryComponent);

  const NoteTrayIndexWrapper = createNoteTrayIndexWrapper({
    defaultLocale: ctx.defaultLocale,
    docTags: ctx.settings.docTags,
    resolveNavSource: ctx.resolveNavSource as never,
    buildNavTree: ((docs: unknown[], locale: string, categoryMeta: Map<string, unknown>) =>
      ctx.buildNavTree(docs as never[], locale, categoryMeta as never, (slug, loc) =>
        ctx.docsUrl(slug, loc),
      )) as never,
    findNode: ctx.findNode as never,
    toRouteSlug: ctx.toRouteSlug,
    resolvePageTags: (ids, where) => ctx.tags.resolvePageTags(ids, where),
    tagView: (id, locale) => ctx.tagView(id, locale),
    t: (key, locale) => ctx.t(key, locale),
    versionedDocsUrl: ctx.versionedDocsUrl,
    dateFormat: ctx.settings.dateFormat,
  });

  const DocCardNavWrapper = createDocCardNavWrapper({
    defaultLocale: ctx.defaultLocale,
    resolveNavSource: ctx.resolveNavSource as never,
    toRouteSlug: ctx.toRouteSlug,
    docsUrl: (slug, locale) => ctx.docsUrl(slug, locale),
    versionedDocsUrl: ctx.versionedDocsUrl,
    crossSection: (currentSlug, destinationSlug, locale) => crossSectionCue({
      currentSection: currentSlug?.trim() ? ctx.getNavSectionForSlug(currentSlug) : undefined,
      destinationSlug,
      headerNav: ctx.settings.headerNav,
      sectionFor: (slug) => ctx.getNavSectionForSlug(slug),
      t: (key, loc) => ctx.t(key, loc),
      locale,
    }),
  });

  const CategoryListWrapper = createCategoryListWrapper(deriveCategoryListDeps(ctx));

  const assetComponentContext = {
    base: ctx.settings.base,
    assetManifest: ctx.assetManifest,
    routePrefix:
      ctx.assetManifest?.routePrefix ?? ctx.settings.assetViewerRoutePrefix,
    dir: ctx.assetManifest?.dir ?? ctx.settings.assetViewerDir,
  };

  function createMdxComponentsBound(
    lang: string = ctx.defaultLocale,
    currentVersion?: string,
    currentSlug = "",
  ) {
    // Asset authoring components are locale-bound at the same point as the
    // surrounding MDX map. Host-supplied `mdxExtras` still override per-key.
    const localizedAssetContext = {
      ...assetComponentContext,
      locale: lang === ctx.defaultLocale ? undefined : lang,
      isDefaultLocaleOnlyPath: ctx.isDefaultLocaleOnlyPath,
      t: (key: string) => ctx.t(key, lang),
    };

    /**
     * Locale-bound HtmlPreview MDX binding. The route context owns the
     * requested-locale → configured-default → English fallback chain; this
     * factory only maps the package translation keys to the public
     * HtmlPreviewLabels fields. Per-call labels are merged last with nullish
     * semantics so an omitted/undefined key keeps its locale-derived value.
     * The global iframe config remains package-owned and is merged by the
     * wrapper before per-call CSS/head/JS.
     */
    const localizedHtmlPreviewLabels: HtmlPreviewLabels = {
      mobile: ctx.t("htmlPreview.viewport.mobile", lang),
      tablet: ctx.t("htmlPreview.viewport.tablet", lang),
      full: ctx.t("htmlPreview.viewport.full", lang),
      viewportSize: ctx.t("htmlPreview.viewport.label", lang),
      showCode: ctx.t("htmlPreview.source.show", lang),
      hideCode: ctx.t("htmlPreview.source.hide", lang),
      preview: ctx.t("htmlPreview.iframe.title", lang),
    };

    /** HtmlPreview MDX binding (package default) — `settings.htmlPreview` is a
     * serializable setting in the route-context payload. */
    function HtmlPreviewBound(props: HtmlPreviewWrapperProps): JSX.Element {
      const definedProps = normalizeIslandData(props);
      const labels = definedProps.labels;
      const globalConfig = normalizeIslandData(ctx.settings.htmlPreview ?? null);
      const loading =
        definedProps.loading ?? globalConfig?.loading ?? definedProps.globalConfig?.loading;
      // The document metadata language is independent from the route locale:
      // an author may opt into an arbitrary BCP-47 tag for the iframe document
      // while its controls remain localized to the surrounding route. Keep
      // the original bytes after the nonblank check so authored whitespace is
      // not normalized in the generated srcdoc.
      const effectiveLang = definedProps.lang?.trim()
        ? definedProps.lang
        : lang.trim()
          ? lang
          : "en";
      return HtmlPreviewWrapper({
        globalConfig,
        ...definedProps,
        ...(loading ? { loading } : {}),
        lang: effectiveLang,
        labels: {
          mobile: labels?.mobile ?? localizedHtmlPreviewLabels.mobile,
          tablet: labels?.tablet ?? localizedHtmlPreviewLabels.tablet,
          full: labels?.full ?? localizedHtmlPreviewLabels.full,
          viewportSize:
            labels?.viewportSize ?? localizedHtmlPreviewLabels.viewportSize,
          showCode: labels?.showCode ?? localizedHtmlPreviewLabels.showCode,
          hideCode: labels?.hideCode ?? localizedHtmlPreviewLabels.hideCode,
          preview: labels?.preview?.trim() ? labels.preview : localizedHtmlPreviewLabels.preview,
          ...(loading === "manual" ? {
            run: labels?.run?.trim() ? labels.run : ctx.t("htmlPreview.playback.run", lang),
            stop: labels?.stop?.trim() ? labels.stop : ctx.t("htmlPreview.playback.stop", lang),
            loading: labels?.loading?.trim() ? labels.loading : ctx.t("htmlPreview.playback.loading", lang),
            ready: labels?.ready?.trim() ? labels.ready : ctx.t("htmlPreview.playback.ready", lang),
            stopped: labels?.stopped?.trim() ? labels.stopped : ctx.t("htmlPreview.playback.stopped", lang),
          } : {}),
        },
      }) as JSX.Element;
    }

    const mdxExtrasDefault: Record<string, unknown> = {
      Asset: createAssetCard(localizedAssetContext) as never,
      AssetCode: createAssetCode(localizedAssetContext) as never,
      Details: Details as never,
      // Selected-document cards resolve against this page's locale/version.
      DocCardNav: ((props: DocCardNavProps) =>
        DocCardNavWrapper({ ...props, lang, currentVersion, currentSlug })) as never,
      // Category listings resolve against this page's locale/version (#4802).
      CategoryList: ((props: CategoryListProps) =>
        CategoryListWrapper({ ...props, lang, currentVersion })) as never,
      WideSectionHeading: WideSectionHeading as never,
      HtmlPreview: HtmlPreviewBound as never,
      Island: IslandPassthrough as never,
      // PresetGenerator stays a package stub (render nothing): it is the
      // showcase's project-bound interactive island; downstream projects stub it.
      PresetGenerator: (_props: unknown) => null,
    };
    const mdxExtras = {
      ...mdxExtrasDefault,
      ...(ctx.hostBindings.mdxExtras ?? {}),
    };

    return createMdxComponents({
      settings: ctx.settings,
      assetManifest: ctx.assetManifest,
      assetViewerLocale: lang === ctx.defaultLocale ? undefined : lang,
      isDefaultLocaleOnlyPath: ctx.isDefaultLocaleOnlyPath,
      locale: lang,
      currentVersion,
      currentSlug,
      navData: {
        CategoryNav: CategoryNavWrapper as never,
        CategoryTreeNav: CategoryTreeNavWrapper as never,
        SiteTreeNav: SiteTreeNavWrapper as never,
        NoteTrayIndex: NoteTrayIndexWrapper as never,
      },
      // Package-owned content components wired here so an INJECTED docs route
      // renders MDX using these tags without the "MDX requires '<X>' to be
      // passed via the 'components' prop" error.
      extras: mdxExtras as never,
      t: ctx.t,
    });
  }

  return { createMdxComponentsBound, SiteTreeNavWrapper };
}

// Re-export Settings for type-narrowing call sites that import from here.
export type { Settings };
