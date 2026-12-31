import { assertCategoryIcons } from "./config-assertions/category-icons.js";
/**
 * `@takazudo/zudo-doc/config` — the single-entry config API (epic
 * zudolab/zudo-doc#2651, Wave 4 #2657).
 *
 * A generated project's ENTIRE configuration is:
 *
 * ```ts
 * // zfb.config.ts — the one config file
 * import { defineConfig } from "zfb/config";
 * import { zudoDoc } from "@takazudo/zudo-doc/config";
 *
 * export default defineConfig(zudoDoc({
 *   siteName: "My Docs",
 *   // …only the fields you chose; everything has a documented @default.
 * }));
 * ```
 *
 * `zudoDoc()` SHALLOW-merges the user's serializable settings fields over
 * {@link DEFAULT_SETTINGS} — top-level fields only
 * (`{ ...DEFAULT_SETTINGS, ...settingsOverrides }`). A supplied nested
 * object (e.g. `colorMode`, `metaTags`) REPLACES the default wholesale; it is
 * NOT deep-merged key-by-key. Nested config types that intentionally expose
 * optional keys (such as `FrontmatterPreviewConfig` and
 * `AssetViewerIndexingConfig`) get their per-key defaults at the read site;
 * this shallow merge never fills nested keys. `FaviconConfig` is also
 * all-optional — wholesale replacement IS its semantics (only the supplied
 * slots emit a `<link rel="icon">`), and its default is `undefined`, so there
 * is nothing for a partial object to clobber.
 * `zudoDoc()` also supplies the Wave-3 package defaults
 * (`buildDocsSchema`/`directiveVocabulary`/`translations`/`colorSchemes`/tag
 * vocabulary) unless overridden, and returns a **complete `ZfbConfig`** — the
 * host spreads nothing.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * COMPOSITION MECHANISM (locked, #2653; wind exception locked by #4480):
 * `zudoDoc()` builds the full `ZfbConfig` in JS. `zudoDocPreset()` stays the
 * fragment builder for collections/plugins/markdown. Package wind defaults
 * use one zfb-native `presets` entry so zfb can deep-merge a user's top-level
 * `wind` override over the package fragment. No other config surface is
 * delegated to native presets.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * NODE-BUILTIN-FREE EVAL GRAPH (non-negotiable — guarded by a unit test)
 * ──────────────────────────────────────────────────────────────────────────
 * zfb evaluates the config module through esbuild with `--platform=neutral`
 * (mirrors zfb's `loader.rs:277`); a transitive `node:*` import fails the load.
 * `zudoDoc()` is the new central node in that eval graph — it transitively pulls
 * in `preset.ts` plus every #2654 default module — so this module and all of
 * them MUST stay free of `node:*` builtins. Runtime dependencies on this path
 * are `zod` and zfb's `definePreset` helper (used by `wind/index.ts`); both
 * are required peers with node-free config entry points. The `ZfbConfig`,
 * `BundleConfig`, and `WindConfig` imports from `@takazudo/zfb/config` here are
 * **type-only** (erased before esbuild resolution). The guard lives in
 * `src/__tests__/foundation-eval-graph.test.ts` (`config.ts` is in
 * `NODE_FREE_MODULES`).
 *
 * ──────────────────────────────────────────────────────────────────────────
 * SERIALIZABILITY SPLIT
 * ──────────────────────────────────────────────────────────────────────────
 * The non-serializable / data overrides (`buildDocsSchema` fn, `colorSchemes`,
 * `translations`, `directives`, `tagVocabularyEntries`) and config passthrough
 * fields (`port`/`adapter`/`bundle`/`wind`/`strictContentBridge`) are peeled
 * off `user` up front so they never leak
 * into the merged `settings` object — only clean, JSON-serializable settings
 * ride into the routes plugin's virtual-module payload (exactly as
 * `zudoDocPreset()` does today). The function-valued/data overrides travel the
 * import-graph side (passed as `zudoDocPreset()` arguments, not serialized).
 */

import type { ClientRouterProps } from "@takazudo/zfb-runtime";
import type { ZfbConfig, BundleConfig, WindConfig } from "@takazudo/zfb/config";
import type { ZodType } from "zod";

import { zudoDocPreset } from "./preset.js";
import type { DocSourceEntry } from "./doc-sources/types.js";
import type {
  DirectiveVocabulary,
  PresetTranslations,
  PresetTagVocabularyEntry,
} from "./preset.js";
import type { ColorScheme } from "./color-scheme-utils.js";
import type {
  Settings,
  ColorModeConfig,
  ContentSignalsConfig,
  LocaleConfig,
  MetaTagsConfig,
  SiteHeadConfig,
  TagPlacement,
  TagGovernanceMode,
  VersionConfig,
  FooterConfig,
  HeaderNavItem,
  HeaderRightItem,
  HomeConfig,
  HomeSection,
  HomeDocCardsSection,
  HomeSiteTreeSection,
  HomeSectionLocaleText,
  AssetViewerIndexingConfig,
  FrontmatterPreviewConfig,
  BodyFootUtilAreaConfig,
  HtmlPreviewConfig,
  FaviconConfig,
  HeaderBrandConfig,
  DateFormatSetting,
} from "./settings.js";

