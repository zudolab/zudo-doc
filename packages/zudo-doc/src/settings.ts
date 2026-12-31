// settings.ts — pure Settings interfaces exported as `@takazudo/zudo-doc/settings`.
//
// Moved from the showcase's `src/config/settings-types.ts` into the shared
// package as part of the package-first migration (epic #2321, S4 #2327).
//
// The showcase project keeps its concrete `settings` object in
// `src/config/settings.ts` using `satisfies Settings`. This file ships
// ONLY the type definitions — no runtime values, no project-specific data.
// Generated projects will import `Settings` from here and use it to
// type-check their own `settings` object.

import type { DateFormatPattern } from "./format-date/index.js";
import type { DocSourceEntry } from "./doc-sources/types.js";
import type { CategoryListOptions } from "./category-list/model.js";

/**
 * Tag governance enforcement level.
 *
 * - `"off"`    — valid unregistered IDs are allowed and are not audit findings. Labels, translations and groups still apply when `tagVocabulary` is on.
 * - `"warn"`   — tag audit reports unknown tags but the build still passes.
 * - `"strict"` — unknown tags fail `pnpm check` / `pnpm build` via Zod.
 *
 * Independent of `tagVocabulary`: `tagGovernance` decides membership only,
 * while `tagVocabulary` decides whether vocabulary metadata (labels, locale
 * labels, groups) is available. The tag ID grammar applies in every mode.
 */
export type TagGovernanceMode = "off" | "warn" | "strict";

export type {
  TagVocabularyEntry,
  TagVocabularyLocaleEntry,
} from "./route-context-payload/types.js";

export interface HeaderNavChildItem {
  label: string;
  labelKey?: string;
  path: string;
  categoryMatch?: string;
  /**
   * Whether links built from this item's `path` carry the active `/v/{version}`
   * prefix. `false` targets a route that has no versioned counterpart (e.g. an
   * external-style resources page) so its href must stay unversioned even when
   * rendered under an active version. Default `true`.
   */
  versioned?: boolean;
}

export interface HeaderNavItem extends HeaderNavChildItem {
  children?: HeaderNavChildItem[];
}

export type HeaderRightBuiltinComponentName =
  | "theme-toggle"
  | "language-switcher"
  | "version-switcher"
  | "github-link"
  | "search";

/**
 * Serializable component name. Built-ins remain suggested, while host-owned
 * names resolve through `ChromeHostBindings.headerRightComponents`.
 */
export type HeaderRightComponentName =
  | HeaderRightBuiltinComponentName
  | (string & {});

export type HeaderRightTriggerName = "design-token-panel" | "ai-chat";

export interface HeaderRightComponentItem {
  type: "component";
  component: HeaderRightComponentName;
}

export interface HeaderRightTriggerItem {
  type: "trigger";
  trigger: HeaderRightTriggerName;
}

export interface HeaderRightLinkItem {
  type: "link";
  href: string;
  label?: string;
  ariaLabel?: string;
  icon?: "github";
}

export interface HeaderRightHtmlItem {
  type: "html";
  html: string;
}

export type HeaderRightItem =
  | HeaderRightComponentItem
  | HeaderRightTriggerItem
  | HeaderRightLinkItem
  | HeaderRightHtmlItem;

export interface BodyFootUtilAreaConfig {
  docHistory?: boolean;
  viewSourceLink?: boolean;
}

export interface ColorModeConfig {
  defaultMode: "light" | "dark";
  lightScheme: string;
  darkScheme: string;
  respectPrefersColorScheme: boolean;
}

export interface LocaleConfig {
  label: string;
  dir: string;
  /**
   * Optional home-page hero description for this locale. When omitted, the
   * home page falls back to `settings.siteDescription`; an empty string is
   * intentional and renders a blank description.
   */
  description?: string;
  /** Serializable Markdown introduction. Empty disables the home fallback. @default undefined */
  introMarkdown?: string;
  /** Sitemap title override. Blank restores the translated default. @default undefined */
  sitemapHeading?: string;
  /**
   * Link-preview image (og:image / twitter:image) for this locale's pages, a
   * root-absolute site path. Overrides `metaTags.ogImage`; `false` emits none
   * for this locale. A page's `og_image` frontmatter still wins.
   * @default undefined
   */
  ogImage?: string | false;
}

export interface FooterLinkItem {
  label: string;
  href: string;
  locales?: Record<string, { label: string }>;
}

export interface FooterLinkColumn {
  title: string;
  items: FooterLinkItem[];
  locales?: Record<string, { title: string }>;
}

