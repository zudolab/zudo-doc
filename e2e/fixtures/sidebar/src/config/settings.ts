import type {
  HeaderNavItem,
  ChangelogConfig,
  ColorModeConfig,
  LocaleConfig,
  MetaTagsConfig,
  DateFormatSetting,
  HeaderBrandConfig,
  DocSourceEntry,
} from "@takazudo/zudo-doc/settings";
import type { ZudoDocConfig } from "@takazudo/zudo-doc/config";

export const settings = {
  // Keep fixture homes on the no-introduction package default.
  home: { wide: false, introMarkdown: "", sitemapHeading: "" },
  colorScheme: "Default Dark",
  colorMode: false as ColorModeConfig | false,
  categoryIcons: {
    style: "rounded",
    bySlug: { "getting-started": "rocket", guides: "book-open", components: "components" },
  } as const,
  siteName: "Sidebar Test",
  siteDescription: "Test fixture for sidebar E2E tests" as string,
  logo: "auto" as string | false,
  headerBrand: false as false | HeaderBrandConfig,
  base: "/",
  minifyHtml: true as boolean,
  docsDir: "src/content/docs",
  entryDocSlug: "getting-started",
  // Mirrors the showcase default — see /docs/guides/configuration.
  dateFormat: "locale" as DateFormatSetting,
  defaultLocale: "en" as const,
  locales: {
    ja: { label: "JA", dir: "src/content/docs-ja" },
  } satisfies Record<string, LocaleConfig>,
  mermaid: false,
  transclude: false,
  // Enabled so the SidebarResizerRestore pre-paint <script> mounts in this
  // fixture — required to exercise the localStorage width-restore regression
  // deterministically (#2527; see .claude/skills/test-flow-sidebar-width-restore).
  sidebarResizer: true as boolean,
  // Enabled so the persisted DesktopSidebarToggle island + pre-paint script
  // mount in this fixture — required to exercise the SPA-nav flash regression
  // (#2198), which only reproduces with the toggle island present.
  sidebarToggle: true as boolean,
  // Enabled so the persisted DesktopTocToggle island + pre-paint script mount
  // in this fixture — required to exercise the toggle/persistence/SPA-nav
  // regressions (epic #3252), which only reproduce with the toggle island
  // present.
  tocToggle: true as boolean,
  // Mirrors the showcase default — themePackSwitcher stays off here
  // (allowlisted, epic Theme Core #2812, #2826).
  themePack: "classic" as string,
  dynamicPageTransition: true as boolean,
  noindex: true as boolean,
  contentSignals: false as const,
  editUrl: false as string | false,
  siteUrl: "" as string,
  metaTags: {
    description: true,
    keywords: false,
    ogImage: false,
    ogSiteName: true,
    twitterCard: false,
  } satisfies MetaTagsConfig as MetaTagsConfig,
  sitemap: false,
  docMetainfo: false,
  docTags: false,
  agentExport: true,
  mcp: true,
  changelogs: false as ChangelogConfig[] | false,
  math: false,
  docHistory: false,
  docHistoryExclude: [],
  assetViewer: false,
  assetViewerDir: "assets",
  assetViewerRoutePrefix: "files",
  assetViewerExclude: [],
  assetViewerIndex: false,
  assetViewerIndexing: false,
  docSources: [] as DocSourceEntry[],
  defaultLocaleOnlyPrefixes: [] as string[],
  tocMinDepth: 2 as number,
  tocMaxDepth: 4 as number,
  searchMaxBodyLength: 3000 as number,
  headerNav: [
    {
      label: "Getting Started",
      path: "/docs/getting-started",
      categoryMatch: "getting-started",
    },
    { label: "Guides", path: "/docs/guides", categoryMatch: "guides" },
    { label: "Editorial", path: "/docs/editorial", categoryMatch: "editorial" },
    { label: "Wind", path: "/docs/wind", categoryMatch: "wind" },
    { label: "Notes", path: "/docs/notes", categoryMatch: "notes" },
    { label: "Bounded", path: "/docs/bounded", categoryMatch: "bounded" },
    { label: "Journal", path: "/docs/journal", categoryMatch: "journal" },
    {
      label: "Series by Year",
      path: "/docs/series-year",
      categoryMatch: "series-year",
    },
    {
      label: "Atlas",
      path: "/docs/atlas",
      categoryMatch: "atlas",
      children: [
        { label: "Maps", path: "/docs/atlas-maps", categoryMatch: "atlas-maps" },
        { label: "Routes", path: "/docs/atlas-routes", categoryMatch: "atlas-routes" },
      ],
    },
    { label: "Content and data", path: "/docs/content-data", categoryMatch: "content-data" },
    { label: "Markdown Features", path: "/docs/markdown-features", categoryMatch: "markdown-features" },
  ] satisfies HeaderNavItem[] as HeaderNavItem[],
  packageOwnedRoutes: true,
} satisfies ZudoDocConfig;