import { buildDocsSchema as defaultBuildDocsSchema } from "./docs-schema/index.js";
import { defaultDirectiveVocabulary } from "./directive-vocabulary-defaults/index.js";
import { defaultTranslations } from "./i18n-defaults/index.js";
import { defaultColorSchemes } from "./color-schemes-defaults/index.js";
import { resolveConfiguredThemePack } from "./theme-packs-registry/configured-theme-pack.js";
import { assertNoCommaInVersionSlugs } from "./version-availability/index.js";
import {
  assertNoEmptyStringFaviconOrLogo,
  assertValidHeaderBrand,
  assertValidHomeImage,
  assertValidContentSignals,
  assertValidLocaleOgImages,
  assertValidHomeSections,
  assertZdtpBundlingConsistent,
  assertValidSearchMaxBodyLength,
  assertAgentDocsConsistent,
} from "./config-assertions/index.js";
import { validateAssetViewerSettings } from "./asset-path/index.js";

/** Merge project translation additions without discarding package UI strings. */
function mergeDefaultTranslations(
  overrides: PresetTranslations | undefined,
): PresetTranslations {
  if (overrides === undefined) return defaultTranslations;

  const merged: PresetTranslations = {};
  const locales = new Set([
    ...Object.keys(defaultTranslations),
    ...Object.keys(overrides),
  ]);
  for (const locale of locales) {
    merged[locale] = {
      ...(defaultTranslations[locale] ?? {}),
      ...(overrides[locale] ?? {}),
    };
  }
  return merged;
}

/** Validate config paths through the browser-safe asset-path foundation. */
function assertValidAssetViewerSettings(dir: string, routePrefix: string): void {
  try {
    validateAssetViewerSettings({ dir, routePrefix });
  } catch (error) {
    // Keep the config API's historic field names in diagnostics while sharing
    // the canonical validation implementation with browser-side helpers.
    const message = error instanceof Error ? error.message : String(error);
    throw new TypeError(
      `zudo-doc: ${message
        .replaceAll("assetViewer.dir", "assetViewerDir")
        .replaceAll("assetViewer.routePrefix", "assetViewerRoutePrefix")
        .replace("must be different", "must differ")}`,
    );
  }
}

/** Add the package-required MCP resolution fields without reordering host fields. */
function withMcpMainFields(
  bundle: BundleConfig | undefined,
  presetBundle: Pick<BundleConfig, "mainFields"> | undefined,
): BundleConfig {
  const mainFields = [...(bundle?.mainFields ?? presetBundle?.mainFields ?? [])];
  if (!mainFields.includes("module")) mainFields.push("module");
  if (!mainFields.includes("main")) mainFields.push("main");

  return {
    ...presetBundle,
    ...bundle,
    mainFields,
  };
}

// Keep the established config export while the plain defaults live in a
// browser-safe leaf consumed by route-context-payload.
export { DEFAULT_SETTINGS } from "./settings-defaults.js";
import { assertClientRouterFallback, DEFAULT_SETTINGS } from "./settings-defaults.js";

// ---------------------------------------------------------------------------
// ZudoDocConfig — the single user-facing settings reference. Every field is
// OPTIONAL and carries a `@default` JSDoc (this type IS the IDE-hover
// documentation the docs pages align with). A test
// (`config-jsdoc.test.ts`) enforces that every field carries `@default`.
// ---------------------------------------------------------------------------

export interface ZudoDocConfig {
  // ── Serializable settings fields ─────────────────────────────────────────