/**
 * Per-locale overrides for the footer taglist labels.
 *
 * `title`        — overrides `taglist.title` on this locale.
 * `groupTitles`  — per-group title overrides keyed by vocabulary `group`.
 */
export interface FooterTaglistLocaleConfig {
  title?: string;
  groupTitles?: Record<string, string>;
}

/**
 * Opt-in footer tag index.
 *
 * Renders one or more columns of tag links inside the existing footer grid.
 * Off by default: when `enabled: false` (or the field is omitted entirely),
 * the footer renders unchanged.
 *
 * - `groupBy: "group"` — one column per vocabulary `group`, in the order the
 *   groups first appear in `tag-vocabulary.ts`. Each column's title comes from
 *   `groupTitles[group]`, falling back to a capitalised version of the group
 *   name.
 * - `groupBy: "flat"` — a single column titled `title` listing every tag
 *   sorted by label. This is also the fallback when vocabulary metadata is
 *   disabled (`tagVocabulary: false`); `tagGovernance` does not affect it.
 */
export interface FooterTaglistConfig {
  enabled: boolean;
  /** Column title used in flat mode (and as fallback for ungrouped tags). */
  title?: string;
  /** Default `"group"` when the vocabulary is active, otherwise forced to `"flat"`. */
  groupBy?: "group" | "flat";
  /** English (default-locale) group titles, e.g. `{ type: "By type" }`. */
  groupTitles?: Record<string, string>;
  /** Locale-specific overrides for `title` and `groupTitles`. */
  locales?: Record<string, FooterTaglistLocaleConfig>;
}

export interface FooterConfig {
  links: FooterLinkColumn[];
  /** Copyright text displayed at the bottom of the footer. HTML is supported. */
  copyright?: string;
  /** Opt-in footer tag index. Off by default. */
  taglist?: FooterTaglistConfig;
}

export type HtmlPreviewLoading = "eager" | "visible" | "manual";

export interface HtmlPreviewConfig {
  /** Default for previews without an explicit loading prop. @default "eager" */
  loading?: HtmlPreviewLoading;
  /** Raw HTML injected into <head> (links, meta, fonts) */
  head?: string;
  /** CSS injected as <style> after preflight */
  css?: string;
  /** JS injected as <script> before </body> */
  js?: string;
}

export interface FrontmatterPreviewConfig {
  /**
   * Completely replaces the default ignore list.
   * When set, `extraIgnoreKeys` is ignored.
   */
  ignoreKeys?: string[];
  /**
   * Additional keys to ignore on top of the defaults.
   * Has no effect when `ignoreKeys` is also set.
   */
  extraIgnoreKeys?: string[];
}

/**
 * Controls which generated asset-viewer pages participate in index outputs.
 *
 * Each key is independently opt-in; omitted keys are treated as `false` by
 * the corresponding consumer. The enclosing setting may also be `false` to
 * keep all generated asset pages out of indexes.
 */
export interface AssetViewerIndexingConfig {
  search?: boolean;
  llmsTxt?: boolean;
  sitemap?: boolean;
}

/** Home-page layout options used by the package-owned root and locale routes. */
export interface HomeConfig {
  /** Widen the home content band for larger multi-column navigation grids. */
  wide?: boolean;
  /** Optional serializable Markdown below the home identity. @default "" */
  introMarkdown?: string;
  /** Sitemap title; blank uses the translated package label. @default "" */
  sitemapHeading?: string;
  /**
   * Full-colour picture drawn in the home hero in place of the logo. Omitted
   * keeps the logo. See {@link HomeImageConfig}.
   * @default undefined
   */
  image?: HomeImageConfig;
  /**
   * How `image` is placed in the hero. `"logo"` uses the logo's box (320px);
   * `"large"` a 560px box beside the title; `"banner"` a full-width picture
   * above the centred title; `"backdrop"` the picture behind the title, cropped
   * to cover, with the copy on a readable panel. Ignored without `image`.
   * @default "logo"
   */
  imageLayout?: HomeImageLayout;
  /**
   * Optional navigation recipe that replaces the legacy sitemap block: exactly
   * one `site-tree` section, at most one `doc-cards` section and any number of
   * `category-list` sections, in any order. Omitted keeps the legacy home page
   * (sitemap heading + tree).
   * See {@link HomeSection}.
   * @default undefined
   */
  sections?: readonly HomeSection[];
}

/** Placement of the `home.image` picture in the home hero. */
export type HomeImageLayout = "logo" | "large" | "banner" | "backdrop";

