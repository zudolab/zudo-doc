import { describe, it, expect, vi, afterEach } from "vitest";
import { z } from "zod";
import { zudoDoc, DEFAULT_SETTINGS } from "../config.js";
import { zudoDocPreset } from "../preset.js";
import { buildDocsSchema as defaultBuildDocsSchema } from "../docs-schema/index.js";
import { defaultDirectiveVocabulary } from "../directive-vocabulary-defaults/index.js";
import { defaultTranslations } from "../i18n-defaults/index.js";
import { defaultColorSchemes } from "../color-schemes-defaults/index.js";
import { packageWindConfig, zudoDocWindPreset } from "../wind/index.js";

const invalidHeadingIdConfig: Parameters<typeof zudoDoc>[0] = {
  // @ts-expect-error The removed strategy setting is rejected by the config type.
  headingIdStrategy: "flat",
};
void invalidHeadingIdConfig;

const invalidGithubAutolinksConfig: Parameters<typeof zudoDoc>[0] = {
  // @ts-expect-error The removed githubAutolinksRepo setting is rejected by the config type.
  githubAutolinksRepo: "owner/repo",
};
void invalidGithubAutolinksConfig;

const invalidFindInPageConfig: Parameters<typeof zudoDoc>[0] = {
  // @ts-expect-error The removed findInPage setting is rejected by the config type.
  findInPage: true,
};
void invalidFindInPageConfig;

// The routes plugin descriptor's options carry the serializable virtual-module
// payload. Helper to pull it out of a built config.
function routesOptions(config: ReturnType<typeof zudoDoc>) {
  const routes = (config.plugins ?? []).find(
    (p) => p.name === "@takazudo/zudo-doc/plugins/routes",
  );
  return routes?.options as
    | {
        settings: Record<string, unknown>;
        translations: Record<string, unknown>;
        tagVocabulary: unknown[];
        colorSchemes: unknown;
      }
    | undefined;
}

// Recursively assert no value in `node` is a function (serializability gate).
function assertNoFunctions(node: unknown, path = "root"): void {
  if (typeof node === "function") {
    throw new Error(`function value found at ${path}`);
  }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      assertNoFunctions(v, `${path}.${k}`);
    }
  }
}

