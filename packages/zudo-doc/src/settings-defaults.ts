import type { Settings } from "./settings.js";

/** Check untyped input before config serialization or direct layout rendering. */
export function assertClientRouterFallback(value: unknown): void {
  if (value !== undefined && value !== "animate" && value !== "swap" && value !== "none") {
    throw new TypeError(
      'clientRouterFallback must be "animate", "swap", or "none" when provided',
    );
  }
}

// ---------------------------------------------------------------------------
// DEFAULT_SETTINGS — the documented default for EVERY serializable settings
// field. `zudoDoc()` merges user fields over these per-field (user wins). Every
// value here is the same default that the matching `ZudoDocConfig` field's
// `@default` JSDoc records. Kept as a complete `Settings` object so the routes
// plugin's virtual-module payload is fully populated for zero-override users.
// ---------------------------------------------------------------------------

export const DEFAULT_SETTINGS: Settings = {
  colorScheme: "Default Dark",
  colorMode: {
    defaultMode: "dark",
    lightScheme: "Default Light",
    darkScheme: "Default Dark",
    respectPrefersColorScheme: true,
  },
  siteName: "Docs",
  siteDescription: "",
  logo: "auto",
  favicon: undefined,
  headerBrand: false,
  base: "/",
  trailingSlash: false,
  home: { wide: false, introMarkdown: "", sitemapHeading: "" },
  siteTreeNavIgnore: [],
  siteTreeNavInitiallyCollapsed: [],
  categoryIcons: false,
  siteTreeNavSecondary: [],
  minifyHtml: true,
  docsDir: "src/content/docs",
  entryDocSlug: "getting-started",
  dateFormat: "locale",
  defaultLocale: "en",
  locales: {},
  mermaid: true,
  transclude: false,
  noindex: false,
  contentSignals: false,
  editUrl: false,
  githubUrl: false,
  siteUrl: "",
  metaTags: {
    description: true,
    keywords: false,
    ogImage: false,
    ogSiteName: true,
    twitterCard: false,
  },
  sitemap: false,
  docMetainfo: false,
  docMetainfoFields: ["created", "updated", "author"],
  docTags: false,
  tagPlacement: "after-title",
  tagGovernance: "off",
  tagVocabulary: false,
  agentExport: false,
  copyMarkdown: true,
  mcp: false,
  llmsTxt: false,
  changelogs: false,
  math: false,
  cjkFriendly: false,
  onBrokenMarkdownLinks: "warn",
  aiAssistant: false,
  aiChatDemoMode: false,
  aiChatAllowedOrigins: [],
  // Exact UTC-day paid-call admission cap; false disables it. An admission is
  // consumed before provider fetch and is not provider-confirmed accounting.
  aiChatGlobalDailyLimit: false,
  designTokenPanel: false,
  tocMinDepth: 2,
  tocMaxDepth: 4,
  searchMaxBodyLength: 3000,
  sidebarResizer: false,
  sidebarToggle: false,
  tocToggle: false,
  reserveTocSpace: true,
  imageEnlarge: false,
  dynamicPageTransition: false,
  frontmatterPreview: false,
  docHistory: false,
  docHistoryUi: true,
  docHistoryExclude: [],
  assetViewer: false,
  assetViewerDir: "assets",
  assetViewerRoutePrefix: "files",
  assetViewerExclude: [],
  assetViewerIndex: false,
  assetViewerIndexing: false,
  bodyFootUtilArea: false,
  htmlPreview: undefined,
  versions: false,
  docSources: [],
  defaultLocaleOnlyPrefixes: [],
  footer: false,
  headerNav: [],
  headerRightItems: [{ type: "component", component: "theme-toggle" }],
  packageOwnedRoutes: true,
  // Omitted on purpose: `resolveConfiguredThemePack` turns an omitted pack into
  // "graphite", or into "classic" for custom/fixed color schemes.
  themePack: undefined,
  themePackSwitcher: false,
  themePacks: undefined,
};