/** Per-locale presentation overrides for a home section heading/description. */
export interface HomeSectionLocaleText {
  heading?: string;
  description?: string;
}

/**
 * Selected document cards: entry points to existing documents, resolved from
 * canonical published slugs (e.g. `"getting-started/introduction"`) in order.
 * Unknown, duplicate and no-page references produce no card.
 */
export interface HomeDocCardsSection {
  type: "doc-cards";
  /** Section heading. Blank/omitted uses the translated "Start here" label. */
  heading?: string;
  /** Short plain-text line under the heading. */
  description?: string;
  /** Ordered canonical document slugs. */
  docs: readonly string[];
  /** Per-locale heading/description overrides keyed by locale code. */
  locales?: Readonly<Record<string, HomeSectionLocaleText>>;
}

/** The canonical site tree (categories → documents). */
export interface HomeSiteTreeSection {
  type: "site-tree";
  /** Section heading. Blank/omitted uses the sitemap heading chain. */
  heading?: string;
  /** Short plain-text line under the heading. */
  description?: string;
  /** `"described"` shows descriptions and document counts. @default "default" */
  variant?: "default" | "described";
  /** Per-locale heading/description overrides keyed by locale code. */
  locales?: Readonly<Record<string, HomeSectionLocaleText>>;
}

/** Per-locale overrides for a `category-list` home section. */
export interface HomeCategoryListLocaleText extends HomeSectionLocaleText {
  archiveLabel?: string;
}

/**
 * Documents from one category (a blog, a numbered note tray or an ordinary
 * category) as cards or a two-column list, with a link to the full category.
 * Repeatable. A category with no visible documents renders no section at all.
 * See `CategoryListOptions` (`@takazudo/zudo-doc/category-list`) for every
 * option and its default.
 */
export interface HomeCategoryListSection extends CategoryListOptions {
  type: "category-list";
  /** Section heading. Blank/omitted uses the category's own label. */
  heading?: string;
  /** Short plain-text line under the heading. */
  description?: string;
  /** Per-locale heading/description/archiveLabel overrides keyed by locale code. */
  locales?: Readonly<Record<string, HomeCategoryListLocaleText>>;
}

export type HomeSection = HomeDocCardsSection | HomeSiteTreeSection | HomeCategoryListSection;

/**
 * Full-colour home hero image (`home.image`). Rendered as a real `<img>` in
 * the box the logo occupies (320px wide, 1200:630, fluid on narrow screens)
 * with `object-fit: contain`. Unlike a `logo` path it is never masked, so it
 * keeps its own colours.
 */
export interface HomeImageConfig {
  /** Root-absolute site path (e.g. `"/img/hero.png"`), prefixed with `base`. External URLs are rejected. */
  src: string;
  /** Alternative text. Defaults to `""` because the site name is printed beside the image. */
  alt?: string;
  /** Intrinsic width in pixels (positive integer). Give together with `height`. */
  width?: number;
  /** Intrinsic height in pixels (positive integer). Give together with `width`. */
  height?: number;
  /** Root-absolute site path shown instead of `src` while the site is in dark colour mode. */
  darkSrc?: string;
}

export type TagPlacement = "after-title" | "before-pager";

/** Per-role date-format patterns. Each key independently opts into a pattern. */
export interface DateFormatRoles {
  full?: DateFormatPattern;
  monthDay?: DateFormatPattern;
  year?: DateFormatPattern;
  yearMonth?: DateFormatPattern;
  numericMonthDay?: DateFormatPattern;
}

export interface DateFormatConfig extends DateFormatRoles {
  /** Per-locale overrides. Each locale's roles merge over the top-level roles. */
  locales?: Record<string, DateFormatRoles>;
}

/** A bare pattern sets the `full` role only; a `DateFormatConfig` sets roles individually. */
export type DateFormatSetting = DateFormatPattern | DateFormatConfig;

/**
 * Every role resolved to a concrete pattern for ONE locale — the shape the
 * chrome threads into renderers and islands as the optional `dateFormats`
 * prop. Produced by `resolveDateFormats` at SSR time; islands never see the
 * raw `DateFormatSetting`, because the per-locale layering is not re-run in
 * the browser (see `chrome/derive`'s `deriveDateFormats`).
 */
export type ResolvedDateFormats = Required<DateFormatRoles>;

export interface VersionConfig {
  /** Version identifier, used in URL path (e.g., "1.0", "v1") */
  slug: string;
  /** Display label (e.g., "1.0.0", "Version 1") */
  label: string;
  /** Content directory for this version's English docs */
  docsDir: string;
  /** Per-locale content directories for this version */
  locales?: Record<string, { dir: string }>;
  /** Banner text shown on versioned pages (e.g., "unmaintained", "unreleased") */
  banner?: "unmaintained" | "unreleased" | false;
}