// ── Complete ZfbConfig shell ─────────────────────────────────────────────────
describe("zudoDoc() returns a complete ZfbConfig", () => {
  it("emits the v3 shell fields (port and base), without framework or Tailwind", () => {
    const config = zudoDoc({ siteName: "My Docs" });
    expect(config.port).toBe(4321);
    expect(config.base).toBe("/");
    expect(config).not.toHaveProperty("framework");
    expect(config).not.toHaveProperty("tailwind");
  });

  it("omits user wind by default and keeps package defaults in a zfb preset", () => {
    const config = zudoDoc({ siteName: "X" });

    expect(config).not.toHaveProperty("wind");
    expect(config.presets).toEqual([zudoDocWindPreset]);
    // zfb 3.2.0 annotates package manifests with preset provenance.
    expect(config.presets?.[0]?.wind).toEqual({
      ...packageWindConfig,
      manifests: {
        "zudo-doc": {
          path: "@takazudo/zudo-doc/wind.json",
          __zfb_source_package: "@takazudo/zudo-doc",
        },
      },
    });
  });

  it("keeps a partial user color override top-level beside package wind defaults", () => {
    const wind = { tokens: { colors: { accent: "var(--zd-accent)" } } };
    const config = zudoDoc({ wind });

    // zfb recursively merges this top-level override over the unchanged
    // package preset. The user object is not shallow-merged into Settings.
    expect(config.presets).toEqual([zudoDocWindPreset]);
    // zfb 3.2.0 annotates package manifests with preset provenance.
    expect(config.presets?.[0]?.wind).toEqual({
      ...packageWindConfig,
      manifests: {
        "zudo-doc": {
          path: "@takazudo/zudo-doc/wind.json",
          __zfb_source_package: "@takazudo/zudo-doc",
        },
      },
    });
    expect(config.wind).toEqual(wind);
    expect(routesOptions(config)?.settings).not.toHaveProperty("wind");
  });

  it("passes wind:false at top level so zfb disables generation over defaults", () => {
    const config = zudoDoc({ wind: false });

    expect(config.presets).toEqual([zudoDocWindPreset]);
    expect(config.wind).toBe(false);
  });

  it("includes the preset-owned fields (collections/plugins/markdown/…)", () => {
    const config = zudoDoc({ siteName: "X" });
    expect(config.collections?.map((c) => c.name)).toEqual(["docs"]);
    expect(config.codeHighlight).toEqual({
      mode: "class",
      defaultStylesheet: true,
    });
    expect(config.stripMdExt).toBe(true);
    // packageOwnedRoutes defaults on, so the routes plugin is present + first.
    expect(config.plugins?.[0]?.name).toBe("@takazudo/zudo-doc/plugins/routes");
  });

  it("passes `port` through when given, else defaults to 4321", () => {
    expect(zudoDoc({ port: 3000 }).port).toBe(3000);
    expect(zudoDoc({}).port).toBe(4321);
  });

  it("passes `adapter` and `bundle` through only when given", () => {
    const bare = zudoDoc({ siteName: "X" });
    expect(bare).not.toHaveProperty("adapter");
    expect(bare).not.toHaveProperty("bundle");

    const full = zudoDoc({
      adapter: "@takazudo/zfb-adapter-cloudflare",
      bundle: { exclude: ["components/*.stories.tsx"] },
    });
    expect(full.adapter).toBe("@takazudo/zfb-adapter-cloudflare");
    expect(full.bundle).toEqual({ exclude: ["components/*.stories.tsx"] });
  });

  it("defaults reserveTocSpace to true when an existing config omits it", () => {
    const existingConfig = { siteName: "Existing" } satisfies Parameters<typeof zudoDoc>[0];
    expect(routesOptions(zudoDoc(existingConfig))?.settings.reserveTocSpace).toBe(true);
    expect(routesOptions(zudoDoc({ reserveTocSpace: true }))?.settings.reserveTocSpace).toBe(true);
    expect(routesOptions(zudoDoc({ reserveTocSpace: false }))?.settings.reserveTocSpace).toBe(false);
    expect(DEFAULT_SETTINGS.reserveTocSpace).toBe(true);
  });

  it("passes `strictContentBridge` through only when given", () => {
    const bare = zudoDoc({ siteName: "X" });
    expect(bare).not.toHaveProperty("strictContentBridge");

    const full = zudoDoc({ strictContentBridge: true });
    expect(full.strictContentBridge).toBe(true);
  });
});

