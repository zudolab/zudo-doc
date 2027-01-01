import type {
  HeaderNavItem,
  HeaderRightItem,
  ChangelogConfig,
  ColorModeConfig,
  LocaleConfig,
  MetaTagsConfig,
  DateFormatSetting,
  HeaderBrandConfig,
  DocSourceEntry,
} from "@takazudo/zudo-doc/settings";
import type { ColorScheme } from "@takazudo/zudo-doc/color-scheme-utils";
import { defaultColorSchemes } from "@takazudo/zudo-doc/color-schemes-defaults";
import type { ZudoDocConfig } from "@takazudo/zudo-doc/config";

const defaultDark = defaultColorSchemes["Default Dark"]!;
const syntaxVariation = {
  ramps: defaultDark.ramps,
  map: {
    bg: defaultDark.map.bg,
    fg: defaultDark.map.fg,
    selectionBg: defaultDark.map.selectionBg,
    selectionFg: defaultDark.map.selectionFg,
    semantic: {
      ...defaultDark.map.semantic,
      accent: { state: "info" },
    },
    syntax: {
      ...defaultDark.map.syntax,
      syntaxKeyword: { state: "info" },
    },
  },
} satisfies ColorScheme;

export const settings = {
  // Keep fixture homes on the no-introduction package default.
  home: { wide: false, introMarkdown: "", sitemapHeading: "" },
  colorScheme: "Default Dark",
  colorMode: {
    // Keep the fixture's established SSR default dark. Syntax-highlight tests
    // explicitly preseed light when they need the Default Light branch, while
    // theme-toggle's stored-light case remains the hydration-mismatch guard.
    defaultMode: "dark",
    lightScheme: "Default Light",
    darkScheme: "Syntax Variation",
    respectPrefersColorScheme: true,
  } satisfies ColorModeConfig as ColorModeConfig | false,
  colorSchemes: {
    ...defaultColorSchemes,
    "Syntax Variation": syntaxVariation,
  },
  categoryIcons: false,
  siteName: "Theme Test",
  siteDescription: "Test fixture for theme toggle E2E tests" as string,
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
  htmlPreview: { loading: "manual" },
  mermaid: false,
  transclude: false,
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
  designTokenPanel: true as boolean,
  // Enabled so e2e/theme-pack-switcher*.spec.ts and
  // e2e/theme-pack-zdtp-interplay.spec.ts have the flyout to drive
  // (epic Theme Core #2812, #2826). themePack stays explicit at its own
  // default for fixture/showcase drift-diff clarity.
  themePack: "classic" as string,
  themePackSwitcher: true as boolean,
  // Pin the switcher's Prev/Next cycle order explicitly (resolveEnabledPacks
  // treats an explicit themePacks array as authoritative and preserves its
  // order). This keeps the switcher-mechanics specs deterministic and stable
  // as batches add packs: "foundry" is held SECOND so the specs' `default →
  // Next → foundry → Prev → default` assertions never churn. Production leaves
  // themePacks undefined (default-first, then alphabetical — unit-tested in
  // load-registry.test.ts); this pin is a fixture-only cycle-order convenience.
  themePacks: [
    "classic",
    "foundry",
    "broadsheet",
    "ledger",
    "manuscript",
    "swissgrid",
    "futura-editorial",
    "hearth",
    "matcha",
    "sumi",
    "washi",
    "drift",
    "fjord",
    "hollow",
    "nocturne",
    "onyx",
    "beacon",
    "brutalist",
    "observatory",
    "phosphor",
    "solar",
    "academia",
    "bauhaus",
    "blueprint",
    "botanica",
    "eink",
    "riso",
    "sakura",
    "scandi",
    "tidepool",
    "timberline",
    "graphite",
    "warm-mineral",
    "quiet-slate",
  ] as string[],
  dynamicPageTransition: true as boolean,
  clientRouterFallback: "swap",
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
  ] satisfies HeaderNavItem[] as HeaderNavItem[],
  headerRightItems: [
    { type: "component", component: "language-switcher" },
    { type: "trigger", trigger: "design-token-panel" },
    { type: "component", component: "theme-toggle" },
  ] satisfies HeaderRightItem[] as HeaderRightItem[],
  packageOwnedRoutes: true,
} satisfies ZudoDocConfig;
