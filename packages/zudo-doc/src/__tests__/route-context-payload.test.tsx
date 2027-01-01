/** @jsxRuntime automatic */
import "./fixtures/install-island-metadata.js";
import { describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderSsr as render } from "./helpers/zudo-react.js";

import { createChrome } from "../chrome/index.js";
import { createRouteContext } from "../route-context/index.js";
import {
  createRouteContextPayload,
  type ThemePacksCatalogManifest,
} from "../route-context-payload/index.js";
import type { ChromeHostBindings } from "../factory-context/index.js";
import type { DocPageEntry } from "../doc-page-props/index.js";
import { makeDocEntry, makePreparedEntry } from "./fixtures/doc-entry.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(__dirname, "../..");
const SRC_ENTRY = resolve(PKG_ROOT, "src/route-context-payload/index.ts");
const DIST_DTS = resolve(PKG_ROOT, "dist/route-context-payload/index.d.ts");

interface BrowserGraph {
  analyzeDeclarationGraph(entry: string): {
    violations: Array<{ specifier: string; label: string; importer: string }>;
    files: string[];
  };
  analyzeSiteSchemaGraph(args: {
    entry: string;
  }): Promise<{
    violations: Array<{ specifier: string; label: string; importer: string }>;
    specifiers: string[];
  }>;
}

async function loadGraphHelper(): Promise<BrowserGraph> {
  const url = pathToFileURL(resolve(PKG_ROOT, "scripts/site-schema-graph.mjs")).href;
  return (await import(/* @vite-ignore */ url)) as BrowserGraph;
}

function makeCatalog(): ThemePacksCatalogManifest {
  const swatches = {
    bg: "#fff",
    fg: "#000",
    accent: "#f60",
    syntax: {
      keyword: "#00f",
      string: "#080",
      comment: "#777",
      callable: "#808",
    },
  };
  return {
    schemaVersion: 2,
    packs: [
      {
        slug: "classic",
        hasStylesheet: false,
        meta: {
          schemaVersion: 1,
          slug: "classic",
          name: "Default",
          description: "Default theme",
          mode: "light",
          version: "1.0.0",
          fonts: { sans: "system-ui", mono: "monospace", loaded: [] },
          preview: { light: swatches, dark: swatches },
        },
      },
      {
        slug: "graphite",
        hasStylesheet: true,
        meta: {
          schemaVersion: 1,
          slug: "graphite",
          name: "Graphite",
          description: "Graphite theme",
          mode: "dark",
          version: "1.0.0",
          fonts: { sans: "System", mono: "System", loaded: [] },
          preview: { light: swatches, dark: swatches },
        },
      },
    ],
  };
}

describe("createRouteContextPayload clientRouterFallback", () => {
  it("keeps routing off and the fallback absent by default", () => {
    const { settings } = createRouteContextPayload({ siteTitle: "Docs" });
    expect(settings.dynamicPageTransition).toBe(false);
    expect(settings).not.toHaveProperty("clientRouterFallback");
  });

  it.each(["animate", "swap", "none"] as const)("preserves %s independently of routing", (clientRouterFallback) => {
    for (const dynamicPageTransition of [false, true]) {
      const settings = { dynamicPageTransition, clientRouterFallback };
      const payload = createRouteContextPayload({ siteTitle: "Docs", settings });
      expect(JSON.parse(JSON.stringify(payload)).settings).toMatchObject(settings);
    }
  });

  it.each(["custom", " swap ", null, false, true, 0])(
    "rejects an untyped fallback of %j even when routing is disabled",
    (clientRouterFallback) => {
      expect(() => createRouteContextPayload({
        siteTitle: "Docs",
        // @ts-expect-error Simulate untyped input to the public payload builder.
        settings: { dynamicPageTransition: false, clientRouterFallback },
      })).toThrow(/clientRouterFallback/);
    },
  );

  it("rejects an object before toJSON can replace it with a valid fallback", () => {
    const toJSON = vi.fn(() => "swap");
    expect(() => createRouteContextPayload({
      siteTitle: "Docs",
      // @ts-expect-error The raw input must be a supported string.
      settings: { dynamicPageTransition: true, clientRouterFallback: { toJSON } },
    })).toThrow(/clientRouterFallback/);
    expect(toJSON).not.toHaveBeenCalled();
  });
});