// ── Default-merge semantics (omitted vs explicit-false vs override) ───────────
describe("zudoDoc() default-merge semantics", () => {
  it("rejects the removed headingIdStrategy setting", () => {
    expect(() =>
      zudoDoc({
        headingIdStrategy: "flat",
      } as unknown as Parameters<typeof zudoDoc>[0]),
    ).toThrow(/headingIdStrategy is no longer supported/);
  });

  it("rejects the removed githubAutolinksRepo setting", () => {
    expect(() =>
      zudoDoc({
        githubAutolinksRepo: "owner/repo",
      } as unknown as Parameters<typeof zudoDoc>[0]),
    ).toThrow(/githubAutolinksRepo is no longer supported/);
  });

  it("rejects the removed findInPage setting and tells the user to remove the key", () => {
    for (const value of [true, false]) {
      expect(() =>
        zudoDoc({
          findInPage: value,
        } as unknown as Parameters<typeof zudoDoc>[0]),
      ).toThrow(
        new TypeError(
          "findInPage is no longer supported; the find-in-page bar was removed in 11.0.0, so remove the findInPage key from your zudoDoc() settings",
        ),
      );
    }
  });

  it("accepts a config without the removed findInPage key", () => {
    expect(() => zudoDoc({ siteName: "Docs" })).not.toThrow();
    expect(() => zudoDoc()).not.toThrow();
  });

  // #3244 codex review finding 2: a comma in a version slug would desync the
  // comma-joined `data-doc-unavailable-versions` client payload
  // (`version-availability/index.ts`) from the real `data-version-slug` DOM
  // value, silently leaving a genuinely-unavailable version's link enabled.
  it("rejects a version slug containing a comma", () => {
    expect(() =>
      zudoDoc({
        versions: [{ slug: "1,0", label: "1,0", docsDir: "content/v1" }],
      }),
    ).toThrow(/Invalid version slug "1,0"/);
  });

  it("accepts comma-free version slugs", () => {
    expect(() =>
      zudoDoc({
        versions: [{ slug: "1.0", label: "1.0", docsDir: "content/v1" }],
      }),
    ).not.toThrow();
  });

  // #4261: mounting the package panel while shadowing `zdtp-loader` with the
  // throwing stub is a green build that breaks in the browser. Reject the pair
  // at config resolution, in `zudoDoc()` as well as `zudoDocPreset()`.
  it("rejects designTokenPanel: true with bundleZdtp: false", () => {
    expect(() => zudoDoc({ designTokenPanel: true, bundleZdtp: false })).toThrow(
      /bundleZdtp/,
    );
  });

  // #4261: the point of the new field — a host that mounts its own panel via
  // `@takazudo/zudo-doc/design-token-panel-bootstrap` keeps the package panel
  // off but still needs the real loader, so the shadowing plugin must drop out.
  it("omits the zdtp-loader plugin for designTokenPanel: false with bundleZdtp: true", () => {
    const names = (zudoDoc({ designTokenPanel: false, bundleZdtp: true }).plugins ?? []).map(
      (p) => p.name,
    );
    expect(names).not.toContain("@takazudo/zudo-doc/plugins/zdtp-loader");

    // Derived default unchanged: omitting `bundleZdtp` still shadows it.
    const defaultNames = (zudoDoc({ designTokenPanel: false }).plugins ?? []).map((p) => p.name);
    expect(defaultNames).toContain("@takazudo/zudo-doc/plugins/zdtp-loader");
  });

  describe("asset viewer path settings", () => {
    it("uses the documented asset viewer defaults", () => {
      const options = routesOptions(zudoDoc({}));
      expect(DEFAULT_SETTINGS.assetViewer).toBe(false);
      expect(DEFAULT_SETTINGS.assetViewerDir).toBe("assets");
      expect(DEFAULT_SETTINGS.assetViewerRoutePrefix).toBe("files");
      expect(DEFAULT_SETTINGS.assetViewerExclude).toEqual([]);
      expect(DEFAULT_SETTINGS.assetViewerIndex).toBe(false);
      expect(options).toMatchObject({
        assetViewer: false,
        assetViewerDir: "assets",
        assetViewerRoutePrefix: "files",
        assetViewerExclude: [],
      });
    });

    it("rejects colliding asset and viewer route prefixes", () => {
      expect(() =>
        zudoDoc({ assetViewerDir: "x", assetViewerRoutePrefix: "x" }),
      ).toThrow(/assetViewerDir and assetViewerRoutePrefix must differ/);
    });

    it.each([
      ["", "files"],
      ["/assets", "files"],
      ["assets/", "files"],
      ["assets", "files/"],
      ["assets/../private", "files"],
      ["assets", "files/../private"],
      ["assets\\files", "files"],
      ["assets/client", "files"],
    ])("rejects invalid asset viewer path pair %j", (assetDir, routePrefix) => {
      expect(() =>
        zudoDoc({ assetViewerDir: assetDir, assetViewerRoutePrefix: routePrefix }),
      ).toThrow(/assetViewerDir|assetViewerRoutePrefix/);
    });

    it("accepts relative single- and multi-segment asset viewer paths", () => {
      expect(() =>
        zudoDoc({ assetViewerDir: "public-assets/source", assetViewerRoutePrefix: "files" }),
      ).not.toThrow();
      expect(() =>
        zudoDoc({ assetViewerDir: "assets", assetViewerRoutePrefix: "reference/files" }),
      ).not.toThrow();
    });
  });

  describe("transclude and asset-page indexing settings", () => {
    it("defaults both settings off", () => {
      const config = zudoDoc({});
      const options = routesOptions(config);

      expect(DEFAULT_SETTINGS.transclude).toBe(false);
      expect(DEFAULT_SETTINGS.assetViewerIndexing).toBe(false);
      expect(config.markdown?.features?.transclude).toBeUndefined();
      expect(options?.settings.transclude).toBe(false);
      expect(options?.settings.assetViewerIndexing).toBe(false);
    });

    it("threads transclude as an object-typed markdown feature", () => {
      expect(zudoDoc({ transclude: true }).markdown?.features?.transclude).toEqual({});
    });

    it("keeps omitted asset-page indexing subkeys off for a partial object", () => {
      const options = routesOptions(
        zudoDoc({ assetViewerIndexing: { search: true } }),
      );
      const indexing = options?.settings.assetViewerIndexing as
        | { search?: boolean; llmsTxt?: boolean; sitemap?: boolean }
        | false
        | undefined;

      expect(indexing).toEqual({ search: true });
      const partial = indexing && typeof indexing === "object" ? indexing : {};
      expect(partial.llmsTxt).not.toBe(true);
      expect(partial.sitemap).not.toBe(true);
    });
  });

  // #3471: an empty-string href resolves to the CURRENT document per the
  // HTML spec, so `favicon: ""` silently makes every page fetch its own HTML
  // as a "favicon", and `logo: ""` renders a CSS mask of an empty path.
  // #3474 rejects the exact empty string loudly at config resolution.
  describe("empty-string logo/favicon rejection (#3474)", () => {
    it("rejects logo: \"\"", () => {
      expect(() => zudoDoc({ logo: "" })).toThrow(TypeError);
      expect(() => zudoDoc({ logo: "" })).toThrow(/logo/);
    });

    it("rejects favicon: \"\"", () => {
      expect(() => zudoDoc({ favicon: "" })).toThrow(TypeError);
      expect(() => zudoDoc({ favicon: "" })).toThrow(/favicon/);
    });

    it("rejects an empty-string favicon object slot, naming the slot", () => {
      expect(() => zudoDoc({ favicon: { svg: "" } })).toThrow(/favicon\.svg/);
      expect(() => zudoDoc({ favicon: { ico: "" } })).toThrow(/favicon\.ico/);
      expect(() => zudoDoc({ favicon: { png32: "" } })).toThrow(/favicon\.png32/);
      expect(() => zudoDoc({ favicon: { png16: "" } })).toThrow(/favicon\.png16/);
    });

    it("favicon: {} (no slots) stays valid and emits nothing", () => {
      expect(() => zudoDoc({ favicon: {} })).not.toThrow();
    });

    it("whitespace-only logo/favicon does NOT throw (only the exact empty string is rejected)", () => {
      expect(() => zudoDoc({ logo: " " })).not.toThrow();
      expect(() => zudoDoc({ favicon: " " })).not.toThrow();
      expect(() => zudoDoc({ favicon: { svg: " " } })).not.toThrow();
    });

    it("unchanged: false, \"auto\", omitted, and a fully-populated favicon object", () => {
      expect(() => zudoDoc({ logo: false })).not.toThrow();
      expect(() => zudoDoc({ logo: "auto" })).not.toThrow();
      expect(() => zudoDoc({})).not.toThrow();
      expect(() => zudoDoc({ favicon: false })).not.toThrow();
      expect(() => zudoDoc({ favicon: "auto" })).not.toThrow();
      expect(() =>
        zudoDoc({
          favicon: { svg: "/a.svg", ico: "/a.ico", png32: "/a-32.png", png16: "/a-16.png" },
        }),
      ).not.toThrow();
    });
  });

  it("omitted field falls back to DEFAULT_SETTINGS (mermaid defaults true)", () => {
    expect(zudoDoc({}).markdown?.features?.mermaid).toBe(true);
  });

  it("defaults the host doc controls and carries explicit values into resolved settings", () => {
    const defaults = routesOptions(zudoDoc({}));
    expect(DEFAULT_SETTINGS.docMetainfoFields).toEqual([
      "created",
      "updated",
      "author",
    ]);
    expect(DEFAULT_SETTINGS.docHistoryUi).toBe(true);
    expect(defaults?.settings.docMetainfoFields).toEqual([
      "created",
      "updated",
      "author",
    ]);
    expect(defaults?.settings.docHistoryUi).toBe(true);

    const override = routesOptions(
      zudoDoc({ docMetainfoFields: ["updated"], docHistoryUi: false }),
    );
    expect(override?.settings.docMetainfoFields).toEqual(["updated"]);
    expect(override?.settings.docHistoryUi).toBe(false);
  });

  it("explicit `false` wins over a true-default (mermaid)", () => {
    expect(zudoDoc({ mermaid: false }).markdown?.features?.mermaid).toBe(false);
  });

  it("explicit `false` on packageOwnedRoutes drops the routes plugin", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const plugins = zudoDoc({ packageOwnedRoutes: false }).plugins ?? [];
    expect(plugins.map((p) => p.name)).not.toContain(
      "@takazudo/zudo-doc/plugins/routes",
    );
    warnSpy.mockRestore();
  });

  it("a non-default override wins (docsDir)", () => {
    const config = zudoDoc({ docsDir: "content/docs" });
    expect(config.collections?.[0]?.path).toBe("content/docs");
  });

  it("siteName rides into the routes virtual-module settings", () => {
    const opts = routesOptions(zudoDoc({ siteName: "Custom Name" }));
    expect(opts?.settings.siteName).toBe("Custom Name");
  });

  it("defaults the package-owned home layout to narrow", () => {
    const opts = routesOptions(zudoDoc({}));
    expect(DEFAULT_SETTINGS.home).toEqual({ wide: false, introMarkdown: "", sitemapHeading: "" });
    expect(opts?.settings.home).toEqual({ wide: false, introMarkdown: "", sitemapHeading: "" });
  });

  it("serializes the wide home opt-in into the route settings", () => {
    const opts = routesOptions(zudoDoc({ home: { wide: true } }));
    expect(opts?.settings.home).toEqual({ wide: true });
    expect(JSON.parse(JSON.stringify(opts?.settings)).home).toEqual({ wide: true });
  });

  it("defaults siteTreeNavIgnore to an empty list", () => {
    const opts = routesOptions(zudoDoc({}));
    expect(DEFAULT_SETTINGS.siteTreeNavIgnore).toEqual([]);
    expect(opts?.settings.siteTreeNavIgnore).toEqual([]);
  });

  it("defaults and serializes siteTreeNavInitiallyCollapsed", () => {
    expect(DEFAULT_SETTINGS.siteTreeNavInitiallyCollapsed).toEqual([]);
    expect(routesOptions(zudoDoc({}))?.settings.siteTreeNavInitiallyCollapsed).toEqual([]);
    expect(routesOptions(zudoDoc({ siteTreeNavInitiallyCollapsed: ["a/utilities"] }))?.settings.siteTreeNavInitiallyCollapsed).toEqual(["a/utilities"]);
  });

  it("serializes siteTreeNavIgnore into the route settings", () => {
    const opts = routesOptions(zudoDoc({ siteTreeNavIgnore: ["inbox"] }));
    expect(opts?.settings.siteTreeNavIgnore).toEqual(["inbox"]);
  });

  it("defaults siteTreeNavSecondary to an empty list", () => {
    const opts = routesOptions(zudoDoc({}));
    expect(DEFAULT_SETTINGS.siteTreeNavSecondary).toEqual([]);
    expect(opts?.settings.siteTreeNavSecondary).toEqual([]);
  });

  it("serializes siteTreeNavSecondary into the route settings", () => {
    const opts = routesOptions(zudoDoc({ siteTreeNavSecondary: ["changelog", "claude"] }));
    expect(opts?.settings.siteTreeNavSecondary).toEqual(["changelog", "claude"]);
  });
});