export interface ChangelogConfig {
  /** Directory containing one MDX/MD changelog page per released version. */
  sourceDir: string;
  /** File to overwrite with the generated CommonMark changelog. */
  outputFile: string;
  /** Optional package/project label used in the generated preamble. */
  packageName?: string;
  /** Document heading. Defaults to "Changelog". */
  title?: string;
}

/**
 * Content Signals (https://contentsignals.org) declared in the `User-agent: *`
 * group of `robots.txt`. `true` renders `yes`, `false` renders `no`, and an
 * omitted key expresses no preference for that use.
 */
export interface ContentSignalsConfig {
  /** Building a search index and providing search results (not AI-generated search summaries). */
  search?: boolean;
  /** Inputting content into AI models, such as retrieval, grounding or agent use. */
  aiInput?: boolean;
  /** Training or fine-tuning AI models. */
  aiTrain?: boolean;
}

export interface MetaTagsConfig {
  /** Emit <meta name="description">. Default true. */
  description: boolean;
  /** Emit <meta name="keywords"> with a comma-separated string. false = omit. Default false. */
  keywords: string | false;
  /** og:image (and twitter:image) path. false = omit. Default false. Showcase: '/img/social-card.png'. */
  ogImage: string | false;
  /** Emit og:site_name. Default true (preserves current og:site_name). */
  ogSiteName: boolean;
  /** TwitterCard type. false = omit entire twitter:card block. Default false. Showcase: 'summary_large_image'. */
  twitterCard: "summary" | "summary_large_image" | false;
  /** twitter:site handle (e.g. '@yourbrand'). Optional. */
  twitterSite?: string;
  /** twitter:creator handle. Optional. */
  twitterCreator?: string;
}

/**
 * Explicit favicon link set. Each key maps to one `<link rel="icon">` slot of
 * the default four-file convention, and **only the supplied keys are emitted**
 * — that is how a project whose `public/` has no `favicon.ico` stops shipping
 * a 404ing link. Emission order is fixed (`svg → ico → png32 → png16`)
 * regardless of key order in the object; `{}` emits nothing.
 *
 * Values starting with `/` are passed through `withBase()`; anything else
 * (`data:`, `https://…`) is emitted verbatim. The `"auto"` sentinel is a
 * whole-`favicon` value only — it is not meaningful inside this object. An
 * empty-string slot (e.g. `{ ico: "" }`) throws a `TypeError` naming the
 * slot at config resolution rather than being emitted (#3471) — `{}` (no
 * slots at all) stays valid and emits nothing.
 */
export interface FaviconConfig {
  svg?: string;
  png32?: string;
  png16?: string;
  ico?: string;
}

/**
 * Opt-in header brand icon rendered before the site name in the header logo
 * anchor. The icon is painted as a `currentColor` CSS mask, so it follows the
 * site-name ink in every color scheme and theme pack; it is decorative
 * (`aria-hidden`) and the anchor's accessible name stays the site name.
 *
 * `icon` values starting with `/` are passed through `withBase()`; anything
 * else (`data:`, `https://…`) is used verbatim. The value must be a non-empty
 * string — anything else throws a `TypeError` at config resolution.
 */
export interface HeaderBrandConfig {
  icon: string;
}

/**
 * Site-wide custom `<head>` extras injected into every page via
 * {@link HeadWithDefaults}. All fields are JSON-serializable (no VNodes or
 * callables) — settings objects are `JSON.stringify`'d in the
 * route-injection path (`@takazudo/zudo-doc/plugins/routes`), so
 * non-serializable values would be silently dropped.
 *
 * Emit order: preconnect → preload → stylesheets → alternateLinks → meta.
 *
 * Note: `HtmlPreviewConfig.head` (a raw-HTML string scoped to the
 * HTML-preview iframe sandbox, see {@link HtmlPreviewConfig}) is unrelated
 * to this interface — that field injects content only into the preview
 * sandbox, not the page `<head>`. This interface is site-wide.
 */
export interface SiteHeadConfig {
  preconnect?: { href: string; crossorigin?: "anonymous" | "use-credentials" }[];
  stylesheets?: { href: string; crossorigin?: "anonymous" | "use-credentials"; media?: string; async?: boolean }[];
  preload?: { href: string; as: string; type?: string; crossorigin?: "anonymous" | "use-credentials" }[];
  meta?: { name?: string; property?: string; content: string }[];
  alternateLinks?: { rel: string; href: string; type?: string; title?: string }[];
}

