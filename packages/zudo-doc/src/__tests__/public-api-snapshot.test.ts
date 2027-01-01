// Snapshot guard for the @takazudo/zudo-doc 1.0 public API contract.
//
// Covers two previously-unguarded surfaces:
//   (a) package.json#exports keyset
//   (b) Settings / PresetSettings public field set
//
// The doclayout slot anchors and @theme design tokens are already guarded by
// existing tooling (check:template-drift and design-token-lint respectively)
// and are NOT duplicated here — see packages/zudo-doc/API.md for references.
//
// packageOwnedRoutes is a stable, default-on field (#2404 made it the default;
// create-zudo-doc always emits it) and is included in the field-set snapshot
// below like every other public Settings field.

import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
// src/__tests__/ → src/ → packages/zudo-doc/
const pkgRoot = resolve(__dirname, "../..");

// ── (a) package.json#exports keyset ──────────────────────────────────────────
//
// Fails when a subpath is added or removed without a deliberate, reviewed
// snapshot update. To update: run the test, inspect the diff, and update the
// snapshot with `vitest run --update-snapshots`.

describe("package.json exports keyset snapshot", () => {
  it("matches the frozen 1.0 exports keyset", () => {
    const require = createRequire(import.meta.url);
    const pkgJson = require(resolve(pkgRoot, "package.json")) as {
      exports: Record<string, unknown>;
    };

    const exportKeys = Object.keys(pkgJson.exports).sort();

    // Snapshot the sorted keyset — any addition or removal breaks this test.
    expect(exportKeys).toMatchInlineSnapshot(`
      [
        ".",
        "./ai-chat-modal",
        "./asset-components",
        "./asset-index-page",
        "./asset-index-page/body",
        "./asset-index-page/script",
        "./asset-index-page/tree",
        "./asset-page",
        "./asset-page/body",
        "./asset-page/components",
        "./asset-page/script",
        "./asset-path",
        "./auto-logo",
        "./body-foot-util",
        "./breadcrumb",
        "./catalog",
        "./category-icons",
        "./category-list",
        "./category-nav",
        "./category-tree-nav",
        "./chrome",
        "./chrome-bindings",
        "./chrome/island-data",
        "./code-group",
        "./code-syntax",
        "./color-scheme-utils",
        "./color-schemes-defaults",
        "./compiled.css",
        "./component-tokens",
        "./compose-meta-title",
        "./config",
        "./content",
        "./content-admonition",
        "./content.css",
        "./current-path",
        "./design-token-panel-bootstrap",
        "./design-token-panel-config",
        "./desktop-sidebar-toggle-island",
        "./desktop-toc-toggle-island",
        "./details",
        "./diff-loader",
        "./diff-loader-diagnostics",
        "./diff-loader-gate",
        "./directive-vocabulary-defaults",
        "./doc-body-end",
        "./doc-body-end-islands",
        "./doc-card-nav",
        "./doc-content-header",
        "./doc-history",
        "./doc-history-area",
        "./doc-metainfo-area",
        "./doc-page-props",
        "./doc-page-renderer",
        "./doc-page-shell",
        "./doc-pager",
        "./doc-route-entries",
        "./doc-route-paths",
        "./doc-tags-area",
        "./doclayout",
        "./docs-schema",
        "./eject",
        "./eject-logo",
        "./extract-headings",
        "./factory-context",
        "./features.css",
        "./footer",
        "./footer-clearance",
        "./footer-with-defaults",
        "./format-date",
        "./frontmatter",
        "./frontmatter-preview-data",
        "./frontmatter-preview-defaults",
        "./github-helpers",
        "./head",
        "./head-with-defaults",
        "./header",
        "./header-with-defaults",
        "./home-hero",
        "./home-intro",
        "./home-intro/prepare",
        "./home-page",
        "./html-preview-wrapper",
        "./i18n-defaults",
        "./i18n-version",
        "./icons",
        "./image-enlarge",
        "./inline-version-switcher",
        "./integrations/changelog",
        "./island-types",
        "./katex-loader",
        "./katex-loader-gate",
        "./locale-merge",
        "./math-block",
        "./mcp",
        "./mdx-components",
        "./mdx-components/vocabulary",
        "./mermaid-enlarge",
        "./metainfo",
        "./nav-data-prep",
        "./nav-indexing",
        "./nav-indexing/types",
        "./nav-scope",
        "./nav-source-cache",
        "./nav-source-docs",
        "./note-tray-index",
        "./note-tray-model",
        "./page-loading",
        "./page-loading.css",
        "./plugins/agent-export",
        "./plugins/changelog",
        "./plugins/diff-loader",
        "./plugins/doc-history",
        "./plugins/doc-sources",
        "./plugins/img-src-check",
        "./plugins/katex-loader",
        "./plugins/llms-txt",
        "./plugins/routes",
        "./plugins/search-index",
        "./plugins/theme-packs",
        "./plugins/zdtp-loader",
        "./preset",
        "./render-markdown",
        "./robots",
        "./route-context",
        "./route-context-payload",
        "./route-enumerators",
        "./routes/404",
        "./routes/ai-catalog",
        "./routes/api-ai-chat",
        "./routes/design-token-panel-bootstrap",
        "./routes/docs-slug",
        "./routes/docs-tags-index",
        "./routes/docs-tags-tag",
        "./routes/docs-versions",
        "./routes/files-path",
        "./routes/index",
        "./routes/locale-404",
        "./routes/locale-docs-slug",
        "./routes/locale-docs-tags-index",
        "./routes/locale-docs-tags-tag",
        "./routes/locale-docs-versions",
        "./routes/locale-files-path",
        "./routes/locale-index",
        "./routes/mcp",
        "./routes/mcp-server-card",
        "./routes/robots.txt",
        "./routes/sitemap.xml",
        "./routes/v-docs-slug",
        "./routes/v-locale-docs-slug",
        "./search-widget",
        "./search-widget-script",
        "./section-cue",
        "./settings",
        "./sidebar",
        "./sidebar-active-slug",
        "./sidebar-filter",
        "./sidebar-prepaint",
        "./sidebar-resizer",
        "./sidebar-toggle-island",
        "./sidebar-tree",
        "./sidebar-tree-island",
        "./sidebar-utils",
        "./sidebar-with-defaults",
        "./sidebar/types",
        "./site-schema",
        "./site-tree-nav",
        "./site-tree-nav-island",
        "./slug",
        "./smart-break",
        "./tab-item",
        "./tag-helpers",
        "./tag-pages",
        "./tags-audit",
        "./theme",
        "./theme-cli",
        "./theme-pack-switcher",
        "./theme-packs-registry",
        "./theme-packs/*",
        "./theme-toggle",
        "./theme.css",
        "./theme/color-scheme-provider",
        "./toc",
        "./toc-prepaint",
        "./transitions",
        "./tree-nav-shared",
        "./tsconfig.base.json",
        "./url-helpers",
        "./url-normalizer",
        "./use-modal-dialog",
        "./versions-page",
        "./virtual-modules.d.ts",
        "./wind.json",
        "./z-index-defaults",
        "./zdtp-loader",
        "./zdtp-loader-gate",
        "./zfb-config-shim.d.ts",
      ]
    `);
  });
});