describe("createRouteContextPayload", () => {
  it("maps plain site data, applies documented merge semantics, and builds the registry", () => {
    const customSchemes = {};
    const payload = createRouteContextPayload({
      siteTitle: "Browser Docs",
      description: "Live author preview",
      defaultLocale: "en",
      locales: { ja: { label: "日本語", dir: "content/ja" } },
      categories: [{ label: "Guides", path: "guides" }],
      themePack: "classic",
      catalog: makeCatalog(),
      translations: {
        en: { "search.label": "Find" },
        fr: { "search.label": "Rechercher" },
      },
      settings: { base: "/preview/", siteDescription: "settings wins" },
      tagVocabulary: [{ id: "browser", label: "Browser" }],
      colorSchemes: customSchemes,
      assetManifest: {
        dir: "assets",
        routePrefix: "files",
        entries: [],
        excerpts: {},
      },
    });

    expect(payload.settings).toMatchObject({
      siteName: "Browser Docs",
      siteDescription: "settings wins",
      defaultLocale: "en",
      locales: { ja: { label: "日本語", dir: "content/ja" } },
      headerNav: [{ label: "Guides", path: "guides" }],
      themePack: "classic",
      base: "/preview/",
      tocMinDepth: 2,
    });
    expect(payload.translations.en?.["search.label"]).toBe("Find");
    expect(payload.translations.en?.["nav.next"]).toBe("Next");
    expect(payload.translations.ja?.["nav.next"]).toBe("次へ");
    expect(payload.translations.fr).toEqual({ "search.label": "Rechercher" });
    expect(payload.tagVocabulary).toEqual([{ id: "browser", label: "Browser" }]);
    expect(payload.colorSchemes).toBe(customSchemes);
    expect(payload.themePackRegistry?.map((entry) => entry.slug)).toEqual([
      "graphite",
      "classic",
    ]);
    expect(payload.assetManifest?.routePrefix).toBe("files");
  });

  it("resolves an omitted themePack to graphite, or Classic for authored palettes", () => {
    const ordinary = createRouteContextPayload({ siteTitle: "Docs", catalog: makeCatalog() });
    expect(ordinary.settings.themePack).toBe("graphite");
    expect(ordinary.themePackRegistry?.map((entry) => entry.slug)).toEqual(["graphite", "classic"]);

    expect(
      createRouteContextPayload({ siteTitle: "Docs", colorSchemes: {} }).settings.themePack,
    ).toBe("classic");
    expect(
      createRouteContextPayload({ siteTitle: "Docs", settings: { colorMode: false } }).settings
        .themePack,
    ).toBe("classic");
    // Package defaults and an explicit null palette are not authored data.
    expect(
      createRouteContextPayload({ siteTitle: "Docs", colorSchemes: null }).settings.themePack,
    ).toBe("graphite");
    // An explicit pack always wins, including over custom schemes / fixed mode.
    expect(
      createRouteContextPayload({
        siteTitle: "Docs",
        themePack: "graphite",
        colorSchemes: {},
        settings: { colorMode: false },
      }).settings.themePack,
    ).toBe("graphite");
    // `settings` stays last-wins over the convenience input; nullish = omitted.
    expect(
      createRouteContextPayload({
        siteTitle: "Docs",
        themePack: "graphite",
        settings: { themePack: "classic" },
      }).settings.themePack,
    ).toBe("classic");
    expect(
      createRouteContextPayload({
        siteTitle: "Docs",
        themePack: "classic",
        settings: { themePack: undefined },
      }).settings.themePack,
    ).toBe("graphite");
  });

  it("defaults package data and makes a missing or explicitly null registry inert", () => {
    const omitted = createRouteContextPayload({ siteTitle: "Defaults" });
    const explicit = createRouteContextPayload({
      siteTitle: "Defaults",
      catalog: makeCatalog(),
      themePackRegistry: null,
    });

    expect(omitted.settings.siteDescription).toBe("");
    expect(omitted.translations.en?.["nav.next"]).toBe("Next");
    expect(omitted.colorSchemes).toHaveProperty("Default Dark");
    expect(omitted.themePackRegistry).toBeNull();
    expect(omitted.assetManifest).toBeNull();
    expect(explicit.themePackRegistry).toBeNull();
    expect(explicit.assetManifest).toBeNull();
  });

  it("is accepted by createRouteContext with caller stableDocs and renders a page to string", () => {
    const entry: DocPageEntry = makeDocEntry("guides/browser", {
      title: "Browser rendering",
      description: "Rendered without a build",
    });
    const prepared = makePreparedEntry(entry, {
      Content: () => <article data-browser-content>Browser body</article>,
    });
    const stableDocsCalls: string[] = [];
    const routeContext = createRouteContext(
      createRouteContextPayload({
        siteTitle: "Browser Docs",
        categories: [{ label: "Guides", path: "guides", categoryMatch: "guides" }],
        catalog: makeCatalog(),
      }),
      {
        stableDocs(collectionName) {
          stableDocsCalls.push(collectionName);
          return [entry];
        },
      },
    );
    const hostBindings: ChromeHostBindings = {
      Header: () => <header data-browser-header />,
      Footer: () => <footer data-browser-footer />,
      Sidebar: () => <aside data-browser-sidebar />,
      Toc: () => <nav data-browser-toc />,
      Breadcrumb: () => <nav data-browser-breadcrumb />,
      DocPager: () => <nav data-browser-pager />,
    };
    expect(routeContext.stableDocs("docs")).toEqual([entry]);
    const chrome = createChrome(routeContext, hostBindings);
    const vnode = chrome.renderDocPage(
      {
        kind: "entry",
        entry,
        prepared,
        breadcrumbs: [{ label: "Browser rendering" }],
        prev: null,
        next: null,
        headings: [],
      },
      { locale: "en" },
    );
    const html = render(vnode);

    expect(html).toContain("data-browser-header");
    expect(html).toContain("data-browser-content");
    expect(html).toContain("Browser body");
    expect(stableDocsCalls.length).toBeGreaterThan(0);
  });
});

