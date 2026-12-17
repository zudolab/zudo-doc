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
import type { ZudoDocConfig } from "@takazudo/zudo-doc/config";

export const settings = {
  // Exercise rich fallback prose and explicit locale suppression through host routes.
  home: {
    wide: false,
    introMarkdown: `# Introduction

A compact introduction with [Getting started](docs/getting-started).

Open 09:30 daily. Contrast ratio 3:1. See word:word here.

## Details

Body with **bold**, *emphasis*, and inline \`code\`.

### Third level

#### Fourth level

##### Fifth level

###### Sixth level

- Parent
  - Child

> A quotation.

| Column | Value |
| --- | --- |
| Content | ${"unbroken-table-value".repeat(20)} |

\`\`\`js
const veryLongExample = "${"long-example".repeat(30)}";
\`\`\`
`,
    sitemapHeading: "",
  },
  colorScheme: "Default Dark",
  colorMode: false as ColorModeConfig | false,
  categoryIcons: {
    style: "rounded",
    bySlug: { "getting-started": "rocket", guides: "book-open", components: "components" },
  } as const,
  siteName: "i18n Test",
  siteDescription: "Test fixture for i18n E2E tests" as string,
  siteTreeNavInitiallyCollapsed: ["guides/sub-a"],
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
    ja: { label: "JA", dir: "src/content/docs-ja", introMarkdown: " \n\t " },
    de: { label: "DE", dir: "src/content/docs-de" },
  } satisfies Record<string, LocaleConfig>,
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
  // Tag pages + chips with stable IDs and localized labels (#4852). The
  // copied showcase tag-vocabulary.ts supplies the entries.
  docTags: true,
  tagPlacement: "after-title" as const,
  tagGovernance: "warn" as const,
  tagVocabulary: true,
  llmsTxt: true,
  agentExport: true,
  mcp: true,
  changelogs: false as ChangelogConfig[] | false,
  math: false,
  docHistory: false,
  docHistoryExclude: [],
  assetViewer: true,
  assetViewerDir: "assets",
  assetViewerRoutePrefix: "files",
  assetViewerExclude: [],
  assetViewerIndex: true,
  assetViewerIndexing: false,
  // Mirrors the showcase default — themePackSwitcher stays off here
  // (allowlisted, epic Theme Core #2812, #2826).
  themePack: "classic" as string,
  dynamicPageTransition: true as boolean,
  docSources: [
    {
      id: "claude",
      preset: "claude-code",
      root: "src/content/resources/.claude",
      scanRoot: "src/content/resources/.claude",
    },
    {
      id: "codex",
      preset: "codex",
      root: "src/content/resources/.codex",
      scanRoot: "src/content/resources/.codex",
    },
  ] satisfies DocSourceEntry[] as DocSourceEntry[],
  // Keep one concrete default-locale-only page in the fixture so the
  // language-switcher E2E can assert that the disclosure collapses to its
  // single active link for pages without translated routes.
  defaultLocaleOnlyPrefixes: ["/docs/default-only/"] as string[],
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
    {
      label: "Claude",
      labelKey: "nav.claude",
      path: "/docs/claude",
      categoryMatch: "claude",
      versioned: false,
    },
    {
      label: "Codex",
      labelKey: "nav.codex",
      path: "/docs/codex",
      categoryMatch: "codex",
      versioned: false,
    },
  ] satisfies HeaderNavItem[] as HeaderNavItem[],
  // Render the desktop header language switcher so the #2551 SPA-nav re-wire
  // regression (i18n-vt-chrome-persist.spec.ts) can exercise it.
  headerRightItems: [
    { type: "component", component: "language-switcher" },
  ] satisfies HeaderRightItem[] as HeaderRightItem[],
  packageOwnedRoutes: true,
} satisfies ZudoDocConfig;