  /**
   * Active color scheme name (must exist in `colorSchemes`).
   * @default "Default Dark"
   */
  colorScheme?: string;
  /**
   * Light/dark mode wiring, or `false` for a single fixed scheme.
   * @default { defaultMode: "dark", lightScheme: "Default Light", darkScheme: "Default Dark", respectPrefersColorScheme: true }
   */
  colorMode?: ColorModeConfig | false;
  /**
   * Site name shown in the header and metadata. The one field you almost
   * always set.
   * @default "Docs"
   */
  siteName?: string;
  /**
   * Site description used in metadata (`<meta name="description">`, llms.txt).
   * @default ""
   */
  siteDescription?: string;
  /**
   * Home-hero logo. `"auto"` renders a generated deterministic SVG seeded by
   * `siteName` (no asset needed); a path string (e.g. `"/img/logo.svg"`)
   * renders that asset as a theme-adaptive CSS mask; `false` hides the logo
   * block entirely. The empty string `""` throws a `TypeError` at config
   * resolution instead of silently rendering a mask of an empty path — pass
   * `false` or omit the field instead (#3471).
   * @default "auto"
   */
  logo?: string | false;
  /**
   * Favicon `<link rel="icon">` set. Omitted keeps the four-file convention
   * (`/favicon.svg`, `/favicon.ico`, `/favicon-32x32.png`,
   * `/favicon-16x16.png` — what `create-zudo-doc` ships in `public/`);
   * `"auto"` emits one inline SVG data-URL icon generated from `siteName`,
   * the same glyph `logo: "auto"` renders; any other string emits a single
   * link with the `type` inferred from its extension; a `FaviconConfig`
   * object emits only the slots it supplies (drop `ico` when your `public/`
   * has no `favicon.ico` and the dead link is never emitted); `false` emits
   * no favicon links at all. The empty string `""` (top-level or any
   * `FaviconConfig` slot) throws a `TypeError` at config resolution instead
   * of silently emitting `<link rel="icon" href="">`, which the HTML spec
   * resolves to the current document — pass `false` or omit instead (#3471).
   * @default undefined
   */
  favicon?: string | FaviconConfig | false;
  /**
   * Header brand icon rendered before the site name in the header logo
   * anchor, as a decorative `currentColor` CSS mask (`aria-hidden`; the
   * anchor's accessible name stays `siteName`). `false` renders the site name
   * alone. A `HeaderBrandConfig` (`{ icon }`) paints `icon`: a value starting
   * with `/` is prefixed with `base`, anything else (`data:`, `https://…`) is
   * used verbatim. `true`, arrays, other non-objects, and a missing,
   * non-string or empty `icon` throw a `TypeError` at config resolution.
   * @default false
   */
  headerBrand?: false | HeaderBrandConfig;
  /**
   * Public URL sub-path prefix mounted in front of every absolute asset URL
   * (e.g. `"/pj/my-site/"`). `"/"` = root-mounted.
   * @default "/"
   */
  base?: string;
  /**
   * Append a trailing `/` to extensionless internal hrefs.
   * @default false
   */
  trailingSlash?: boolean;
  /**
   * Package-owned home-page layout. Set `wide: true` to let the category grid
   * fill most of the viewport on both `/` and locale home routes. The optional
   * `sections` recipe (one `site-tree`, at most one `doc-cards`, either order)
   * replaces the legacy sitemap block; it is omitted by default.
   * @default { wide: false, introMarkdown: "", sitemapHeading: "" }
   */
  home?: HomeConfig;
  /**
   * Top-level category slugs hidden from the package-owned home-page category
   * grid on `/` and locale homes AND from the `<SiteTreeNav />` /
   * `<SiteTreeNavDemo />` MDX tag. They still appear in header nav, sidebar,
   * search and sitemap. Before this field the package hard-coded
   * `["inbox", "develop"]` (#3641).
   * @default []
   */
  siteTreeNavIgnore?: string[];
  /**
   * Exact full `node.slug` values of categories that start collapsed at any
   * depth in package-owned home pages and `<SiteTreeNav />` / `<SiteTreeNavDemo />`
   * MDX tags. Use slugs such as `"zudo-wind/utilities"`, without `/docs`, a
   * locale prefix, or leading/trailing slashes. Visitors can toggle them normally.
   * Does not affect sidebar expansion.
   * @default []
   */
  siteTreeNavInitiallyCollapsed?: string[];