// ── Package opt-in settings, validation, and MCP-only bundler support ─────────
describe("zudoDoc() effective theme pack", () => {
  const packOf = (config: ReturnType<typeof zudoDoc>) =>
    routesOptions(config)?.settings.themePack;

  it("resolves an omitted themePack to Graphite", () => {
    expect(packOf(zudoDoc({}))).toBe("graphite");
  });

  it("treats null and undefined like an omitted themePack", () => {
    expect(packOf(zudoDoc({ themePack: undefined }))).toBe("graphite");
    // @ts-expect-error null is accepted at runtime from untyped configs.
    expect(packOf(zudoDoc({ themePack: null }))).toBe("graphite");
  });

  it("keeps an explicit \"classic\" as the Classic pack", () => {
    expect(packOf(zudoDoc({ themePack: "classic" }))).toBe("classic");
  });

  it("resolves an explicit \"default\" to Graphite (alias)", () => {
    expect(packOf(zudoDoc({ themePack: "default" }))).toBe("graphite");
    const custom = { Mine: defaultColorSchemes[Object.keys(defaultColorSchemes)[0]!]! };
    expect(packOf(zudoDoc({ themePack: "default", colorSchemes: custom }))).toBe("graphite");
  });

  it("keeps Classic when custom colorSchemes are supplied without a pack", () => {
    const custom = { Mine: defaultColorSchemes[Object.keys(defaultColorSchemes)[0]!]! };
    expect(packOf(zudoDoc({ colorSchemes: custom }))).toBe("classic");
  });

  it("does not treat the package's own colorSchemes as custom", () => {
    expect(packOf(zudoDoc({ colorSchemes: defaultColorSchemes }))).toBe("graphite");
  });

  it("keeps Classic for a fixed colorMode:false without a pack", () => {
    expect(packOf(zudoDoc({ colorMode: false }))).toBe("classic");
  });

  it("lets an explicit pack win over custom schemes and fixed mode", () => {
    const custom = { Mine: defaultColorSchemes[Object.keys(defaultColorSchemes)[0]!]! };
    expect(packOf(zudoDoc({ themePack: "quiet-slate", colorSchemes: custom }))).toBe("quiet-slate");
    expect(packOf(zudoDoc({ themePack: "warm-mineral", colorMode: false }))).toBe("warm-mineral");
  });
});