/**
 * The full zudo-doc project settings interface.
 *
 * Consumer projects declare their concrete settings object using `satisfies Settings`
 * to get type-checking against this interface:
 *
 * ```ts
 * import type { Settings } from "@takazudo/zudo-doc/settings";
 * export const settings = { ... } satisfies Settings;
 * ```
 */
export interface Settings {
  colorScheme: string;
  colorMode: ColorModeConfig | false;
  siteName: string;
  siteDescription: string;
  /**
   * Home-hero logo. `"auto"` (the default when omitted) renders a generated
   * deterministic SVG seeded by `siteName`; a path string (e.g.
   * `"/img/logo.svg"`) renders that asset as a theme-adaptive CSS mask;
   * `false` hides the logo block entirely. The empty string `""` throws a
   * `TypeError` at config resolution instead of silently rendering a mask
   * of an empty path — pass `false` or omit the field instead (#3471).
   */
  logo?: string | false;
  /**
   * Favicon links. Omitted (the default) emits the four-file convention
   * (`/favicon.svg`, `/favicon.ico`, `/favicon-32x32.png`,
   * `/favicon-16x16.png`); `"auto"` emits one inline SVG data-URL icon
   * generated from `siteName` (the same glyph `logo: "auto"` renders); any
   * other string emits one link with the `type` inferred from its extension;
   * a {@link FaviconConfig} object emits only the slots it supplies; `false`
   * emits no favicon links at all. The empty string `""` (top-level or any
   * `FaviconConfig` slot) throws a `TypeError` at config resolution instead
   * of silently emitting `<link rel="icon" href="">`, which the HTML spec
   * resolves to the current document — pass `false` or omit instead (#3471).
   */
  favicon?: string | FaviconConfig | false;
  /**
   * Header brand icon shown before the site name in the header logo anchor.
   * Omitted or `false` (the default) renders the site name alone, exactly as
   * before; a {@link HeaderBrandConfig} renders its `icon` as a decorative
   * `currentColor` mask. Invalid values (`true`, a non-object, an array, a
   * missing/non-string/empty `icon`) throw a `TypeError` at config resolution.
   */
  headerBrand?: false | HeaderBrandConfig;
  base: string;
  trailingSlash: boolean;
  /** Package-owned home-page layout. Narrow when omitted. */
  home?: HomeConfig;
  /** Top-level category slugs hidden from the package home-page grid and the `<SiteTreeNav />` MDX tag. Nothing hidden when omitted. */
  siteTreeNavIgnore?: string[];
  /** Exact full category slugs to start collapsed at any depth in home and MDX SiteTreeNav. Defaults to `[]`. */
  siteTreeNavInitiallyCollapsed?: string[];