describe("headerBrand through the serialized route payload (#4631)", () => {
  function roundTrip<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
  }

  function renderHeader(payload: ReturnType<typeof createRouteContextPayload>): string {
    const chrome = createChrome(createRouteContext(payload, { stableDocs: () => [] }));
    return render(<chrome.HeaderWithDefaults lang="en" currentPath="/docs/intro" />);
  }

  it("carries the DEFAULT_SETTINGS false through a JSON round trip and renders no icon", () => {
    const payload = createRouteContextPayload({ siteTitle: "Plain Docs" });
    const parsed = roundTrip(payload);

    expect(payload.settings.headerBrand).toBe(false);
    expect(parsed.settings.headerBrand).toBe(false);
    const html = renderHeader(parsed);
    expect(html).toContain("data-header-logo");
    expect(html).not.toContain("data-header-brand");
  });

  it("carries a custom headerBrand through a JSON round trip into the rendered header", () => {
    const payload = createRouteContextPayload({
      siteTitle: "Brand Docs",
      settings: { headerBrand: { icon: "/img/brand.svg" } },
    });
    const parsed = roundTrip(payload);

    expect(parsed.settings.headerBrand).toEqual({ icon: "/img/brand.svg" });
    const html = renderHeader(parsed);
    expect(html).toMatch(/<a[^>]*data-header-logo[^>]*data-header-brand/);
    expect(html).toContain("data-header-brand-icon");
    expect(html).toContain("/img/brand.svg");
  });
});