describe("zudoDoc() headerBrand (#4631)", () => {
  type Overrides = Parameters<typeof zudoDoc>[0];

  it("defaults headerBrand to false", () => {
    expect(DEFAULT_SETTINGS.headerBrand).toBe(false);
  });

  it("accepts omitted, false, and a non-empty icon", () => {
    expect(() => zudoDoc({})).not.toThrow();
    expect(() => zudoDoc({ headerBrand: false })).not.toThrow();
    expect(() => zudoDoc({ headerBrand: { icon: "/img/icon.svg" } })).not.toThrow();
  });

  it.each([
    ["true", true, /headerBrand/],
    ["a string", "/img/icon.svg", /headerBrand/],
    ["an array", [], /headerBrand/],
    ["a missing icon", {}, /headerBrand\.icon/],
    ["a non-string icon", { icon: 1 }, /headerBrand\.icon/],
    ["an empty icon", { icon: "" }, /headerBrand\.icon/],
  ])("rejects %s with a TypeError naming the field", (_label, value, pattern) => {
    const overrides = { headerBrand: value } as unknown as Overrides;
    expect(() => zudoDoc(overrides)).toThrow(TypeError);
    expect(() => zudoDoc(overrides)).toThrow(pattern);
  });
});

describe("zudoDoc() contentSignals", () => {
  type Overrides = Parameters<typeof zudoDoc>[0];

  it("defaults to false, which publishes no Content-Signal line", () => {
    expect(DEFAULT_SETTINGS.contentSignals).toBe(false);
  });

  it("accepts false and objects of booleans", () => {
    expect(() => zudoDoc({ contentSignals: false })).not.toThrow();
    expect(() => zudoDoc({ contentSignals: {} })).not.toThrow();
    expect(() => zudoDoc({ contentSignals: { search: true, aiInput: true, aiTrain: false } })).not.toThrow();
  });

  it.each([
    ["true", true, /contentSignals/],
    ["a string", "search=yes", /contentSignals/],
    ["an array", [], /contentSignals/],
    ["a robots.txt key", { "ai-train": false }, /unknown key "ai-train"/],
    ["a yes/no string value", { aiTrain: "no" }, /contentSignals\.aiTrain/],
  ])("rejects %s with a TypeError naming the field", (_label, value, pattern) => {
    const overrides = { contentSignals: value } as unknown as Overrides;
    expect(() => zudoDoc(overrides)).toThrow(TypeError);
    expect(() => zudoDoc(overrides)).toThrow(pattern);
  });
});