  /**
   * One icon family and explicit canonical top-level category slugs.
   * Unassigned categories retain the double chevron. Set `headerNav: true`
   * to also draw the icon before header navigation entries whose
   * `categoryMatch` names a mapped top-level category (default `false`).
   * @default false
   */
  categoryIcons?: import("./category-icons/index.js").CategoryIcons;
  /**
   * Top-level category slugs moved OUT of the package-owned home-page category
   * grid on `/` and locale homes and rendered instead as one row of small
   * links directly under the grid, in this list's order. Home page only — the
   * `<SiteTreeNav />` MDX tag is unchanged. Slugs absent from the tree are
   * skipped, `siteTreeNavIgnore` wins over this list, and a category with no
   * page of its own stays in the grid.
   * @default []
   */
  siteTreeNavSecondary?: string[];
  /**
   * Minify production HTML output from `zfb build`.
   * @default true
   */
  minifyHtml?: boolean;
  /**
   * Directory (project-root-relative) holding the default-locale docs.
   * @default "src/content/docs"
   */
  docsDir?: string;
  /**
   * Route slug of the doc page the versions page links to as the "latest
   * docs" entry point (and as each past version's docs link). Convention: no
   * leading/trailing slashes, e.g. `"getting-started"` or
   * `"overview/getting-started"`. Not validated at runtime — an invalid slug
   * simply 404s.
   * @default "getting-started"
   */
  entryDocSlug?: string;
  /**
   * Date-display format. `"locale"` keeps today's `Intl`-based rendering; a
   * token pattern string (e.g. `"YYYY-MM-DD"`) sets the `full` role only; a
   * `DateFormatConfig` object sets roles (`full`/`monthDay`/`year`/
   * `yearMonth`/`numericMonthDay`) — and per-locale overrides — individually.
   * This is a top-level field, so a supplied object REPLACES the default
   * wholesale (shallow merge, not deep-merged) — see `zudoDoc()`'s merge note
   * above; harmless here since the resolver fills every omitted role with
   * `"locale"`.
   * @default "locale"
   */
  dateFormat?: DateFormatSetting;
  /**
   * Default locale code (unprefixed routes).
   * @default "en"
   */
  defaultLocale?: string;
  /**
   * Additional locales: code → `{ label, dir }`. Each becomes a
   * `/<code>/docs/…` route tree + `docs-<code>` collection.
   * @default {}
   */
  locales?: Record<string, LocaleConfig>;
  /**
   * Enable mermaid diagram rendering in markdown.
   * @default true
   */
  mermaid?: boolean;
  /**
   * Enable transclusion of other Markdown/MDX files via `:::include`.
   * @default false
   */
  transclude?: boolean;
  /**
   * Add `noindex,nofollow` to every page (for internal docs).
   * @default false
   */
  noindex?: boolean;
  /**
   * Content Signals (https://contentsignals.org) published in `robots.txt` as
   * `Content-Signal: search=…, ai-input=…, ai-train=…`. `true` is `yes`,
   * `false` is `no`, an omitted key expresses no preference, and `false`
   * publishes no line.
   * @default false
   */
  contentSignals?: ContentSignalsConfig | false;
  /**
   * "Edit this page" link base, or `false` to omit.
   * @default false
   */
  editUrl?: string | false;
  /**
   * GitHub repository URL shown in the header, or `false` to omit.
   * @default false
   */
  githubUrl?: string | false;
  /**
   * Canonical site origin (e.g. `"https://example.com"`) for sitemap /
   * canonical / og:url. Empty = not set.
   * @default ""
   */
  siteUrl?: string;
  /**
   * `<meta>` / OpenGraph / Twitter-card emission toggles.
   * @default { description: true, keywords: false, ogImage: false, ogSiteName: true, twitterCard: false }
   */
  metaTags?: MetaTagsConfig;
  /**
   * Site-wide custom `<head>` extras (preconnect / preload / stylesheets /
   * meta / alternateLinks). Omit to emit nothing extra.
   * @default undefined
   */
  head?: SiteHeadConfig;
  /**
   * Emit a sitemap route.
   * @default false
   */
  sitemap?: boolean;
  /**
   * Show the Created/Updated/Author meta block on doc pages.
   * @default false
   */
  docMetainfo?: boolean;
  /**
   * Metadata fields to show in the doc metadata area.
   * @default ["created", "updated", "author"]
   */
  docMetainfoFields?: Array<"created" | "updated" | "author">;
  /**
   * Enable the `/docs/tags` + `/docs/tags/[tag]` tag index routes.
   * @default false
   */
  docTags?: boolean;
  /**
   * Where per-page tags render relative to the content.
   * @default "after-title"
   */
  tagPlacement?: TagPlacement;
  /**
   * Membership enforcement for valid tag IDs the vocabulary does not register:
   * `"off"` allows them, `"warn"` allows them and the tag audit reports them,
   * `"strict"` rejects them (with an enabled vocabulary).
   * @default "off"
   */
  tagGovernance?: TagGovernanceMode;
  /**
   * Whether tag vocabulary metadata (labels, translations, groups) is used.
   * Independent of `tagGovernance`, which only decides whether unregistered
   * IDs are allowed. With `false`, tags display their IDs and are never
   * membership-checked; the tag ID grammar is enforced either way.
   * The vocabulary ENTRIES are supplied separately via `tagVocabularyEntries`.
   * @default false
   */
  tagVocabulary?: boolean;
  /**
   * Emit an `llms.txt` route summarising the docs.
   * @default false
   */
  llmsTxt?: boolean;
  /**
   * Generate the package-owned static agent documentation feed.
   * @default false
   */
  agentExport?: boolean;
  /**
   * Show Copy Markdown on document pages with an eligible Markdown export.
   * Frontmatter `copy_markdown` can override this setting per page.
   * @default true
   */
  copyMarkdown?: boolean;
  /**
   * Enable the stateless read-only MCP endpoint. Requires `agentExport: true`.
   * @default false
   */
  mcp?: boolean;
  /**
   * Changelog generation config(s), or `false` to disable.
   * @default false
   */
  changelogs?: Settings["changelogs"];
  /**
   * Enable KaTeX math rendering in markdown.
   * @default false
   */
  math?: boolean;
  /**
   * Enable zfb's CJK-friendly line-break / emphasis handling.
   * @default false
   */
  cjkFriendly?: boolean;
  /**
   * What to do when a `.md`/`.mdx` link cannot be resolved.
   * @default "warn"
   */
  onBrokenMarkdownLinks?: "warn" | "error" | "ignore";
  /**
   * Enable the AI-chat assistant route (`/api/ai-chat`, SSR).
   * @default false
   */
  aiAssistant?: boolean;
  /**
   * Short-circuit `/api/ai-chat` with a fixed "disabled" reply (no API key,
   * KV/DO binding, or rate limiter touched).
   * @default false
   */
  aiChatDemoMode?: boolean;
  /**
   * Allowed CORS origins for `/api/ai-chat` when not in demo mode. Empty =
   * block all cross-origin browser requests.
   * @default []
   */
  aiChatAllowedOrigins?: string[];
  /**
   * Exact UTC-day paid-call admission cap across all IPs for `/api/ai-chat`,
   * or `false` to disable it. Admissions are not refunded after provider
   * failure and are not provider-confirmed spend accounting.
   * @default false
   */
  aiChatGlobalDailyLimit?: number | false;
  /**
   * Enable the interactive Design Token Panel (zdtp).
   * @default false
   */
  designTokenPanel?: boolean;
  /**
   * Bundle `@takazudo/zdtp` into the island build. Controls ONLY whether
   * `@takazudo/zudo-doc/zdtp-loader-gate` stays the disabled default or is
   * replaced by the real `@takazudo/zudo-doc/zdtp-loader` — it never mounts
   * the package panel or its header trigger (that stays `designTokenPanel`'s
   * job).
   *
   * Set it to `true` when the host mounts its OWN panel through
   * `@takazudo/zudo-doc/design-token-panel-bootstrap` while leaving
   * `designTokenPanel` off (#4261); otherwise the bootstrap's `loadZdtp()`
   * hits the gate and rejects at runtime. The host must then have
   * `@takazudo/zdtp` installed — it is an optional peer, and the build fails
   * resolving `zdtp-loader` if it is missing. `zudoDoc()` registers
   * `@takazudo/zudo-doc/plugins/zdtp-loader` to perform that swap. A config
   * that replaces the whole plugin list with `plugins: []` keeps the gate
   * even when this flag is true; keep that one plugin to bundle zdtp (#4877).
   *
   * `designTokenPanel: true` with `bundleZdtp: false` is rejected at config
   * resolution: a mounted package panel with a stubbed loader can only throw.
   * @default undefined (follows designTokenPanel)
   */
  bundleZdtp?: boolean;
  /**
   * Minimum heading depth included in the TOC (2–4).
   * @default 2
   */
  tocMinDepth?: number;
  /**
   * Maximum heading depth included in the TOC (2–4).
   * @default 4
   */
  tocMaxDepth?: number;
  /**
   * How many characters of each page's plain-text body are indexed for
   * search *matching* (`search-index.json`'s per-entry `body` field). This is
   * a match-depth cap, not a display cap — the search widget already renders
   * only a short match-centred window (`truncate(text, query, 200)`), so
   * raising this value makes long pages searchable past their opening
   * paragraphs without changing what a result snippet shows. Also caps how
   * many bytes are read from a public text asset for its search excerpt (the
   * asset-viewer indexing path in `plugins/internal/search-index/collect.ts`).
   * Must be a positive integer — a non-integer or ≤ 0 value throws at config
   * resolution.
   * @default 3000
   */
  searchMaxBodyLength?: number;
  /**
   * Enable the draggable sidebar resizer.
   * @default false
   */
  sidebarResizer?: boolean;
  /**
   * Enable the desktop sidebar collapse toggle.
   * @default false
   */
  sidebarToggle?: boolean;
  /**
   * Enable the desktop TOC collapse toggle.
   * @default false
   */
  tocToggle?: boolean;
  /**
   * Reserve the desktop TOC column on ordinary docs that have no eligible
   * headings, so a headingless doc and a comparable doc with a TOC share the
   * same article edges from the xl breakpoint up. Geometry only: the empty
   * page does not render a TOC landmark, list, title, mobile disclosure, or
   * toggle. A real TOC still renders when this is `false`. Page frontmatter
   * `reserve_toc_space` overrides this value in either direction. `hide_toc`
   * and `standalone` suppress both the TOC and the reserved column.
   * @default true
   */
  reserveTocSpace?: boolean;
  /**
   * Enable click-to-enlarge for content images.
   * @default false
   */
  imageEnlarge?: boolean;
  /**
   * Enable the dynamic (view-transition) page-loading overlay.
   * @default false
   */
  dynamicPageTransition?: boolean;
  /**
   * Fallback for browsers without native view transitions when the client
   * router is enabled. Choose "animate", "swap", or "none". Setting this
   * alone does not enable dynamic page transitions.
   * @default undefined (the router defaults to "animate")
   */
  clientRouterFallback?: ClientRouterProps["fallback"];
  /**
   * Frontmatter-preview config (ignore-key overrides), or `false` to disable
   * the preview panel.
   * @default false
   */
  frontmatterPreview?: FrontmatterPreviewConfig | false;
  /**
   * Enable per-page git history (Created/Updated + dropdown).
   * @default false
   */
  docHistory?: boolean;
  /**
   * Enable the doc history dropdown UI, history JSON generation, and dev
   * history proxy while retaining the history metadata manifest.
   * @default true
   */
  docHistoryUi?: boolean;
  /**
   * Glob patterns matched against the doc slug (path minus extension, `/index`
   * stripped, root = `index`) that exclude matching pages from git-history
   * capture entirely. Excluded pages have no dropdown JSON or
   * Created/Updated/Author block; matching is locale/version-independent.
   * @default []
   */
  docHistoryExclude?: string[];
  /** Generate a viewer page for every file under `public/<assetViewerDir>/**`. @default false */
  assetViewer?: boolean;
  /** Directory under `public/` holding viewable assets (also the raw URL prefix `/<dir>/…`). `client/` is reserved by zfb. @default "assets" */
  assetViewerDir?: string;
  /** URL prefix of the generated viewer pages (`/<prefix>/<path>/`). Must differ from `assetViewerDir`. @default "files" */
  assetViewerRoutePrefix?: string;
  /** Glob patterns (relative to the asset dir) excluded from viewer generation. @default [] */
  assetViewerExclude?: string[];
  /** When `true` (and `assetViewer` is `true`), generate a listing page at `/<assetViewerRoutePrefix>/` showing every managed asset as a folder tree. No effect when `assetViewer` is `false`. @default false */
  assetViewerIndex?: boolean;
  /** Per-output opt-in controls for indexing generated asset-viewer pages. Omitted keys are off; `false` disables all asset-page indexing. @default false */
  assetViewerIndexing?: AssetViewerIndexingConfig | false;
  /**
   * Body-foot utility area (doc-history / view-source), or `false` to disable.
   * @default false
   */
  bodyFootUtilArea?: BodyFootUtilAreaConfig | false;
  /**
   * Site-wide HTML preview defaults. Set `loading: "manual"` to wait for
   * Run unless a preview overrides the loading mode. Defaults to eager.
   * @default undefined
   */
  htmlPreview?: HtmlPreviewConfig | undefined;
  /**
   * Docs versions, or `false` for a single (unversioned) doc set.
   * @default false
   */
  versions?: VersionConfig[] | false;
  /**
   * Files outside `docsDir` baked into nested documentation routes
   * (`/docs/<mount>/<section>/<path>`). Each entry is a bundled preset
   * (`{ id, preset: "claude-code" | "codex", root, scanRoot?, mount? }`) or a
   * custom source (`{ id, title, mount?, mappings: [...] }`). Data only:
   * relative paths resolve from the project root; absolute paths and `~/`
   * are accepted. The package plugin does all filesystem work at build time
   * and removes stale generated output when entries are removed.
   * @default []
   */
  docSources?: DocSourceEntry[];
  /**
   * Route prefixes served only in the default locale (never locale-prefixed).
   * @default []
   */
  defaultLocaleOnlyPrefixes?: string[];
  /**
   * Footer config (link columns / copyright / taglist), or `false` for no
   * footer.
   * @default false
   */
  footer?: FooterConfig | false;
  /**
   * Primary header navigation items.
   * @default []
   */
  headerNav?: HeaderNavItem[];
  /**
   * Header right-hand-side items (toggles, switchers, links).
   * @default [{ type: "component", component: "theme-toggle" }]
   */
  headerRightItems?: HeaderRightItem[];
  /**
   * Build-time package-owned route injection. When `true`, doc routes are
   * injected from the package (no project-shipped `pages/*.tsx` stubs needed).
   * Set `false` only if your project ships its own doc-route stubs.
   * @default true
   */
  packageOwnedRoutes?: boolean;
  /**
   * Project-root-relative path to a host module exporting
   * `chromeBindings: ChromeHostBindings` (only consumed when
   * `packageOwnedRoutes` is on). Omit to keep the injected chrome shim at its
   * package-default stubs.
   * @default undefined
   */
  chromeBindingsModule?: string;
  /**
   * Project-root-relative path to a host module exporting a named
   * `buildDesignTokenPanelConfig(mode: "light" | "dark")` zdtp `PanelConfig`
   * builder (only consumed when `packageOwnedRoutes` is on, and only relevant
   * when `designTokenPanel` is `true`). When omitted, the panel uses the
   * package-default builder (`@takazudo/zudo-doc/design-token-panel-config`)
   * — derived from the shipped token manifest and the bundled color schemes —
   * so `designTokenPanel: true` works with no host config file. Point this at
   * your own module only when you need a fully custom panel (your own token
   * manifest, your own color schemes).
   * @default undefined (package-default builder is used)
   */
  designTokenPanelConfigModule?: string;
  /**
   * Active theme pack slug. Omitted selects Graphite, except that a config
   * supplying its own `colorSchemes` or setting `colorMode: false` keeps
   * Classic (`"classic"`, the original zudo-doc look — no pack stylesheet
   * loaded) so an authored palette is never overlaid. An explicit slug always
   * wins; `"default"` is an alias for `"graphite"`. Must be a member of the resolved `themePacks` list; an unknown or
   * excluded slug fails the build loudly at plugin setup.
   * @default "graphite" (or "classic" with custom colorSchemes / colorMode: false)
   */
  themePack?: string;
  /**
   * Enable pack cycling and the gallery in Appearance. A floating switcher
   * stays available where the Appearance trigger is absent.
   * @default false
   */
  themePackSwitcher?: boolean;
  /**
   * Enabled pack slugs, in switcher order. `undefined` = all bundled packs:
   * "graphite" first, "classic" second, then the bundled registry
   * in canonical (alphabetical-by-slug) order. An explicit list is
   * authoritative — may omit any pack, reorder freely; duplicates/unknown
   * slugs fail loudly. Graphite is never inserted implicitly: a list that
   * excludes it needs an explicit `themePack` (e.g. `themePack: "classic"`,
   * `themePacks: ["classic"]` for Classic only). A `"default"` entry is the
   * alias for `"graphite"`.
   * @default undefined
   */
  themePacks?: string[];