  /**
   * One icon family and explicit canonical top-level category slugs.
   * Unassigned categories retain the double chevron.
   * @default false
   */
  categoryIcons?: import("./category-icons/index.js").CategoryIcons;
  /** Top-level category slugs moved from the package home-page grid into the secondary link row under it. Nothing moved when omitted. */
  siteTreeNavSecondary?: string[];
  /** Minify production HTML output from `zfb build`. Defaults to `true` when omitted. */
  minifyHtml?: boolean;
  docsDir: string;
  /**
   * Route slug (no leading/trailing slashes, e.g. `"getting-started"` or
   * `"overview/getting-started"`) of the doc page the versions page links to
   * as "latest docs" / each past version's docs entry point. Not validated at
   * runtime — an invalid slug simply 404s. Optional (recently-added field) so
   * existing complete `Settings` literals built outside `zudoDoc()` keep
   * compiling unchanged; defaults to `"getting-started"` when omitted.
   */
  entryDocSlug?: string;
  /**
   * Date-format override — a bare pattern setting the `full` role only, or a
   * `DateFormatConfig` setting roles (and per-locale overrides) individually.
   * Optional (recently-added field) so existing complete `Settings` literals
   * built outside `zudoDoc()` keep compiling unchanged; defaults to `"locale"`
   * (today's `Intl` behaviour) when omitted.
   */
  dateFormat?: DateFormatSetting;
  defaultLocale: string;
  locales: Record<string, LocaleConfig>;
  mermaid: boolean;
  transclude: boolean;
  noindex: boolean;
  /**
   * Content Signals for `robots.txt` — see {@link ContentSignalsConfig}.
   * Optional so complete `Settings` literals built outside `zudoDoc()` keep
   * compiling; absent and `false` both publish no `Content-Signal` line.
   */
  contentSignals?: ContentSignalsConfig | false;
  editUrl: string | false;
  githubUrl: string | false;
  siteUrl: string;
  metaTags: MetaTagsConfig;
  /**
   * Site-wide custom `<head>` extras — see {@link SiteHeadConfig}.
   *
   * Optional. When absent (the common case), no extra elements are emitted and
   * the page output is byte-identical to the pre-2.0.1 baseline (the #2425
   * route-injection byte-hashes remain green).
   *
   * Note: the iframe-scoped `htmlPreview.head` ({@link HtmlPreviewConfig.head})
   * is unrelated to this field — it targets only the HTML-preview sandbox.
   */
  head?: SiteHeadConfig;
  sitemap: boolean;
  docMetainfo: boolean;
  /** Metadata fields shown in the doc metadata area; omitted uses all three. */
  docMetainfoFields?: Array<"created" | "updated" | "author">;
  docTags: boolean;
  tagPlacement: TagPlacement;
  tagGovernance: TagGovernanceMode;
  tagVocabulary: boolean;
  llmsTxt: boolean;
  /** Generate the package-owned static agent documentation feed. */
  agentExport?: boolean;
  /** Show the Copy Markdown action on eligible document pages by default. */
  copyMarkdown?: boolean;
  /** Add the stateless read-only MCP endpoint; requires agentExport. */
  mcp?: boolean;
  changelogs?: ChangelogConfig[] | false;
  math: boolean;
  cjkFriendly: boolean;
  onBrokenMarkdownLinks: "warn" | "error" | "ignore";
  aiAssistant: boolean;
  aiChatDemoMode: boolean;
  aiChatAllowedOrigins: string[];
  aiChatGlobalDailyLimit: number | false;
  designTokenPanel: boolean;
  /**
   * Bundle `@takazudo/zdtp` into the island build, independently of whether
   * the package panel mounts. Optional with no `DEFAULT_SETTINGS` key — it is
   * resolved at the read site as `bundleZdtp ?? designTokenPanel`. Full
   * contract: `ZudoDocConfig.bundleZdtp` in `config.ts`.
   */
  bundleZdtp?: boolean;
  tocMinDepth: number;
  tocMaxDepth: number;
  /** Defaults to 3000 when omitted. */
  searchMaxBodyLength?: number;
  sidebarResizer: boolean;
  sidebarToggle: boolean;
  tocToggle: boolean;
  /**
   * Reserve the desktop TOC column when a doc has no eligible headings.
   * Optional so existing `satisfies Settings` objects compile without the
   * field. Omitted uses the package default `true` (`DEFAULT_SETTINGS`).
   * Page frontmatter `reserve_toc_space` wins at render time.
   */
  reserveTocSpace?: boolean;
  imageEnlarge: boolean;
  dynamicPageTransition: boolean;
  /**
   * Omit to keep the router default ("animate"). Keep this declaration
   * engine-free for browser payloads. A type test checks ClientRouterProps.
   */
  clientRouterFallback?: "animate" | "swap" | "none";
  frontmatterPreview: FrontmatterPreviewConfig | false;
  docHistory: boolean;
  /** Whether the doc history dropdown UI and related artifacts are enabled. */
  docHistoryUi?: boolean;
  docHistoryExclude: string[];
  /** Whether package-owned viewer pages are generated for public assets. */
  assetViewer: boolean;
  /** Directory under `public/` containing viewable assets. */
  assetViewerDir: string;
  /** URL prefix for generated viewer pages. */
  assetViewerRoutePrefix: string;
  /** Asset paths excluded from viewer generation. */
  assetViewerExclude: string[];
  /** Whether the asset viewer index page is generated. */
  assetViewerIndex: boolean;
  /** Per-output opt-in controls for indexing generated asset pages. */
  assetViewerIndexing: AssetViewerIndexingConfig | false;
  bodyFootUtilArea: BodyFootUtilAreaConfig | false;
  htmlPreview: HtmlPreviewConfig | undefined;
  versions: VersionConfig[] | false;
  /** Files outside `docsDir` baked into nested documentation routes. */
  docSources: DocSourceEntry[];
  defaultLocaleOnlyPrefixes: string[];
  footer: FooterConfig | false;
  headerNav: HeaderNavItem[];
  headerRightItems: HeaderRightItem[];
  /**
   * Build-time package-owned route injection (epic Package-First Finale #2356,
   * ADR `docs/adr/route-injection-seam.md`). When `true` (the **default** when
   * omitted — #2404), the preset adds the `@takazudo/zudo-doc/plugins/routes`
   * plugin, which injects the doc routes from the package instead of requiring
   * project-shipped `pages/*.tsx` stubs.
   *
   * Set explicitly to `false` only if your project ships its own `pages/*.tsx`
   * stubs for every doc route. Any injected route whose URL shape collides with
   * a kept `pages/` stub is silently dropped (user `pages/` wins), so existing
   * stubs are a harmless no-op if you later re-enable this.
   *
   * When `false`, the build warns if documents were indexed but the static
   * route manifest proves no HTML or dynamic host pages were produced.
   * Builds with an adapter or unavailable route evidence are not diagnosed
   * as missing host pages (#4998). No throw — the build succeeds.
   */
  packageOwnedRoutes?: boolean;
  /**
   * Project-root-relative path to a host module that exports host-callable
   * chrome bindings, e.g. `"./src/chrome-bindings.tsx"` (epic #2499, ADR
   * `docs/adr/route-injection-seam.md`, "Host-callables channel"). Only
   * consumed when `packageOwnedRoutes` is on: the routes plugin registers a
   * second virtual module (`virtual:zudo-doc-chrome-bindings`) that
   * RE-EXPORTS this module, so the injected chrome shim (`routes/_chrome.tsx`)
   * can import real host callables — un-stranding `ChromeHostBindings` slots
   * (`frontmatterRenderers`, `buildFrontmatterPreviewEntries`, `SearchWidget`,
   * …) that today silently stay at stub defaults on injected routes.
   *
   * The target module MUST have a named export `chromeBindings` typed
   * `ChromeHostBindings` (from `@takazudo/zudo-doc/factory-context`).
   *
   * - Absent (the default) → the virtual module emits
   *   `export const chromeBindings = {};` — behavior byte-identical to today —
   *   except with `docHistory` on, where it emits
   *   `{ docHistoryMeta }` from a static import of `.zfb/doc-history-meta.json`
   *   (#4708). A host module's own bindings are spread after that default.
   * - Explicitly empty string → build fails loudly at plugin setup.
   * - Present but the resolved file does not exist → the build fails loudly
   *   at plugin setup, naming the resolved absolute path (never a silent
   *   empty fallback).
   * - Present but the resolved path is a directory (e.g. `"."` or `"./src"`)
   *   → the build fails loudly at plugin setup, naming the resolved path.
   *
   * Only the PATH travels through `settings` (a string is serializable data,
   * consistent with the ADR's "virtual module = serializable data only"
   * rule) — the bundler imports the actual callables from the re-exported
   * module.
   *
   * SSR-presentational contract only: client islands defined inside the
   * bindings module are NOT guaranteed to register on injected routes (the
   * virtual re-export is outside zfb's static-import scanner reachability
   * graph — see the ADR for detail).
   */
  chromeBindingsModule?: string;
  /**
   * Project-root-relative path to a host module that exports a named
   * `buildDesignTokenPanelConfig(mode: "light" | "dark")` zdtp PanelConfig
   * builder (#2658, epic Minimal Scaffold #2651). Only consumed when
   * `packageOwnedRoutes` is on: the routes plugin registers a third virtual
   * module (`virtual:zudo-doc-design-token-panel-config`) that RE-EXPORTS
   * this module — identical mechanics to {@link chromeBindingsModule}
   * (mirrors the `chromeBindingsModule` contract exactly).
   *
   * When `designTokenPanel` is `true` and this setting is omitted (the
   * default), the injected `DesignTokenPanelBootstrap` island uses the
   * PACKAGE-DEFAULT builder (`@takazudo/zudo-doc/design-token-panel-config`)
   * — derived from the shipped token manifest (`@takazudo/zudo-doc/theme.css`)
   * and the bundled "Default Light"/"Default Dark" color schemes — so the
   * panel works with NO host config file.
   *
   * - Absent (the default) → the virtual module re-exports the package
   *   default builder — behavior is a fully working panel with the shipped
   *   defaults.
   * - Explicitly empty string → build fails loudly at plugin setup.
   * - Present but the resolved file does not exist → the build fails loudly
   *   at plugin setup, naming the resolved absolute path (never a silent
   *   fallback to the package default).
   * - Present but the resolved path is a directory → the build fails loudly
   *   at plugin setup, naming the resolved path.
   *
   * Only the PATH travels through `settings` (a string is serializable
   * data) — the bundler imports the actual builder from the re-exported
   * module. Irrelevant when `designTokenPanel` is `false`.
   *
   * SCOPE (#3396, bounded by #3414): this setting applies only to pages
   * rendered through the package-injected routes. A doc page rendered by a
   * SELF-CONTAINED host `pages/` stub does not reach the configured island —
   * and, since the panel is configured once per browser session, a stub page
   * mounting the package-default bootstrap used to decide the config for the
   * whole session whenever it was the hard-loaded entry page (#3406).
   *
   * So when this setting is set and the host supplies no explicit
   * `chromeBindings.DesignTokenPanelBootstrap`, stub-rendered pages now mount
   * NO panel island at all (the injected routes still get the configured one,
   * from any entry page). To get a panel on stub-rendered pages too, thread
   * your builder through a client bootstrap and expose its fixed-target,
   * Fragment-wrapped Island server boundary as
   * `chromeBindings.DesignTokenPanelBootstrap` — that boundary wins everywhere
   * and is unaffected by this rule. Do not supply a raw client component. See
   * `docs/adr/route-injection-seam.md`.
   *
   * EDGE CASE (zudolab/zudo-doc#3420, diagnostic added #3428, scoped by
   * #3434/#3435): a locked-manifest host whose kept `pages/` stubs happen to
   * shadow every injected route a READER BROWSES (Decision 6 in
   * `plugins/routes.ts` drops a collided injected route silently — user
   * `pages/` always wins) gets no configured DTP island on any page of its
   * documentation when this setting is set, with no build error.
   * `plugins/routes.ts` now probes for exactly this at plugin setup — if every
   * derived route tagged `includedInDtpShadowDiagnostic` resolves to an
   * existing user `pages/` file, it emits a loud `ctx.logger.warn` naming this
   * gap and the `chromeBindings.DesignTokenPanelBootstrap` workaround above.
   * The denominator deliberately excludes `/404`, `/sitemap.xml`,
   * `/robots.txt` and `/api/ai-chat` — none of them is a documentation page a
   * reader browses, and the two non-HTML ones could never be shadowed by a
   * minimal scaffold, which is what kept the original all-routes form of this
   * check from ever firing (#3434).
   *
   * Three further suppressions: the diagnostic is silent unless
   * `designTokenPanel` is `true` (with the feature off this setting is
   * irrelevant, per the paragraph above — #3435); silent when the resolved
   * `chromeBindingsModule` file already contains the literal token
   * `DesignTokenPanelBootstrap` (a best-effort static text scan — an
   * indirectly-composed override that never spells the name out keeps
   * warning); and a `pages/` file that is an exact default re-export of the
   * shadowed route's OWN package entrypoint
   * (`export { default, paths, frontmatter } from "@takazudo/zudo-doc/routes/…"`)
   * does not count as a shadow at all, because it still reaches the configured
   * bootstrap through `routes/_chrome.tsx` (#3451 — also a best-effort text
   * scan, so a file that reaches the same entrypoint some other way still
   * counts as shadowed). Partial shadowing stays silent: the config still
   * applies on whichever reader-facing routes survive.
   */
  designTokenPanelConfigModule?: string;
  /**
   * Active theme-pack slug (ADR `docs/adr/theme-packs.md`). Omitted resolves
   * to `"graphite"`, or to `"classic"` when the project supplies custom
   * `colorSchemes` or sets `colorMode: false`. `"classic"` is the original
   * zudo-doc look — no pack stylesheet is loaded. `"default"` is an alias
   * for `"graphite"`. Must be a member
   * of the resolved `themePacks` list; an unknown slug fails the build
   * loudly at plugin setup (`src/plugins/routes.ts`).
   */
  themePack?: string;
  /**
   * Enable pack cycling and the gallery in Appearance. A floating switcher
   * stays available where the Appearance trigger is absent.
   */
  themePackSwitcher?: boolean;
  /**
   * Enabled theme-pack slugs, in switcher order. `undefined` = every bundled
   * pack, `"graphite"` first, `"classic"` second, then the rest in
   * canonical (alphabetical-by-slug) order. An explicit list is
   * authoritative: may omit any pack, reorder freely; duplicate or unknown
   * slugs fail the build loudly, and so does a list that excludes the
   * effective `themePack`.
   */
  themePacks?: string[];
}

export type {
  DocSourceAssetSelection,
  DocSourceCustomEntry,
  DocSourceEntry,
  DocSourceFormat,
  DocSourceMapping,
  DocSourceMissingPolicy,
  DocSourcePresetEntry,
  DocSourcePresetName,
} from "./doc-sources/types.js";