describe("agent documentation config", () => {
  it("defaults Copy Markdown on while export and MCP stay off", () => {
    expect(DEFAULT_SETTINGS.agentExport).toBe(false);
    expect(DEFAULT_SETTINGS.mcp).toBe(false);
    expect(DEFAULT_SETTINGS.copyMarkdown).toBe(true);
    expect(routesOptions(zudoDoc({}))?.settings).toMatchObject({
      agentExport: false,
      copyMarkdown: true,
      mcp: false,
    });
  });

  it("preserves an explicit Copy Markdown opt-out without changing export", () => {
    expect(routesOptions(zudoDoc({ agentExport: true, copyMarkdown: false }))?.settings).toMatchObject({
      agentExport: true,
      copyMarkdown: false,
    });
  });

  it("allows static export by itself and MCP when static export is enabled", () => {
    expect(routesOptions(zudoDoc({ agentExport: true }))?.settings).toMatchObject({
      agentExport: true,
      copyMarkdown: true,
      mcp: false,
    });
    expect(routesOptions(zudoDoc({ agentExport: true, mcp: true }))?.settings).toMatchObject({
      agentExport: true,
      mcp: true,
    });
  });

  it("rejects MCP without agent export using the locked actionable message", () => {
    expect(() => zudoDoc({ mcp: true })).toThrow(
      "MCP requires agentExport: true. Remove the explicit agent export disable or disable MCP.",
    );
    expect(() => zudoDoc({ agentExport: false, mcp: true })).toThrow(
      "MCP requires agentExport: true. Remove the explicit agent export disable or disable MCP.",
    );
  });

  it.each([
    ["agentExport", "enabled"],
    ["copyMarkdown", "false"],
    ["copyMarkdown", null],
    ["mcp", 1],
  ])("rejects unsupported runtime value for %s", (field, value) => {
    expect(() =>
      zudoDoc({ [field]: value } as unknown as Parameters<typeof zudoDoc>[0]),
    ).toThrow(`${field} must be a boolean.`);
  });

  it("adds required MCP main fields while preserving caller bundle options and field order", () => {
    const bundle = {
      exclude: ["components/*.stories.tsx"],
      external: ["optional-cjs-package"],
      mainFields: ["browser", "module"],
    };
    const config = zudoDoc({ agentExport: true, mcp: true, bundle });

    expect(config.bundle).toEqual({
      exclude: ["components/*.stories.tsx"],
      external: ["optional-cjs-package"],
      mainFields: ["browser", "module", "main"],
    });
  });

  it("does not change the caller bundle when MCP is disabled", () => {
    const bundle = { exclude: ["components/*.stories.tsx"], mainFields: ["browser"] };
    expect(zudoDoc({ bundle }).bundle).toBe(bundle);
    expect(zudoDoc({ agentExport: true }).bundle).toBeUndefined();
  });

  it("adds the required fields without duplicating caller-provided entries", () => {
    expect(
      zudoDoc({
        agentExport: true,
        mcp: true,
        bundle: { mainFields: ["main", "browser", "module"] },
      }).bundle?.mainFields,
    ).toEqual(["main", "browser", "module"]);
  });
});