  // ── Escape hatches (non-serializable / data overrides) ───────────────────

  /**
   * Replace the default docs-frontmatter zod schema builder entirely. When
   * omitted, `zudoDoc()` builds the default schema
   * (`@takazudo/zudo-doc/docs-schema`), governance-aware from `tagGovernance`
   * + `tagVocabularyEntries`.
   * @default undefined (package default `buildDocsSchema` is used)
   */
  buildDocsSchema?: () => ZodType;
  /**
   * Override the color-scheme palette map. When omitted, the two shipped
   * schemes (`@takazudo/zudo-doc/color-schemes-defaults` — Default Light /
   * Default Dark) are used.
   * @default undefined (`defaultColorSchemes` is used)
   */
  colorSchemes?: Record<string, ColorScheme>;
  /**
   * Override individual UI strings by locale and key. Shipped en/ja/de
   * defaults (`@takazudo/zudo-doc/i18n-defaults`) are retained for keys the
   * project does not supply.
   * @default undefined (`defaultTranslations` is used)
   */
  translations?: PresetTranslations;
  /**
   * Override the directive → JSX-component-name map (`markdown.features.directives`).
   * When omitted, the canonical seven
   * (`@takazudo/zudo-doc/directive-vocabulary-defaults`) are used.
   * @default undefined (`defaultDirectiveVocabulary` is used)
   */
  directives?: DirectiveVocabulary;
  /**
   * The tag-vocabulary ENTRIES array (distinct from the boolean `tagVocabulary`
   * gate). Threaded into the route-context virtual module and consulted by the
   * governance-aware default schema builder.
   * @default []
   */
  tagVocabularyEntries?: readonly PresetTagVocabularyEntry[];