// ── (b) Settings / PresetSettings public field set ────────────────────────────
//
// Reads Settings interface field names from the compiled dist/settings.js.
// Because TypeScript interfaces erase to nothing at runtime, we extract the
// field names from the source text of settings.ts via a simple regex — this
// avoids any coupling to tsup output format while staying robust against
// accidental field additions or removals.
//
// packageOwnedRoutes is INCLUDED: it is a stable, default-on field (#2404)
// documented in API.md alongside every other public Settings field.

describe("Settings public field set snapshot", () => {
  it("matches the frozen 1.0 stable field set", async () => {
    const fs = await import("node:fs/promises");
    const settingsSrc = await fs.readFile(
      resolve(pkgRoot, "src/settings.ts"),
      "utf8",
    );

    // Extract the Settings interface body — everything between
    // `export interface Settings {` and the closing `}`.
    // We look for lines of the form `  fieldName` or `  fieldName?` at the top
    // of an interface body (single-level indent, no deeper nesting).
    const settingsMatch = settingsSrc.match(
      /export interface Settings \{([\s\S]*?)\n\}/,
    );
    if (!settingsMatch) {
      throw new Error("Could not locate `export interface Settings {` in settings.ts");
    }

    const interfaceBody = settingsMatch[1]!;

    // Match field declarations:  fieldName or  fieldName?  (leading spaces, no extra indent)
    const fieldRe = /^\s{2}(\w+)\??\s*:/gm;
    const fields: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = fieldRe.exec(interfaceBody)) !== null) {
      const name = m[1]!;
      fields.push(name);
    }

    expect(fields).toMatchInlineSnapshot(`
      [
        "colorScheme",
        "colorMode",
        "siteName",
        "siteDescription",
        "logo",
        "favicon",
        "headerBrand",
        "base",
        "trailingSlash",
        "home",
        "siteTreeNavIgnore",
        "siteTreeNavInitiallyCollapsed",
        "categoryIcons",
        "siteTreeNavSecondary",
        "minifyHtml",
        "docsDir",
        "entryDocSlug",
        "dateFormat",
        "defaultLocale",
        "locales",
        "mermaid",
        "transclude",
        "noindex",
        "contentSignals",
        "editUrl",
        "githubUrl",
        "siteUrl",
        "metaTags",
        "head",
        "sitemap",
        "docMetainfo",
        "docMetainfoFields",
        "docTags",
        "tagPlacement",
        "tagGovernance",
        "tagVocabulary",
        "llmsTxt",
        "agentExport",
        "copyMarkdown",
        "mcp",
        "changelogs",
        "math",
        "cjkFriendly",
        "onBrokenMarkdownLinks",
        "aiAssistant",
        "aiChatDemoMode",
        "aiChatAllowedOrigins",
        "aiChatGlobalDailyLimit",
        "designTokenPanel",
        "bundleZdtp",
        "tocMinDepth",
        "tocMaxDepth",
        "searchMaxBodyLength",
        "sidebarResizer",
        "sidebarToggle",
        "tocToggle",
        "reserveTocSpace",
        "imageEnlarge",
        "dynamicPageTransition",
        "clientRouterFallback",
        "frontmatterPreview",
        "docHistory",
        "docHistoryUi",
        "docHistoryExclude",
        "assetViewer",
        "assetViewerDir",
        "assetViewerRoutePrefix",
        "assetViewerExclude",
        "assetViewerIndex",
        "assetViewerIndexing",
        "bodyFootUtilArea",
        "htmlPreview",
        "versions",
        "docSources",
        "defaultLocaleOnlyPrefixes",
        "footer",
        "headerNav",
        "headerRightItems",
        "packageOwnedRoutes",
        "chromeBindingsModule",
        "designTokenPanelConfigModule",
        "themePack",
        "themePackSwitcher",
        "themePacks",
      ]
    `);
  });
});