// ── Serializability split (virtual-module payload carries no functions) ───────
describe("zudoDoc() serializability split", () => {
  it("the routes plugin options contain no function values", () => {
    const opts = routesOptions(
      zudoDoc({ siteName: "X", buildDocsSchema: () => defaultBuildDocsSchema() }),
    );
    expect(opts).toBeDefined();
    assertNoFunctions(opts);
  });

  it("the serialized settings do NOT leak the escape-hatch / shell fields", () => {
    const opts = routesOptions(
      zudoDoc({
        siteName: "X",
        buildDocsSchema: () => defaultBuildDocsSchema(),
        directives: { note: "Note" },
        translations: { en: {} },
        colorSchemes: {},
        tagVocabularyEntries: [{ id: "ai", label: "AI" }],
        port: 3000,
        adapter: "@takazudo/zfb-adapter-cloudflare",
        bundle: { exclude: [] },
      }),
    );
    const settings = opts?.settings ?? {};
    for (const leaked of [
      "buildDocsSchema",
      "directives",
      "translations",
      "colorSchemes",
      "tagVocabularyEntries",
      "port",
      "adapter",
      "bundle",
    ]) {
      expect(settings).not.toHaveProperty(leaked);
    }
  });

  it("the whole routes payload survives a JSON round-trip (JSON-serializable)", () => {
    const opts = routesOptions(zudoDoc({ siteName: "X" }));
    expect(() => JSON.stringify(opts)).not.toThrow();
  });
});

