export type {
  HeaderNavChildItem,
  HeaderNavItem,
  HeaderRightItem,
  ColorModeConfig,
  HtmlPreviewConfig,
  LocaleConfig,
  VersionConfig,
  FooterConfig,
  FrontmatterPreviewConfig,
  AssetViewerIndexingConfig,
  BodyFootUtilAreaConfig,
  TagPlacement,
  TagGovernanceMode,
  TagVocabularyEntry,
  MetaTagsConfig,
  FaviconConfig,
  HeaderBrandConfig,
  DateFormatSetting,
  DocSourceEntry,
} from "@takazudo/zudo-doc/settings";
import type {
  DocSourceEntry,
  ContentSignalsConfig,
  HeaderNavItem,
  HeaderRightItem,
  ColorModeConfig,
  HtmlPreviewConfig,
  LocaleConfig,
  VersionConfig,
  FooterConfig,
  FrontmatterPreviewConfig,
  AssetViewerIndexingConfig,
  BodyFootUtilAreaConfig,
  TagPlacement,
  TagGovernanceMode,
  MetaTagsConfig,
  FaviconConfig,
  HeaderBrandConfig,
  DateFormatSetting,
  HomeSection,
  Settings,
} from "@takazudo/zudo-doc/settings";

export const settings = {
  colorScheme: "Default Dark",
  colorMode: {
    defaultMode: "dark",
    lightScheme: "Default Light",
    darkScheme: "Default Dark",
    respectPrefersColorScheme: true,
  } satisfies ColorModeConfig as ColorModeConfig | false,
  categoryIcons: {
    style: "rounded",
    bySlug: { "getting-started": "rocket", guides: "book-open", components: "components" },
  } as const,
  siteName: "zudo-doc",
  siteDescription: "Documentation base framework built with zfb, MDX, zudo-wind, and zudo-react islands." as string,
  // Showcase-only prose; fresh scaffolds keep the package's empty defaults.
  home: {
    wide: false,
    introMarkdown: `## Build your documentation

Start with the **essentials**, then explore the live examples.

- [Getting started](docs/getting-started/)
- [Configuration](docs/guides/configuration/)
- [Markdown features](docs/markdown-features/)`,
    sitemapHeading: "",
    // Composed navigation (cards first, latest blog posts, then the described
    // site tree). Sections render in array order; `category-list` entries are
    // repeatable. Omit `sections` for the legacy sitemap block that fresh
    // scaffolds keep.
    sections: [
      {
        type: "doc-cards",
        heading: "Start here",
        docs: [
          "getting-started/introduction",
          "getting-started/installation",
          "getting-started/writing-docs",
          "guides/configuration",
          "getting-started/structuring-navigations",
          "guides/deployment",
        ],
        locales: { ja: { heading: "まずはここから" } },
      },
      {
        // Dated note tray → cards led by the publication date (#4802).
        type: "category-list",
        category: "blog",
        layout: "cards",
        limit: 3,
        heading: "Latest posts",
        description: "Notes from building and maintaining zudo-doc.",
        showTags: true,
        showCount: true,
        archiveLabel: "See all posts",
        locales: {
          ja: {
            heading: "最新の記事",
            description: "zudo-doc の開発と運用のメモ。",
            archiveLabel: "記事一覧へ",
          },
        },
      },
      {
        type: "site-tree",
        variant: "described",
      },
    ] as HomeSection[],
  },
  // Showcase keeps its hand-drawn asset; downstream default is "auto" (generated SVG).
  logo: "/img/logo.svg" as string | false,
  // Explicit object form of the four canonical paths — output byte-identical to the
  // omitted default (#3460's equivalence test pins this); demonstrates the FaviconConfig shape.
  favicon: {
    svg: "/favicon.svg",
    ico: "/favicon.ico",
    png32: "/favicon-32x32.png",
    png16: "/favicon-16x16.png",
  } satisfies FaviconConfig as string | FaviconConfig | false,
  headerBrand: { icon: "/img/brand/zudo-doc-symbol.svg" } as false | HeaderBrandConfig,
  base: "/",
  trailingSlash: true as boolean,
  minifyHtml: true as boolean,
  docsDir: "src/content/docs",
  entryDocSlug: "getting-started",
  // Explicit at the package default — see /docs/guides/configuration for the
  // token-pattern and per-role/per-locale DateFormatConfig shape.
  dateFormat: "locale" as DateFormatSetting,
  defaultLocale: "en" as const,
  locales: {
    ja: {
      label: "JA",
      dir: "src/content/docs-ja",
      description: "zfb・MDX・zudo-wind・zudo-react を使ったドキュメントフレームワーク。",
      introMarkdown: `## ドキュメントを作る

**基本的な使い方**を学んでから、実際の表示例を試せます。

- [はじめに](docs/getting-started/)
- [設定](docs/guides/configuration/)
- [Markdown 機能](docs/markdown-features/)`,
      sitemapHeading: "",
    },
  } satisfies Record<string, LocaleConfig>,
  mermaid: true,
  // Showcase demonstrates the package's transclusion setting with the live,
  // non-routed fixtures on the EN and JA transclude documentation pages.
  transclude: true,
  noindex: false as boolean, // When true, adds noindex/nofollow to all pages (for internal docs)
  // Content Signals (contentsignals.org) published in robots.txt. public/_headers
  // sends the same value as a Content-Signal header; a unit test keeps them equal.
  contentSignals: {
    search: true,
    aiInput: true,
    aiTrain: false,
  } satisfies ContentSignalsConfig as ContentSignalsConfig | false,
  // Not yet wired: wiring requires adding an editLink slot to BodyFootUtilArea (v2 package API change, #2140).
  editUrl: false as string | false,
  githubUrl: "https://github.com/zudolab/zudo-doc" as string | false,
  siteUrl: "https://zudo-doc.zudolab.dev" as string, // canonical prod host; sitemap/canonical links use this regardless of deploy URL
  metaTags: {
    description: true,
    keywords: false,
    ogImage: "/img/social-card.png",
    ogSiteName: true,
    twitterCard: "summary_large_image",
  } satisfies MetaTagsConfig as MetaTagsConfig,
  sitemap: true,
  docMetainfo: true,
  docTags: true,
  siteTreeNavIgnore: ["inbox", "develop"] as string[], // hides the showcase's develop/ category from the home grid + <SiteTreeNav /> (#1463/#1480 → setting per #3641)
  siteTreeNavSecondary: ["learn", "changelog", "claude", "codex"] as string[], // moves these categories from the home grid into the small link row under it (#4236)
  // Not yet wired: settings uses "before-pager" but DocTags (v2 package) expects "before-footer" — types must align first (#2140).
  tagPlacement: "after-title" as TagPlacement,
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
  tagGovernance: "warn" as TagGovernanceMode,
  /**
   * Whether vocabulary metadata from `tag-vocabulary.ts` is available.
   *
   * - `true`  — labels, locale labels and groups (grouped footer) are used,
   *             and `tagGovernance` decides membership findings.
   * - `false` — the vocabulary file is ignored: labels fall back to IDs, the
   *             footer is flat and there is no membership check. Tag IDs
   *             must still match the ID grammar.
   *
   * Independent of `tagGovernance`. The showcase uses `true` / `"warn"`.
   */
  tagVocabulary: true as boolean,
  llmsTxt: true,
  agentExport: true,
  mcp: true,
  changelogs: [
    {
      sourceDir: "src/content/docs/changelog/zudo-doc",
      outputFile: "packages/zudo-doc/CHANGELOG.md",
      packageName: "@takazudo/zudo-doc",
    },
    {
      sourceDir: "src/content/docs/changelog/create-zudo-doc",
      outputFile: "packages/create-zudo-doc/CHANGELOG.md",
      packageName: "create-zudo-doc",
    },
    {
      sourceDir: "src/content/docs/changelog/doc-history-server",
      outputFile: "packages/doc-history-server/CHANGELOG.md",
      packageName: "@takazudo/zudo-doc-history-server",
    },
  ],
  // Reserved: not yet consumed by the zfb pipeline; wiring site TBD (#2140).
  math: true,
  cjkFriendly: true as boolean,
  onBrokenMarkdownLinks: "warn" as "warn" | "error" | "ignore",
  aiAssistant: true as boolean,
  /**
   * When `true`, `POST /api/ai-chat` short-circuits and replies with a fixed
   * "disabled on this demo" message — no Anthropic API key, no KV namespace,
   * no rate limiter touched. This keeps the showcase deployment functional
   * without server-side secrets while still rendering a meaningful assistant
   * reply in the chat modal.
   *
   * Default `true` for this showcase repo. Downstream projects that wire up
   * their own `ANTHROPIC_API_KEY` flip this to `false` to enable the real
   * Claude-backed chat.
   *
   * **Security warning**: flipping this to `false` exposes a real Anthropic
   * API key endpoint. Harden your deployment with the settings below:
   * - `aiChatAllowedOrigins` — restrict CORS to known origins (default blocks
   *   all cross-origin requests when not in demo mode).
   * - `aiChatGlobalDailyLimit` — exact daily paid-call admission cap.
   * Rate limiting also becomes fail-closed (KV errors → HTTP 429) when
   * `aiChatDemoMode` is `false`, so a KV outage cannot unlock unbounded spend.
   * Note: `cf-connecting-ip` is only trustworthy when deployed behind Cloudflare.
   */
  aiChatDemoMode: true as boolean,
  /**
   * Allowed CORS origins for `POST /api/ai-chat` when `aiChatDemoMode` is
   * `false`. The request `Origin` header is echoed only if it matches one of
   * these values; non-matching (or missing) origins receive no
   * `Access-Control-Allow-Origin` header, so browsers block the request.
   *
   * - Empty array (default) — all cross-origin browser requests are blocked;
   *   same-origin requests (no `Origin` header) are always allowed.
   * - `["https://your-docs-site.example.com"]` — allow a specific origin.
   * - Has no effect in demo mode (`aiChatDemoMode: true`), which always sends
   *   `Access-Control-Allow-Origin: *` for back-compat.
   */
  aiChatAllowedOrigins: [] as string[],
  /**
   * Optional exact daily paid-call admission cap across all IPs as a cost
   * backstop against IP rotation / botnets. `false` (default) disables the
   * cap. When set to a positive integer (e.g. `500`), a UTC-day Durable Object
   * admits at most that many Anthropic fetch attempts before returning 429.
   * Admissions are consumed immediately before fetch and are not refunded on
   * provider/network failure; this is not provider-confirmed spend accounting.
   *
   * Has no effect in demo mode (`aiChatDemoMode: true`).
   */
  aiChatGlobalDailyLimit: false as number | false,
  /**
   * Enables the interactive Design Token Tweak panel (tabbed UI for spacing,
   * font, size and color tokens). The Color tab reproduces the former
   * Color-Tweak panel; other tabs are filled in by follow-up sub-issues.
   *
   * Set to `true` to enable the panel.
   */
  designTokenPanel: true as boolean,
  /**
   * Active theme pack — Graphite, the package's effective default for an
   * omitted `themePack`. Explicit here for fixture/showcase drift-diff
   * clarity (epic Theme Core #2812, #2826). "default" selects Classic, the
   * original zudo-doc look (no pack stylesheet loaded).
   */
  themePack: "graphite" as string,
  /**
   * Mounts the bottom-right theme-pack switcher flyout (+ browse-all dialog)
   * so every preview deploy demonstrates the feature with the default pack
   * active (epic Theme Core #2812, #2826).
   */
  themePackSwitcher: true as boolean,
  /**
   * Minimum heading depth included in the TOC (restriction-only: 2–4, default 2).
   *
   * Raise to 3 or 4 to hide shallower headings from the TOC. Cannot go below 2
   * (h1 is always the page title) or above `tocMaxDepth`. Invalid values fall
   * back to the default of 2.
   */
  tocMinDepth: 2 as number,
  /**
   * Maximum heading depth included in the TOC (restriction-only: 2–4, default 4).
   *
   * Lower to 2 or 3 to hide deeper headings from the TOC. Cannot exceed 4
   * (h5–h6 are never shown) or go below `tocMinDepth`. Invalid values fall
   * back to the default of 4.
   */
  tocMaxDepth: 4 as number,
  // How many characters of each page body are indexed for search matching
  // (display excerpts stay a short match-centred window regardless). Kept at
  // the package default here so the showcase demonstrates the documented
  // value (zudolab/zudo-doc#4407).
  searchMaxBodyLength: 3000 as number,
  sidebarResizer: true as boolean,
  sidebarToggle: true as boolean,
  tocToggle: true as boolean,
  imageEnlarge: true as boolean,
  dynamicPageTransition: true as boolean,
  frontmatterPreview: {} satisfies FrontmatterPreviewConfig as FrontmatterPreviewConfig | false,
  docHistory: true,
  // Baked by docSources from files outside docsDir; their history lives with the source files.
  docHistoryExclude: ["claude/**", "codex/**"],
  assetViewer: true,
  assetViewerDir: "assets",
  assetViewerRoutePrefix: "files",
  assetViewerExclude: [],
  assetViewerIndex: true,
  assetViewerIndexing: {
    search: true,
    llmsTxt: true,
    sitemap: true,
  } satisfies AssetViewerIndexingConfig as AssetViewerIndexingConfig | false,
  bodyFootUtilArea: {
    docHistory: true,
    viewSourceLink: true,
  } satisfies BodyFootUtilAreaConfig as BodyFootUtilAreaConfig | false,
  // Kept as `undefined` (not `false`) because the consumer uses `?? null`
  // (pages/_mdx-components.ts), which converts undefined→null but passes
  // false as-is; `false` doesn't satisfy `HtmlPreviewGlobalConfig | null` (#2140).
  htmlPreview: undefined as HtmlPreviewConfig | undefined,
  versions: [
    {
      // Intentionally English-only: no `locales` field and no docs-v1-ja directory.
      // Versioned docs are not translated for archived versions; the bilingual rule
      // applies to the current docs only (#2140).
      slug: "1.0",
      label: "1.0.0",
      docsDir: "src/content/docs-v1",
      banner: "unmaintained",
    },
  ] satisfies VersionConfig[] as VersionConfig[] | false,
  docSources: [
    { id: "claude", preset: "claude-code", root: ".claude" },
    { id: "codex", preset: "codex", root: ".codex" },
  ] satisfies DocSourceEntry[] as DocSourceEntry[],
  defaultLocaleOnlyPrefixes: [] as string[],
  footer: {
    links: [
      {
        title: "Docs",
        locales: { ja: { title: "ドキュメント" } },
        items: [
          { label: "Getting Started", href: "/docs/getting-started", locales: { ja: { label: "はじめに" } } },
          { label: "Guides", href: "/docs/guides", locales: { ja: { label: "ガイド" } } },
        ],
      },
      {
        title: "Community",
        locales: { ja: { title: "コミュニティ" } },
        items: [
          { label: "GitHub", href: "https://github.com/zudolab/zudo-doc" },
        ],
      },
    ],
    copyright: `Copyright © ${new Date().getFullYear()} <a href="https://x.com/Takazudo">Takazudo</a>. Built with <a href="https://zudo-doc.zudolab.dev/docs/getting-started/"><span class="zd-product-name">zudo-doc</span></a>.`,
    /**
     * Opt-in footer tag index. Leave `enabled: false` (or omit the block
     * entirely) to render the footer unchanged from today.
     *
     * When `groupBy: "group"`, one column is rendered per vocabulary `group`
     * (in declaration order from `tag-vocabulary.ts`). When `groupBy: "flat"`,
     * a single alphabetised column is rendered with the title `taglist.title`.
     * If the vocabulary is inactive, `groupBy` falls back to `"flat"`.
     *
     * Example:
     *
     *   taglist: {
     *     enabled: true,
     *     title: "Tags",
     *     groupBy: "group",
     *     groupTitles: { topic: "By topic", type: "By type", level: "By level" },
     *     locales: {
     *       ja: {
     *         title: "タグ",
     *         groupTitles: { topic: "トピック別", type: "種類別", level: "レベル別" },
     *       },
     *     },
     *   },
     */
  } satisfies FooterConfig as FooterConfig | false,
  headerNav: [
    { label: "Getting Started", labelKey: "nav.gettingStarted", path: "/docs/getting-started", categoryMatch: "getting-started" },
    {
      label: "Learn",
      labelKey: "nav.learn",
      path: "/docs/learn",
      categoryMatch: "learn",
      // docs-v1 has no learn/ landing, so a `/v/{version}` prefix would 404.
      versioned: false,
      children: [
        { label: "Guides", labelKey: "nav.guides", path: "/docs/guides", categoryMatch: "guides" },
        { label: "Components", labelKey: "nav.components", path: "/docs/components", categoryMatch: "components" },
        { label: "Markdown Features", labelKey: "nav.markdownFeatures", path: "/docs/markdown-features", categoryMatch: "markdown-features" },
      ],
    },
    { label: "Reference", labelKey: "nav.reference", path: "/docs/reference", categoryMatch: "reference" },
    { label: "Develop", labelKey: "nav.develop", path: "/docs/develop", categoryMatch: "develop" },
    {
      label: "Changelog",
      labelKey: "nav.changelog",
      path: "/docs/changelog",
      categoryMatch: "changelog",
      children: [
        { label: "zudo-doc", path: "/docs/changelog/zudo-doc" },
        { label: "create-zudo-doc", path: "/docs/changelog/create-zudo-doc" },
        { label: "doc-history-server", path: "/docs/changelog/doc-history-server" },
      ],
    },
    // Asset viewer routes are generated once for the default docsDir and never exist
    // under an active `/v/{version}` prefix, so this item must opt out of version
    // prefixing — same rationale as the Claude/Codex items above.
    { label: "Assets", labelKey: "nav.assets", path: "/files", versioned: false },
    { label: "Blog", labelKey: "nav.blog", path: "/docs/blog", categoryMatch: "blog" },
    // docSources sections are unversioned: they never exist in an archived version
    // directory, so these items must opt out of version prefixing (#3216/#3217) —
    // otherwise they 404 under an active `/v/{version}`.
    { label: "Claude", labelKey: "nav.claude", path: "/docs/claude", categoryMatch: "claude", versioned: false },
    { label: "Codex", labelKey: "nav.codex", path: "/docs/codex", categoryMatch: "codex", versioned: false },
  ] satisfies HeaderNavItem[] as HeaderNavItem[],
  headerRightItems: [
    { type: "component", component: "version-switcher" },
    { type: "trigger", trigger: "design-token-panel" },
    { type: "trigger", trigger: "ai-chat" },
    { type: "component", component: "github-link" },
    { type: "component", component: "theme-toggle" },
    { type: "component", component: "search" },
    { type: "component", component: "language-switcher" },
  ] satisfies HeaderRightItem[] as HeaderRightItem[],
  // Build-time package-owned route injection (epic Package-First Finale #2356;
  // ADR packages/zudo-doc/docs/adr/route-injection-seam.md). The preset adds
  // `@takazudo/zudo-doc/plugins/routes`; kept user `pages/*.tsx` stubs take
  // precedence on a URL collision (user route wins). Flipped ON in this
  // fast-follow once upstream zfb dev-render support landed (#2372).
  packageOwnedRoutes: true,
} satisfies Settings;