// ── (c) Chrome binding/type surface ─────────────────────────────────────────
//
// These interfaces are public customization contracts. Compile assertions
// prove assignability, but they do not fail when a slot/prop is silently added
// or removed. Freeze their exact keysets here so changes require an intentional
// API review and documentation update.

function interfaceFields(source: string, interfaceName: string): string[] {
  const match = source.match(
    new RegExp(`export interface ${interfaceName} \\{([\\s\\S]*?)\\n\\}`),
  );
  if (!match) throw new Error(`Could not locate interface ${interfaceName}`);
  return [...match[1]!.matchAll(/^\s{2}(\w+)\??\s*:/gm)].map((item) => item[1]!);
}

describe("chrome customization public type snapshots", () => {
  it("freezes ChromeHostBindings and ChromeBindingsInput slot parity", async () => {
    const fs = await import("node:fs/promises");
    const factorySource = await fs.readFile(
      resolve(pkgRoot, "src/factory-context/index.ts"),
      "utf8",
    );
    const bindingsSource = await fs.readFile(
      resolve(pkgRoot, "src/chrome-bindings.ts"),
      "utf8",
    );
    const hostSlots = interfaceFields(factorySource, "ChromeHostBindings");
    const inputSlots = interfaceFields(bindingsSource, "ChromeBindingsInput");

    expect([...inputSlots].sort()).toEqual([...hostSlots].sort());
    expect(inputSlots).toMatchInlineSnapshot(`
      [
        "Header",
        "Footer",
        "Sidebar",
        "Toc",
        "Breadcrumb",
        "DocPager",
        "SearchWidget",
        "headerRightComponents",
        "BodyEndIslands",
        "DocHistory",
        "DesignTokenPanelBootstrap",
        "docHistoryMeta",
        "sidebarsConfig",
        "frontmatterRenderers",
        "mdxExtras",
        "buildFrontmatterPreviewEntries",
        "docContentHeaderExtras",
        "homeExtras",
        "routeBindings",
      ]
    `);
  });

  it("freezes all six primary prop contracts and header registry props", async () => {
    const fs = await import("node:fs/promises");
    const bindingsSource = await fs.readFile(
      resolve(pkgRoot, "src/chrome-bindings.ts"),
      "utf8",
    );
    const headerSource = await fs.readFile(
      resolve(pkgRoot, "src/header/types.ts"),
      "utf8",
    );
    const snapshot = Object.fromEntries(
      [
        "HeaderSlotProps",
        "FooterSlotProps",
        "SidebarSlotProps",
        "TocSlotProps",
        "BreadcrumbSlotProps",
        "DocPagerSlotProps",
      ].map((name) => [name, interfaceFields(bindingsSource, name)]),
    );
    snapshot.HeaderRightComponentProps = interfaceFields(
      headerSource,
      "HeaderRightComponentProps",
    );

    expect(snapshot).toMatchInlineSnapshot(`
      {
        "BreadcrumbSlotProps": [
          "items",
          "rightSlot",
          "labels",
        ],
        "DocPagerSlotProps": [
          "prev",
          "next",
          "locale",
          "currentSlug",
        ],
        "FooterSlotProps": [
          "lang",
        ],
        "HeaderRightComponentProps": [
          "item",
          "index",
          "lang",
          "githubRepoUrl",
          "githubLabel",
          "themeToggle",
          "languageSwitcher",
          "versionSwitcher",
          "search",
          "colorModeEnabled",
          "hasLocales",
        ],
        "HeaderSlotProps": [
          "lang",
          "currentPath",
          "currentVersion",
          "currentSlug",
          "navSection",
          "hideSidebarToggle",
        ],
        "SidebarSlotProps": [
          "currentSlug",
          "lang",
          "navSection",
          "currentVersion",
          "currentPath",
        ],
        "TocSlotProps": [
          "headings",
          "title",
        ],
      }
    `);
  });
});