// ── Zero-override == zudoDocPreset() with the package defaults ────────────────
describe("zudoDoc({}) preset-owned output equals zudoDocPreset() with template defaults", () => {
  it("matches collections/plugins/markdown/codeHighlight/resolveMarkdownLinks/… field-for-field", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const config = zudoDoc({});

    const expected = zudoDocPreset({
      settings: DEFAULT_SETTINGS,
      buildDocsSchema: () =>
        defaultBuildDocsSchema({
          tagGovernance: DEFAULT_SETTINGS.tagGovernance,
          tagVocabulary: undefined,
        }),
      directiveVocabulary: defaultDirectiveVocabulary,
      translations: defaultTranslations,
      colorSchemes: defaultColorSchemes,
      tagVocabulary: [],
    });

    expect(config.collections).toEqual(expected.collections);
    expect(config.plugins).toEqual(expected.plugins);
    expect(config.markdown).toEqual(expected.markdown);
    expect(config.codeHighlight).toEqual(expected.codeHighlight);
    expect(config.resolveMarkdownLinks).toEqual(expected.resolveMarkdownLinks);
    expect(config.stripMdExt).toBe(expected.stripMdExt);
    expect(config.trailingSlash).toBe(expected.trailingSlash);
    expect(config.minifyHtml).toBe(expected.minifyHtml);

    warnSpy.mockRestore();
  });
});

// ── buildPlugins() diagnostics (gate 5) ──────────────────────────────────────
describe("zudoDoc() build-time diagnostics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("default users emit NO warning (translations + colorSchemes auto-supplied)", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    zudoDoc({ siteName: "X" });
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("still warns when packageOwnedRoutes is off and content is configured (#2404)", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    // DEFAULT_SETTINGS.docsDir is non-empty, so content is configured.
    zudoDoc({ packageOwnedRoutes: false });
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0]?.[0]).toContain(
      "packageOwnedRoutes is off but doc content is configured",
    );
  });
});

// ── Escape-hatch overrides flow to the right places ──────────────────────────
describe("zudoDoc() escape-hatch overrides", () => {
  it("`directives` override replaces the markdown directive map", () => {
    const config = zudoDoc({ directives: { note: "MyNote" } });
    expect(config.markdown?.features?.directives).toEqual({ note: "MyNote" });
  });

  it("translation additions merge over defaults while other data overrides ride into routes options", () => {
    const opts = routesOptions(
      zudoDoc({
        translations: { en: { "doc.allTags": "Every tag" } },
        colorSchemes: { "Custom": defaultColorSchemes["Default Dark"]! },
        tagVocabularyEntries: [{ id: "ai", label: "AI" }],
      }),
    );
    expect(opts?.translations).toMatchObject({
      en: {
        "doc.allTags": "Every tag",
        "asset.indexBadge": "Index",
      },
      ja: { "asset.indexBadge": "インデックス" },
      de: { "nav.gettingStarted": "Erste Schritte" },
    });
    expect(opts?.tagVocabulary).toEqual([{ id: "ai", label: "AI" }]);
    expect(opts?.colorSchemes).toHaveProperty("Custom");
  });

  it("`tagVocabularyEntries` + strict governance tightens the docs schema `tags`", () => {
    const strict = zudoDoc({
      tagVocabulary: true,
      tagGovernance: "strict",
      tagVocabularyEntries: [
        { id: "ai", label: "AI" },
        { id: "guide", label: "Guide" },
      ],
    });
    const loose = zudoDoc({});
    const tagsJson = (config: typeof strict) =>
      JSON.stringify(
        (config.collections?.[0]?.schema as { properties?: { tags?: unknown } })?.properties?.tags,
      );
    // The JSON Schema zfb validates against carries the membership enum (strict)
    // and the ID grammar pattern (every mode).
    expect(tagsJson(strict)).toContain('"enum":["ai","guide"]');
    expect(tagsJson(loose)).toContain("^[a-z0-9]+(?:-[a-z0-9]+)*$");
    expect(tagsJson(loose)).not.toContain("enum");
  });

  it("`buildDocsSchema` override replaces the schema builder", () => {
    const custom = zudoDoc({
      // A schema with a distinctive extra field so the JSON Schema differs.
      buildDocsSchema: () =>
        z.object({ title: z.string(), zzz_marker: z.string() }).passthrough(),
    });
    const schema = JSON.stringify(custom.collections?.[0]?.schema);
    expect(schema).toContain("zzz_marker");
  });
});

it("registers intro preparation for host routes without enabling package route injection", () => {
  const options = routesOptions(zudoDoc({ packageOwnedRoutes: false, assetViewer: false, home: { introMarkdown: "Hello" } }));
  expect(options).toBeDefined();
  expect(options?.settings.packageOwnedRoutes).toBe(false);
  expect(routesOptions(zudoDoc({ packageOwnedRoutes: false, assetViewer: false, locales: { ja: { dir: "docs-ja", label: "日本語", introMarkdown: "紹介" } } }))).toBeDefined();
});