  // ── Shell passthrough fields ─────────────────────────────────────────────

  /**
   * Dev/preview server port.
   * @default 4321
   */
  port?: number;
  /**
   * Deploy-target adapter package name (e.g.
   * `"@takazudo/zfb-adapter-cloudflare"`). Omit for a pure static build.
   * @default undefined (pure static build)
   */
  adapter?: string;
  /**
   * zfb bundler options (`exclude` / `mainFields` / `external`) — passed
   * through verbatim when set.
   * @default undefined
   */
  bundle?: BundleConfig;
  /**
   * zudo-wind configuration override. Package defaults are supplied through
   * a zfb preset and zfb recursively merges this user value over them; `false`
   * disables wind generation.
   * @default undefined (the zudo-doc preset defaults apply)
   */
  wind?: WindConfig | false;
  /**
   * Build-only gate that fails `zfb build` when a collection entry falls
   * back to `<pre data-zfb-content-fallback>` (mirrors zfb's
   * `Config::strict_content_bridge`, zfb 2.0.0). Omit to leave zfb's own
   * default (`false`) in effect.
   * @default undefined (zfb's own default, `false`, applies)
   */
  strictContentBridge?: boolean;
}

// ---------------------------------------------------------------------------
// zudoDoc — the documented single-entry API.
// ---------------------------------------------------------------------------