describe("createRouteContext translation precedence", () => {
  const accessibleLabelKey = "language.switcher.label";

  function makeContext(
    translations: Record<string, Record<string, string>> = {},
  ) {
    return createRouteContext(
      createRouteContextPayload({
        siteTitle: "Fallback Docs",
        defaultLocale: "fr",
        locales: { de: { label: "Deutsch", dir: "content/de" } },
        translations,
      }),
      { stableDocs: () => [] },
    );
  }

  it("prefers a requested DE value over the configured default and English", () => {
    const routeContext = makeContext({
      fr: { [accessibleLabelKey]: "Langue" },
      de: { [accessibleLabelKey]: "Sprache (custom)" },
    });

    expect(routeContext.t(accessibleLabelKey, "de")).toBe("Sprache (custom)");
  });

  it("uses a configured-default override before package English", () => {
    const routeContext = makeContext({
      fr: { [accessibleLabelKey]: "Langue" },
    });

    expect(routeContext.t(accessibleLabelKey, "es")).toBe("Langue");
  });

  it("falls back to package English for a custom primary and a partial locale", () => {
    const routeContext = makeContext({
      fr: { "custom.only": "Personnalisé" },
      de: { [accessibleLabelKey]: "Sprache (custom)" },
    });

    expect(routeContext.t(accessibleLabelKey, "fr")).toBe("Language");
    expect(routeContext.t("asset.badge", "de")).toBe("Asset");
  });

  it("retains the bundled English fallback when a raw payload omits English", () => {
    const defaults = createRouteContextPayload({
      siteTitle: "Fallback Docs",
      defaultLocale: "fr",
      locales: { de: { label: "Deutsch", dir: "content/de" } },
    });
    const routeContext = createRouteContext(
      {
        settings: defaults.settings,
        translations: { fr: {}, de: {} },
        tagVocabulary: [],
        colorSchemes: null,
        themePackRegistry: null,
      },
      { stableDocs: () => [] },
    );

    expect(routeContext.t(accessibleLabelKey, "fr")).toBe("Language");
  });

  it("keeps a project English override ahead of the bundled English value", () => {
    const routeContext = makeContext({
      en: { [accessibleLabelKey]: "Locale" },
    });

    expect(routeContext.t(accessibleLabelKey, "es")).toBe("Locale");
  });

  it("returns the raw key when no locale contains it", () => {
    const routeContext = makeContext({});

    expect(routeContext.t("missing.translation.key", "de")).toBe(
      "missing.translation.key",
    );
  });

  it("keeps the existing English and Japanese values", () => {
    const routeContext = makeContext();

    expect(routeContext.t(accessibleLabelKey, "en")).toBe("Language");
    expect(routeContext.t(accessibleLabelKey, "ja")).toBe("言語");
  });
});

describe("./route-context-payload browser safety", () => {
  it("bundles the source under platform neutral with no forbidden runtime specifiers", async () => {
    const { analyzeSiteSchemaGraph } = await loadGraphHelper();
    const { violations, specifiers } = await analyzeSiteSchemaGraph({
      entry: SRC_ENTRY,
    });

    // Plain defaults live outside the config/preset graph, so this browser
    // entry reaches no zfb engine import or other forbidden dependency.
    expect(violations).toEqual([]);
    expect(specifiers.length).toBeGreaterThan(0);
  });

  it("keeps its emitted declaration graph free of forbidden specifiers", async () => {
    expect(existsSync(DIST_DTS), `${DIST_DTS} missing — run package build`).toBe(true);
    const { analyzeDeclarationGraph } = await loadGraphHelper();
    const { violations, files } = analyzeDeclarationGraph(DIST_DTS);

    expect(
      violations,
      violations.map((v) => `${v.specifier} (${v.label}) in ${v.importer}`).join("\n"),
    ).toEqual([]);
    expect(files.length).toBeGreaterThan(1);
  });

  it("is exported exactly and included in the prepack contract", () => {
    const pkg = JSON.parse(readFileSync(resolve(PKG_ROOT, "package.json"), "utf8")) as {
      exports: Record<string, unknown>;
      scripts: Record<string, string>;
    };
    expect(pkg.exports["./route-context-payload"]).toEqual({
      types: "./dist/route-context-payload/index.d.ts",
      default: "./dist/route-context-payload/index.js",
    });
    expect(pkg.scripts["check:prepack-contract"]).toContain(
      "check-route-context-payload.mjs",
    );
  });
});