/**
 * Build a complete `ZfbConfig` from user config, defaulting every field.
 *
 * ```ts
 * export default defineConfig(zudoDoc({ siteName: "My Docs" }));
 * ```
 *
 * @param user Partial config; every field has a documented default. See
 *   {@link ZudoDocConfig}.
 * @returns A complete `ZfbConfig` — spread nothing; pass it straight to
 *   `defineConfig`.
 */
export function zudoDoc(user: ZudoDocConfig = {}): ZfbConfig {
  assertCategoryIcons(user);
  if ("headingIdStrategy" in user) {
    throw new TypeError(
      "headingIdStrategy is no longer supported; heading IDs are always hierarchical",
    );
  }

  if ("githubAutolinksRepo" in user) {
    throw new TypeError(
      "githubAutolinksRepo is no longer supported; the githubAutolinks markdown feature was removed",
    );
  }

  if ("findInPage" in user) {
    throw new TypeError(
      "findInPage is no longer supported; the find-in-page bar was removed in 11.0.0, so remove the findInPage key from your zudoDoc() settings",
    );
  }

  // Peel the non-serializable / data overrides and shell fields off `user`
  // first so they never pollute the merged `settings` object (which is
  // JSON-serialized into the routes plugin's virtual module). `settingsOverrides`
  // is the remaining serializable subset merged over DEFAULT_SETTINGS.
  const {
    port,
    adapter,
    bundle,
    wind,
    strictContentBridge,
    buildDocsSchema: userBuildDocsSchema,
    colorSchemes: userColorSchemes,
    translations: userTranslations,
    directives: userDirectives,
    tagVocabularyEntries: userTagVocabularyEntries,
    ...settingsOverrides
  } = user;

  // Shallow (top-level) merge, user wins. A supplied nested object (colorMode,
  // metaTags, footer, …) replaces the default wholesale — not deep-merged.
  // Nested objects with optional keys (for example assetViewerIndexing) get
  // their per-key defaults at the read site; this merge never fills them.
  // `settingsOverrides` is a Partial<Settings>.
  const settings: Settings = { ...DEFAULT_SETTINGS, ...settingsOverrides };
  assertClientRouterFallback(settings.clientRouterFallback);
  // Omitted pack → Graphite, except authored palettes (custom colorSchemes /
  // colorMode:false) keep the no-stylesheet Classic path. Normalized once
  // here so every downstream consumer sees a concrete slug.
  settings.themePack = resolveConfiguredThemePack({
    themePack: settings.themePack,
    colorMode: settings.colorMode,
    customColorSchemes:
      userColorSchemes !== undefined &&
      userColorSchemes !== null &&
      userColorSchemes !== defaultColorSchemes,
  });

  // Validate both prefixes at config resolution, before route injection or
  // filesystem scanning can observe an unsafe/colliding path.
  assertValidAssetViewerSettings(
    settings.assetViewerDir,
    settings.assetViewerRoutePrefix,
  );

  // A version slug rides through `version-availability/index.ts`'s
  // comma-joined `data-doc-unavailable-versions` client payload unescaped
  // (issue #3243 locked a flat list over JSON-in-attribute). A slug
  // containing a comma would serialize ambiguously and desync from the real
  // `data-version-slug` DOM value on the client (#3244 codex review finding
  // 2) — reject it here, rather than re-encoding the wire format. Also
  // enforced inside `zudoDocPreset()` itself (see that call below) since the
  // preset is separately callable as documented public API.
  assertNoCommaInVersionSlugs(settings.versions);

  // An empty-string `logo`/`favicon` (including a `favicon` object slot)
  // silently resolves to "the current document" per the HTML spec (#3471) —
  // reject it here, at config resolution. Also enforced inside
  // `zudoDocPreset()` itself (see that call below) since the preset is
  // separately callable as documented public API.
  assertNoEmptyStringFaviconOrLogo(settings);

  // A malformed `headerBrand` would otherwise render a mask of `undefined` or
  // an empty path in every header. Also enforced inside `zudoDocPreset()`
  // itself since the preset is separately callable as documented public API.
  assertValidHeaderBrand(settings);

  // A malformed `home.image` would otherwise render a broken or off-origin
  // hero picture. Also enforced inside `zudoDocPreset()`.
  assertValidHomeImage(settings);
  assertValidLocaleOgImages(settings);
  assertValidHomeSections(settings);

  // A malformed `contentSignals` would otherwise drop the robots.txt signal silently.
  assertValidContentSignals(settings);

  // `designTokenPanel: true` + `bundleZdtp: false` mounts the package panel on
  // top of a stubbed `zdtp-loader` — a guaranteed runtime throw (#4261). Also
  // enforced inside `zudoDocPreset()` itself (see that call below) since the
  // preset is separately callable as documented public API.
  assertZdtpBundlingConsistent(settings);

  // A non-integer or ≤ 0 `searchMaxBodyLength` would silently produce a
  // wrongly-sized (or infinitely-looping, for ≤ 0) search index rather than
  // failing at config resolution. Also enforced inside `zudoDocPreset()`
  // itself (see that call below) since the preset is separately callable as
  // documented public API (zudolab/zudo-doc#4407).
  assertValidSearchMaxBodyLength(settings.searchMaxBodyLength);

  // Guard JavaScript callers as well as typed config users; the preset checks
  // again because it is also a public, directly-callable entry point.
  assertAgentDocsConsistent(settings);

  const fragment = zudoDocPreset({
    settings,
    buildDocsSchema:
      userBuildDocsSchema ??
      (() =>
        defaultBuildDocsSchema({
          tagGovernance: settings.tagGovernance,
          // `tagVocabulary: false` disables vocabulary metadata (and therefore
          // strict membership); ID syntax validation applies either way.
          tagVocabulary: settings.tagVocabulary ? (userTagVocabularyEntries ?? []) : false,
        })),
    directiveVocabulary: userDirectives ?? defaultDirectiveVocabulary,
    translations: mergeDefaultTranslations(userTranslations),
    colorSchemes: userColorSchemes ?? defaultColorSchemes,
    tagVocabulary: userTagVocabularyEntries ?? [],
  });

  const { bundle: presetBundle, ...presetConfig } = fragment;
  // MCP needs explicit main fields for the SDK's CJS-only AJV imports. Keep
  // this MCP-only: default/static configs retain the exact caller bundle shape.
  const resolvedBundle =
    settings.mcp === true
      ? withMcpMainFields(bundle, presetBundle)
      : bundle;

  return {
    // ── Host-owned shell fields ──────────────────────────────────────────
    port: port ?? 4321,
    base: settings.base,
    ...(adapter ? { adapter } : {}),
    ...(resolvedBundle ? { bundle: resolvedBundle } : {}),
    ...(wind !== undefined ? { wind } : {}),
    ...(strictContentBridge !== undefined ? { strictContentBridge } : {}),

    // ── Preset-owned fields (collections, plugins, markdown, …) ──────────
    ...presetConfig,
    // The preset's `markdown.features` intentionally uses the loose Record
    // shape (the exact shape zfb's config shim binds against); the engine's
    // strict `MarkdownFeaturesConfig` is a structural subset of it. Every
    // other preset field type-checks against `ZfbConfig` directly, so only
    // `markdown` needs this single documented bridge — `satisfies ZfbConfig`
    // below keeps full strict checking on all the rest.
    markdown: presetConfig.markdown as ZfbConfig["markdown"],
  } satisfies ZfbConfig;
}
