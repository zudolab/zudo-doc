import { describe, it, expect, vi, afterEach } from "vitest";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { zudoDocPreset, type PresetSettings, type DirectiveVocabulary } from "../preset.js";
import { SEMANTIC_RAMP_DEFAULTS, type ColorScheme } from "../color-scheme-utils.js";
import { z } from "zod";

// Minimal valid ramp-native ColorScheme fixture. These preset tests only assert
// that a `colorSchemes` value is present (host-binding warning logic) — the
// concrete color values are irrelevant, so the ramps are all-black stubs.
const fixtureColorScheme: ColorScheme = {
  ramps: {
    base: Array.from({ length: 5 }, () => "#000"),
    accent: Array.from({ length: 3 }, () => "#000"),
    state: { danger: "#000", success: "#000", warning: "#000", info: "#000" },
  },
  map: {
    bg: { base: 4 },
    fg: { base: 0 },
    selectionBg: { base: 2 },
    selectionFg: { base: 0 },
    semantic: { ...SEMANTIC_RAMP_DEFAULTS },
    syntax: {},
  },
};

const __dirname = dirname(fileURLToPath(import.meta.url));
const presetSrc = resolve(__dirname, "../preset.ts");

// ── esbuild resolution ───────────────────────────────────────────────────
// esbuild is a declared dependency of this package. Only the surface the
// guard uses is typed here.
interface EsbuildBuildError extends Error {
  errors?: Array<{ text?: string }>;
}
interface EsbuildLike {
  build(opts: Record<string, unknown>): Promise<{
    errors: unknown[];
    outputFiles: Array<{ text: string }>;
  }>;
}

function loadEsbuild(): EsbuildLike {
  return createRequire(import.meta.url)("esbuild") as EsbuildLike;
}

// (success-path) Match `node:*` only as a real module specifier in BUNDLED
// CODE — in an import/export `from "node:..."`, a bare `import "node:..."`, or
// a `require("node:...")` call — so a `node:` substring inside an unrelated
// string literal in the output can't trip a false positive.
const NODE_CODE_RE = /(?:\bfrom\s*|\bimport\s*|\brequire\s*\(\s*)["'](node:[^"']+)["']/g;

function nodeSpecifiersInCode(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(NODE_CODE_RE)) {
    if (m[1]) found.add(m[1]);
  }
  return [...found];
}

// (throw-path) Match any quoted `node:*` in an esbuild DIAGNOSTIC message
// (e.g. `Could not resolve "node:fs"`). These have no import keyword, so the
// code regex above would miss them — a distinct scanner is required.
const NODE_DIAGNOSTIC_RE = /["'](node:[^"']+)["']/g;

function nodeSpecifiersInDiagnostics(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(NODE_DIAGNOSTIC_RE)) {
    if (m[1]) found.add(m[1]);
  }
  return [...found];
}

// ───────────────────────────────────────────────────────────────────────────
// NODE-FREE EVAL-GRAPH GUARD (mandatory, per #2325).
//
// zfb evaluates the config module through esbuild with `--platform=neutral`
// (mirrors zfb's `loader.rs:277`). A transitive `node:*` import would fail
// that load. The preset is the central node in the config eval graph, so this
// test bundles `src/preset.ts` exactly as zfb would — no `external`, so every
// bare specifier (incl. zod) is resolved & bundled — and asserts no `node:*`
// builtin is reachable.
//
// MECHANISM (verified against esbuild 0.27.x): under `--platform=neutral`
// esbuild does NOT shim `node:*` — it tries to RESOLVE it, and an unresolvable
// `node:fs`/`node:path`/… makes `build()` **reject** with a "Could not resolve"
// diagnostic on the thrown error's `.errors`. It does NOT succeed-with-a-literal
// `import "node:..."`. So the guard checks BOTH paths:
//   (1) throw path — a build failure whose diagnostics reference a `node:*`
//       specifier is a leak (fail with the offending names); any other build
//       error is a genuine test failure (re-thrown).
//   (2) success path — defense-in-depth: scan the emitted bundle for a literal
//       `node:*` specifier in case a future esbuild/config passes one through.
// This is the guard against the eval-graph footgun — NOT discipline.
//
// The package-default data modules that will be threaded into this eval graph
// via `zudoDoc()` (#2657) — `i18n-defaults`, `color-schemes-defaults`,
// `docs-schema`, `z-index-defaults`, `frontmatter-preview-defaults`,
// `directive-vocabulary-defaults` (epic #2651, S4 #2654) — are covered by the
// same mechanism in `foundation-eval-graph.test.ts`'s `NODE_FREE_MODULES`
// list, which already generalizes this single-entry-point guard to a list of
// modules. Extended there instead of duplicated here.
// ───────────────────────────────────────────────────────────────────────────
describe("preset eval-graph is node-builtin-free (--platform=neutral)", () => {
  it("bundles under platform=neutral with no reachable node:* builtin", async () => {
    const esbuild = loadEsbuild();

    let result: Awaited<ReturnType<EsbuildLike["build"]>>;
    try {
      result = await esbuild.build({
        entryPoints: [presetSrc],
        bundle: true,
        write: false,
        platform: "neutral",
        format: "esm",
        logLevel: "silent",
      });
    } catch (err) {
      // (1) Throw path. Inspect the build diagnostics for a node:* specifier.
      const buildErr = err as EsbuildBuildError;
      const diagnostics = (buildErr.errors ?? [])
        .map((e) => e.text ?? "")
        .join("\n");
      const leaked = nodeSpecifiersInDiagnostics(diagnostics);
      if (leaked.length > 0) {
        throw new Error(
          `preset eval graph leaked node:* builtins (unresolvable under platform=neutral): ${leaked.join(", ")}`,
        );
      }
      // A build failure unrelated to node:* is a genuine test failure.
      throw err;
    }

    // (2) Success path. No node:* in the emitted bundle.
    expect(result.errors).toEqual([]);
    expect(result.outputFiles.length).toBeGreaterThan(0);

    const bundled = result.outputFiles.map((f: { text: string }) => f.text).join("\n");
    const offenders = nodeSpecifiersInCode(bundled);

    expect(
      offenders,
      `preset eval graph leaked node:* builtins: ${offenders.join(", ")}`,
    ).toEqual([]);
  });

  // Self-test: prove the detector is LIVE, not dead code. A module that imports
  // a node builtin MUST be flagged by the same throw/scan logic the guard above
  // uses. If this ever stops flagging, the guard has silently lost its teeth
  // (the exact "refactored into a disabled state" failure mode raised in
  // review). Bundles a stdin probe so no temp file is written.
  it("DETECTS a node:* import (guard is not dead code)", async () => {
    const esbuild = loadEsbuild();
    const probe = {
      stdin: {
        contents: `import { readFileSync } from "node:fs"; export const x = typeof readFileSync;`,
        resolveDir: __dirname,
        loader: "ts",
      },
      bundle: true,
      write: false,
      platform: "neutral",
      format: "esm",
      logLevel: "silent",
    } as Record<string, unknown>;

    let leaked: string[];
    try {
      const r = await esbuild.build(probe);
      leaked = nodeSpecifiersInCode(r.outputFiles.map((f: { text: string }) => f.text).join("\n"));
    } catch (err) {
      const buildErr = err as EsbuildBuildError;
      leaked = nodeSpecifiersInDiagnostics(
        (buildErr.errors ?? []).map((e) => e.text ?? "").join("\n"),
      );
    }
    expect(leaked).toContain("node:fs");
  });
});

// ───────────────────────────────────────────────────────────────────────────
// Behavioral parity — the returned fragment reproduces the hand-written
// `zfb.config.ts` pipeline (collections loop, plugins, markdown.features,
// codeHighlight, resolveMarkdownLinks, stripMdExt, trailingSlash, minifyHtml).
// ───────────────────────────────────────────────────────────────────────────

// A fixture mirroring the showcase `settings` shape (the subset the preset
// reads) — default English + a `ja` locale + one English-only version.
const fixtureSettings: PresetSettings = {
  docsDir: "src/content/docs",
  defaultLocale: "en",
  locales: { ja: { dir: "src/content/docs-ja" } },
  versions: [{ slug: "1.0", docsDir: "src/content/docs-v1" }],
  base: "/",
  siteName: "zudo-doc",
  siteDescription: "Documentation base framework.",
  githubUrl: "https://github.com/zudolab/zudo-doc",
  siteUrl: "https://zudo-doc.takazudomodular.com",
  trailingSlash: true,
  minifyHtml: true,
  mermaid: true,
  onBrokenMarkdownLinks: "warn",
  llmsTxt: true,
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
  docHistory: true,
  docHistoryExclude: ["drafts/**"],
  assetViewer: true,
  assetViewerDir: "assets",
  assetViewerRoutePrefix: "files",
  assetViewerExclude: ["drafts/**"],
  docSources: [
    { id: "claude", preset: "claude-code", root: ".claude" },
    { id: "handbook", title: "Handbook", mappings: [{ id: "docs", root: "~/handbook", include: ["**/*.md"], format: "markdown" }] },
  ],
  defaultLocaleOnlyPrefixes: ["/docs/claude/"],
  packageOwnedRoutes: true,
};

const fixtureDirectives: DirectiveVocabulary = {
  note: "Note",
  tip: "Tip",
  info: "Info",
  warning: "Warning",
  danger: "Danger",
  caution: "Caution",
  details: "Details",
};

function buildFixtureSchema() {
  return z.object({ title: z.string(), tags: z.array(z.string()).optional() }).passthrough();
}

function preset() {
  return zudoDocPreset({
    settings: fixtureSettings,
    buildDocsSchema: buildFixtureSchema,
    directiveVocabulary: fixtureDirectives,
  });
}

describe("zudoDocPreset collections", () => {
  it("derives default + per-locale + per-version (+ version-locale) collections", () => {
    const { collections } = preset();
    expect(collections.map((c) => `${c.name}:${c.path}`)).toEqual([
      "docs:src/content/docs",
      "docs-ja:src/content/docs-ja",
      "docs-v-1.0:src/content/docs-v1",
    ]);
  });

  it("appends per-version-per-locale collections when a version has locales", () => {
    const r = zudoDocPreset({
      settings: {
        ...fixtureSettings,
        versions: [
          { slug: "2.0", docsDir: "src/content/docs-v2", locales: { ja: { dir: "src/content/docs-v2-ja" } } },
        ],
      },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.collections.map((c) => c.name)).toEqual(["docs", "docs-ja", "docs-v-2.0", "docs-v-2.0-ja"]);
  });

  it("reuses the same JSON-Schema object across every collection", () => {
    const { collections } = preset();
    const first = collections[0]?.schema;
    expect(first).toBeDefined();
    for (const c of collections) expect(c.schema).toBe(first);
    // And it is a real JSON Schema produced from the zod builder.
    expect(first).toMatchObject({ type: "object" });
  });

  it("emits only the default collection when no locales/versions are configured", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, locales: {}, versions: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.collections.map((c) => c.name)).toEqual(["docs"]);
  });

  // #3244 codex review finding 2 follow-up: `zudoDocPreset()` is a
  // documented, directly-spreadable public entry (see the doc comment above
  // its definition) — a consumer bypassing `zudoDoc()` must still hit the
  // comma-free version-slug guard, not just the `zudoDoc()` call path.
  it("rejects a version slug containing a comma even when called directly (bypassing zudoDoc())", () => {
    expect(() =>
      zudoDocPreset({
        settings: {
          ...fixtureSettings,
          versions: [{ slug: "1,0", docsDir: "src/content/docs-v1" }],
        },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      }),
    ).toThrow(/Invalid version slug "1,0"/);
  });

  // #3474, same rationale as the comma guard above: `zudoDocPreset()` is a
  // documented, directly-spreadable public entry — a consumer bypassing
  // `zudoDoc()` must still hit the empty-string logo/favicon guard (#3471).
  describe("empty-string logo/favicon rejection, called directly (bypassing zudoDoc())", () => {
    it("rejects logo: \"\"", () => {
      expect(() =>
        zudoDocPreset({
          settings: { ...fixtureSettings, logo: "" },
          buildDocsSchema: buildFixtureSchema,
          directiveVocabulary: fixtureDirectives,
        }),
      ).toThrow(/logo/);
    });

    it("rejects favicon: \"\"", () => {
      expect(() =>
        zudoDocPreset({
          settings: { ...fixtureSettings, favicon: "" },
          buildDocsSchema: buildFixtureSchema,
          directiveVocabulary: fixtureDirectives,
        }),
      ).toThrow(/favicon/);
    });

    it("rejects an empty-string favicon object slot, naming the slot", () => {
      expect(() =>
        zudoDocPreset({
          settings: { ...fixtureSettings, favicon: { png16: "" } },
          buildDocsSchema: buildFixtureSchema,
          directiveVocabulary: fixtureDirectives,
        }),
      ).toThrow(/favicon\.png16/);
    });

    it("favicon: {} (no slots) stays valid", () => {
      expect(() =>
        zudoDocPreset({
          settings: { ...fixtureSettings, favicon: {} },
          buildDocsSchema: buildFixtureSchema,
          directiveVocabulary: fixtureDirectives,
        }),
      ).not.toThrow();
    });

    it("whitespace-only logo/favicon does NOT throw", () => {
      expect(() =>
        zudoDocPreset({
          settings: { ...fixtureSettings, logo: " ", favicon: " " },
          buildDocsSchema: buildFixtureSchema,
          directiveVocabulary: fixtureDirectives,
        }),
      ).not.toThrow();
    });

    it("unchanged: omitted logo/favicon", () => {
      expect(() => preset()).not.toThrow();
    });
  });
});

describe("zudoDocPreset clientRouterFallback", () => {
  function routeSettings(settings: PresetSettings) {
    const { plugins } = zudoDocPreset({
      settings,
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    return plugins.find((p) => p.name === "@takazudo/zudo-doc/plugins/routes")
      ?.options?.["settings"];
  }

  it("leaves the runtime fallback unset when omitted", () => {
    expect(routeSettings(fixtureSettings)).not.toHaveProperty("clientRouterFallback");
  });

  it.each(["animate", "swap", "none"] as const)(
    "preserves %s without changing the host's transition setting",
    (clientRouterFallback) => {
      for (const dynamicPageTransition of [false, true]) {
        const host = { ...fixtureSettings, dynamicPageTransition };
        const settings = routeSettings({ ...host, clientRouterFallback });
        expect(JSON.parse(JSON.stringify(settings))).toMatchObject({
          dynamicPageTransition,
          clientRouterFallback,
        });
      }
    },
  );

  it.each(["custom", "SWAP", " swap ", null, false, true, 0])(
    "rejects untyped %j even when routing is disabled",
    (clientRouterFallback) => {
      const host = { ...fixtureSettings, dynamicPageTransition: false };
      // @ts-expect-error Exercise invalid input from an untyped direct caller.
      expect(() => routeSettings({ ...host, clientRouterFallback })).toThrow(/clientRouterFallback/);
    },
  );

  it("rejects a raw object without invoking its toJSON method", () => {
    const toJSON = vi.fn(() => "swap");
    // @ts-expect-error A serializable object is not a fallback mode.
    const settings: PresetSettings = { ...fixtureSettings, clientRouterFallback: { toJSON } };
    expect(() => routeSettings(settings)).toThrow(/clientRouterFallback/);
    expect(toJSON).not.toHaveBeenCalled();
  });

  it.each(["object", "invalid string"])(
    "forwards the validated getter value without a second read returning an %s",
    (trap) => {
      const toJSON = vi.fn(() => "none");
      const get = vi.fn<() => unknown>(() => trap === "object" ? { toJSON } : "custom")
        .mockReturnValueOnce("swap");
      const settings = Object.defineProperty({ ...fixtureSettings }, "clientRouterFallback", {
        enumerable: true,
        get,
      });

      const serialized = JSON.stringify(routeSettings(settings));
      expect(get).toHaveBeenCalledOnce();
      expect(toJSON).not.toHaveBeenCalled();
      expect(JSON.parse(serialized).clientRouterFallback).toBe("swap");
    },
  );

  it("rejects an invalid first getter value without reading a valid replacement", () => {
    const toJSON = vi.fn(() => "none");
    const get = vi.fn<() => unknown>(() => "swap").mockReturnValueOnce({ toJSON });
    const settings = Object.defineProperty({ ...fixtureSettings }, "clientRouterFallback", {
      enumerable: true,
      get,
    });

    expect(() => routeSettings(settings)).toThrow(/clientRouterFallback/);
    expect(get).toHaveBeenCalledOnce();
    expect(toJSON).not.toHaveBeenCalled();
  });
});

describe("zudoDocPreset headerBrand validation, called directly (bypassing zudoDoc())", () => {
  const callPreset = (headerBrand: unknown) =>
    zudoDocPreset({
      settings: { ...fixtureSettings, headerBrand } as PresetSettings,
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });

  it("accepts omitted, false, and a non-empty icon", () => {
    expect(() => preset()).not.toThrow();
    expect(() => callPreset(false)).not.toThrow();
    expect(() => callPreset({ icon: "/img/icon.svg" })).not.toThrow();
  });

  it.each([
    ["true", true, /headerBrand/],
    ["a number", 3, /headerBrand/],
    ["an array", [{ icon: "/a.svg" }], /headerBrand/],
    ["a missing icon", {}, /headerBrand\.icon/],
    ["a non-string icon", { icon: null }, /headerBrand\.icon/],
    ["an empty icon", { icon: "" }, /headerBrand\.icon/],
  ])("rejects %s with a TypeError naming the field", (_label, value, pattern) => {
    expect(() => callPreset(value)).toThrow(TypeError);
    expect(() => callPreset(value)).toThrow(pattern);
  });
});

describe("zudoDocPreset agent documentation config", () => {
  const callPreset = (settings: PresetSettings) =>
    zudoDocPreset({
      settings,
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });

  it("does not add bundle settings when MCP is disabled", () => {
    expect(callPreset(fixtureSettings)).not.toHaveProperty("bundle");
    expect(callPreset({ ...fixtureSettings, agentExport: true })).not.toHaveProperty("bundle");
  });

  it("adds the required main fields when MCP is enabled", () => {
    expect(callPreset({ ...fixtureSettings, agentExport: true, mcp: true }).bundle).toEqual({
      mainFields: ["module", "main"],
    });
  });

  it("rejects MCP without agent export using the locked message", () => {
    expect(() => callPreset({ ...fixtureSettings, mcp: true })).toThrow(
      "MCP requires agentExport: true. Remove the explicit agent export disable or disable MCP.",
    );
  });

  it("rejects unsupported runtime values through the direct preset API", () => {
    expect(() =>
      callPreset({ ...fixtureSettings, mcp: "yes" } as unknown as PresetSettings),
    ).toThrow("mcp must be a boolean.");
    expect(() =>
      callPreset({ ...fixtureSettings, agentExport: "yes" } as unknown as PresetSettings),
    ).toThrow("agentExport must be a boolean.");
  });
});

describe("zudoDocPreset plugins (bare-specifier descriptors)", () => {
  it("emits the package plugin specifiers in order (no project-relative copy-public since #2358)", () => {
    const { plugins } = preset();
    expect(plugins.map((p) => p.name)).toEqual([
      "@takazudo/zudo-doc/plugins/routes",
      "@takazudo/zudo-doc/plugins/doc-sources",
      "@takazudo/zudo-doc/plugins/doc-history",
      "@takazudo/zudo-doc/plugins/search-index",
      "@takazudo/zudo-doc/plugins/theme-packs",
      "@takazudo/zudo-doc/plugins/llms-txt",
      "@takazudo/zudo-doc/plugins/changelog",
      "@takazudo/zudo-doc/plugins/img-src-check",
      "@takazudo/zudo-doc/plugins/diff-loader",
    ]);
  });


  it("keeps private docSources configuration out of the serialized route context", () => {
    const routes = preset().plugins.find((p) => p.name === "@takazudo/zudo-doc/plugins/routes");
    const routeSettings = routes?.options?.["settings"] as Record<string, unknown>;
    expect(routeSettings).toBeDefined();
    expect(routeSettings).not.toHaveProperty("docSources");
    expect(JSON.stringify(routes?.options)).not.toContain("~/handbook");
  });

  it("threads the right options into each plugin", () => {
    const byName = Object.fromEntries(preset().plugins.map((p) => [p.name, p.options]));
    expect(byName["@takazudo/zudo-doc/plugins/doc-sources"]).toEqual({
      sources: fixtureSettings.docSources,
      docsDir: "src/content/docs",
      locales: { ja: { dir: "src/content/docs-ja" } },
      defaultLocale: "en",
      defaultLocaleOnlyPrefixes: ["/docs/claude/"],
      translations: {},
      excludeDirs: expect.any(Array),
    });
    expect(byName["@takazudo/zudo-doc/plugins/doc-history"]).toEqual({
      docsDir: "src/content/docs",
      locales: { ja: { dir: "src/content/docs-ja" } },
      base: "/",
      ui: true,
      exclude: ["drafts/**"],
    });
    expect(byName["@takazudo/zudo-doc/plugins/routes"]).toMatchObject({
      packageOwnedRoutes: true,
      assetViewer: true,
      assetViewerDir: "assets",
      assetViewerRoutePrefix: "files",
      assetViewerExclude: ["drafts/**"],
      docsDir: "src/content/docs",
      locales: { ja: { dir: "src/content/docs-ja" } },
      versions: [{ slug: "1.0", docsDir: "src/content/docs-v1" }],
      githubUrl: "https://github.com/zudolab/zudo-doc",
    });
    expect(byName["@takazudo/zudo-doc/plugins/search-index"]).toEqual({
      docsDir: "src/content/docs",
      locales: { ja: { dir: "src/content/docs-ja" } },
      base: "/",
      trailingSlash: true,
      assetScan: {
        assetViewer: true,
        assetViewerIndexing: false,
        assetViewerDir: "assets",
        assetViewerRoutePrefix: "files",
        assetViewerExclude: ["drafts/**"],
        base: "/",
        locales: { ja: { dir: "src/content/docs-ja" } },
        defaultLocaleOnlyPrefixes: ["/docs/claude/"],
      },
    });
    expect(byName["@takazudo/zudo-doc/plugins/theme-packs"]).toEqual({
      base: "/",
      themePack: "graphite",
      themePacks: undefined,
    });
    expect(byName["@takazudo/zudo-doc/plugins/llms-txt"]).toEqual({
      siteName: "zudo-doc",
      siteDescription: "Documentation base framework.",
      base: "/",
      siteUrl: "https://zudo-doc.takazudomodular.com",
      trailingSlash: true,
      defaultLocale: "en",
      agentExport: false,
      mcp: false,
      defaultLocaleDir: "src/content/docs",
      locales: [{ code: "ja", dir: "src/content/docs-ja" }],
      assetScan: {
        assetViewer: true,
        assetViewerIndexing: false,
        assetViewerDir: "assets",
        assetViewerRoutePrefix: "files",
        assetViewerExclude: ["drafts/**"],
        base: "/",
        locales: { ja: { dir: "src/content/docs-ja" } },
        defaultLocaleOnlyPrefixes: ["/docs/claude/"],
      },
    });
    expect(byName["@takazudo/zudo-doc/plugins/changelog"]).toEqual({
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
    });
    expect(byName["@takazudo/zudo-doc/plugins/img-src-check"]).toEqual({
      base: "/",
      onBroken: "warn",
    });
    // copy-public-plugin.mjs was removed in #2358; no project-relative plugin expected.
  });

  it("threads agent-export and MCP settings only through the llms descriptor", () => {
    const result = zudoDocPreset({
      settings: {
        ...fixtureSettings,
        defaultLocale: "ja",
        llmsTxt: true,
        agentExport: true,
        mcp: true,
      },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const llms = result.plugins.find((plugin) => plugin.name === "@takazudo/zudo-doc/plugins/llms-txt");
    const agentExport = result.plugins.find((plugin) => plugin.name === "@takazudo/zudo-doc/plugins/agent-export");

    expect(llms?.options).toMatchObject({
      defaultLocale: "ja",
      agentExport: true,
      mcp: true,
    });
    expect(agentExport?.options).toMatchObject({
      defaultLocale: "ja",
      trailingSlash: true,
    });
  });

  it("threads trailingSlash into every corpus URL producer (#4783)", () => {
    for (const trailingSlash of [true, false]) {
      const result = zudoDocPreset({
        settings: { ...fixtureSettings, trailingSlash, llmsTxt: true, agentExport: true },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      });
      for (const name of ["search-index", "llms-txt", "agent-export"]) {
        const plugin = result.plugins.find((entry) => entry.name === `@takazudo/zudo-doc/plugins/${name}`);
        expect(plugin?.options, `${name} trailingSlash=${trailingSlash}`).toMatchObject({ trailingSlash });
      }
    }
  });

  it("projects the HTML SiteTreeNav ordering and locale rules into agent export", () => {
    const result = zudoDocPreset({
      settings: {
        ...fixtureSettings,
        agentExport: true,
        headerNav: [{ categoryMatch: "manual", children: [{ categoryMatch: "reference" }] }, { categoryMatch: "!" }],
        siteTreeNavIgnore: ["ignored"],
        defaultLocaleOnlyPrefixes: ["/docs/default-only/"],
      },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const descriptor = result.plugins.find(({ name }) => name === "@takazudo/zudo-doc/plugins/agent-export");
    expect(descriptor?.options).toMatchObject({
      siteTreeNavCategoryOrder: ["manual", "reference", "!"],
      siteTreeNavIgnore: ["ignored"],
      defaultLocaleOnlyPrefixes: ["/docs/default-only/"],
    });
  });

  it("shares the serialized asset-scan projection with search and llms", () => {
    const byName = Object.fromEntries(preset().plugins.map((p) => [p.name, p.options]));
    const search = byName["@takazudo/zudo-doc/plugins/search-index"]?.["assetScan"];
    const llms = byName["@takazudo/zudo-doc/plugins/llms-txt"]?.["assetScan"];

    expect(search).toEqual(llms);
    expect(search).toMatchObject({
      assetViewer: true,
      assetViewerIndexing: false,
      assetViewerDir: "assets",
      assetViewerRoutePrefix: "files",
      assetViewerExclude: ["drafts/**"],
      base: "/",
      locales: { ja: { dir: "src/content/docs-ja" } },
      defaultLocaleOnlyPrefixes: ["/docs/claude/"],
    });
    expect(search).not.toHaveProperty("projectRoot");
  });

  it("threads settings.themePack / themePacks into the theme-packs plugin options", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, themePack: "foundry", themePacks: ["classic", "foundry"] },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const themePacks = r.plugins.find((p) => p.name === "@takazudo/zudo-doc/plugins/theme-packs");
    expect(themePacks?.options).toEqual({
      base: "/",
      themePack: "foundry",
      themePacks: ["classic", "foundry"],
    });
  });

  it("normalizes an omitted themePack for direct callers like zudoDoc() does", () => {
    const packOf = (args: Partial<Parameters<typeof zudoDocPreset>[0]>) => {
      const r = zudoDocPreset({
        settings: fixtureSettings,
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
        ...args,
      });
      const routes = r.plugins.find((p) => p.name === "@takazudo/zudo-doc/plugins/routes");
      const packs = r.plugins.find((p) => p.name === "@takazudo/zudo-doc/plugins/theme-packs");
      const routeSettings = (routes?.options as { settings: { themePack?: string } }).settings;
      expect(routeSettings.themePack).toBe((packs?.options as { themePack?: string }).themePack);
      return routeSettings.themePack;
    };
    expect(packOf({})).toBe("graphite");
    expect(packOf({ settings: { ...fixtureSettings, themePack: null } })).toBe("graphite");
    expect(packOf({ colorSchemes: {} })).toBe("classic");
    expect(packOf({ settings: { ...fixtureSettings, colorMode: false } })).toBe("classic");
    expect(
      packOf({ settings: { ...fixtureSettings, themePack: "graphite", colorMode: false }, colorSchemes: {} }),
    ).toBe("graphite");
    expect(packOf({ settings: { ...fixtureSettings, themePack: "classic" } })).toBe("classic");
  });

  it("defaults doc-history exclude patterns to an empty array", () => {
    const result = zudoDocPreset({
      settings: { ...fixtureSettings, docHistoryExclude: undefined },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const docHistory = result.plugins.find(
      (plugin) => plugin.name === "@takazudo/zudo-doc/plugins/doc-history",
    );

    expect(docHistory?.options?.["exclude"]).toEqual([]);
  });

  it("threads onBrokenMarkdownLinks severity into the raw image-source check", () => {
    const result = zudoDocPreset({
      settings: { ...fixtureSettings, onBrokenMarkdownLinks: "error" },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const imgSrcCheck = result.plugins.find(
      (plugin) => plugin.name === "@takazudo/zudo-doc/plugins/img-src-check",
    );
    expect(imgSrcCheck?.options).toEqual({ base: "/", onBroken: "error" });
  });

  it("threads docHistoryUi into the doc-history plugin as ui, defaulting to true", () => {
    const disabled = zudoDocPreset({
      settings: { ...fixtureSettings, docHistoryUi: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const disabledDocHistory = disabled.plugins.find(
      (plugin) => plugin.name === "@takazudo/zudo-doc/plugins/doc-history",
    );
    expect(disabledDocHistory?.options?.["ui"]).toBe(false);

    const omitted = zudoDocPreset({
      settings: { ...fixtureSettings, docHistoryUi: undefined },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const omittedDocHistory = omitted.plugins.find(
      (plugin) => plugin.name === "@takazudo/zudo-doc/plugins/doc-history",
    );
    expect(omittedDocHistory?.options?.["ui"]).toBe(true);
  });

  it("omits optional plugins when their settings are falsy, but keeps doc-sources reconciliation", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, docSources: [], docHistory: false, llmsTxt: false, changelogs: false, packageOwnedRoutes: false, assetViewer: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.plugins.map((p) => p.name)).toEqual([
      "@takazudo/zudo-doc/plugins/doc-sources",
      "@takazudo/zudo-doc/plugins/search-index",
      "@takazudo/zudo-doc/plugins/theme-packs",
      "@takazudo/zudo-doc/plugins/img-src-check",
    ]);
  });

  // #4201 + #4261. This case used to assert the plugin list straight off
  // `designTokenPanel`, which hard-coded the conflation #4261 reported: a host
  // mounting its OWN panel through `design-token-panel-bootstrap` had no way to
  // ask for the real loader without also mounting the package panel. Bundling
  // now follows `bundleZdtp ?? designTokenPanel` — omitting `bundleZdtp`
  // reproduces the old two-way behaviour exactly, which is why the #4201
  // regression gates in `route-injection-build.slow.test.ts` are untouched.
  it("lists the zdtp-loader plugin exactly when zdtp is bundled", () => {
    const names = (overrides: { designTokenPanel: boolean; bundleZdtp?: boolean }) =>
      zudoDocPreset({
        settings: { ...fixtureSettings, ...overrides },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      }).plugins.map((p) => p.name);

    const ZDTP_LOADER = "@takazudo/zudo-doc/plugins/zdtp-loader";

    // Derived default: `bundleZdtp` omitted → follows `designTokenPanel`.
    // The disabled gate is the on-disk default, so the plugin is absent when
    // zdtp is not bundled (#4877).
    expect(names({ designTokenPanel: false })).not.toContain(ZDTP_LOADER);
    expect(names({ designTokenPanel: true })).toContain(ZDTP_LOADER);

    // Explicit, agreeing with the derived default.
    expect(names({ designTokenPanel: false, bundleZdtp: false })).not.toContain(ZDTP_LOADER);
    expect(names({ designTokenPanel: true, bundleZdtp: true })).toContain(ZDTP_LOADER);

    // #4261's case: package panel off, real loader wanted.
    expect(names({ designTokenPanel: false, bundleZdtp: true })).toContain(ZDTP_LOADER);
  });

  // #4651: math on → swap math-block's gate for the real katex loader. Math
  // off keeps the on-disk gate, which does not mention katex.
  it("lists the katex-loader plugin exactly when math is on", () => {
    const names = (math: boolean | undefined) =>
      zudoDocPreset({
        settings: { ...fixtureSettings, math },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      }).plugins.map((p) => p.name);

    const KATEX_LOADER = "@takazudo/zudo-doc/plugins/katex-loader";
    expect(names(undefined)).not.toContain(KATEX_LOADER);
    expect(names(false)).not.toContain(KATEX_LOADER);
    expect(names(true)).toContain(KATEX_LOADER);
  });

  // #4652 / #4882: docHistory on → swap the diff gate for the real loader.
  // Gated on `docHistory` alone: `docHistoryUi: false` (dates-only mode) keeps
  // the feature on, so the real loader is still installed.
  it("lists the diff-loader plugin exactly when docHistory is on", () => {
    const names = (overrides: { docHistory: boolean | undefined; docHistoryUi?: boolean }) =>
      zudoDocPreset({
        settings: { ...fixtureSettings, ...overrides },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      }).plugins.map((p) => p.name);

    const DIFF_LOADER = "@takazudo/zudo-doc/plugins/diff-loader";
    expect(names({ docHistory: undefined })).not.toContain(DIFF_LOADER);
    expect(names({ docHistory: false })).not.toContain(DIFF_LOADER);
    expect(names({ docHistory: true })).toContain(DIFF_LOADER);
    expect(names({ docHistory: true, docHistoryUi: false })).toContain(DIFF_LOADER);
  });

  // #4261: the fourth row of the matrix is incoherent rather than a plugin-list
  // shape — a mounted package panel over a stubbed loader can only throw in the
  // browser. The guard lives in `zudoDocPreset()` (not only `zudoDoc()`) because
  // #4261's reporter spreads the preset into `defineConfig` directly.
  it("throws for designTokenPanel: true with bundleZdtp: false", () => {
    expect(() =>
      zudoDocPreset({
        settings: { ...fixtureSettings, designTokenPanel: true, bundleZdtp: false },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      }),
    ).toThrow(/bundleZdtp/);
  });

  // ── packageOwnedRoutes gate (Package-First Finale #2356, ADR
  //    route-injection-seam.md Decision 4) — off only when explicitly false.
  it("omits the routes plugin when packageOwnedRoutes and assetViewer are explicitly false", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: false, assetViewer: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.plugins.map((p) => p.name)).not.toContain("@takazudo/zudo-doc/plugins/routes");
  });

  it("keeps the routes plugin for assetViewer when packageOwnedRoutes is false", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: false, assetViewer: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    const routes = r.plugins.find((p) => p.name === "@takazudo/zudo-doc/plugins/routes");
    expect(routes?.options).toMatchObject({
      packageOwnedRoutes: false,
      assetViewer: true,
      assetViewerDir: "assets",
      assetViewerRoutePrefix: "files",
      assetViewerExclude: ["drafts/**"],
    });
  });

  it("keeps the routes plugin for MCP when ordinary package routes are disabled", () => {
    const result = zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: false, assetViewer: false, agentExport: true, mcp: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(result.plugins.find(plugin => plugin.name === "@takazudo/zudo-doc/plugins/routes")?.options)
      .toMatchObject({ packageOwnedRoutes: false, settings: { mcp: true } });
  });

  it("omits the routes plugin when packageOwnedRoutes is false and assetViewer is omitted", () => {
    const { assetViewer: _assetViewer, ...settingsWithoutAssetViewer } = fixtureSettings;
    const r = zudoDocPreset({
      settings: { ...settingsWithoutAssetViewer, packageOwnedRoutes: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.plugins.map((p) => p.name)).not.toContain("@takazudo/zudo-doc/plugins/routes");
  });

  it("adds the routes bare-specifier descriptor when packageOwnedRoutes is true", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
      translations: { en: { "doc.allTags": "All Tags" } },
      tagVocabulary: [{ id: "ai", label: "AI" }],
    });
    const routes = r.plugins.find((p) => p.name === "@takazudo/zudo-doc/plugins/routes");
    expect(routes).toBeDefined();
    // It is FIRST so injection happens before the other plugins' preBuild work.
    expect(r.plugins[0]?.name).toBe("@takazudo/zudo-doc/plugins/routes");
    // Options carry serializable settings/translations/tagVocabulary only.
    expect(routes?.options).toMatchObject({
      translations: { en: { "doc.allTags": "All Tags" } },
      tagVocabulary: [{ id: "ai", label: "AI" }],
    });
    expect((routes?.options as { settings: { packageOwnedRoutes?: boolean } }).settings.packageOwnedRoutes).toBe(true);
  });

  // ── default-on gate (#2404) ──────────────────────────────────────────────
  it("includes the routes plugin when packageOwnedRoutes is omitted (default-on, #2404)", () => {
    const { packageOwnedRoutes: _omitted, ...settingsWithoutFlag } = fixtureSettings;
    const r = zudoDocPreset({
      settings: settingsWithoutFlag,
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.plugins.map((p) => p.name)).toContain("@takazudo/zudo-doc/plugins/routes");
    expect(r.plugins[0]?.name).toBe("@takazudo/zudo-doc/plugins/routes");
  });

  describe("routing diagnostics during config evaluation (#4998)", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("accepts host routing when docsDir is set", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      zudoDocPreset({
        settings: { ...fixtureSettings, packageOwnedRoutes: false },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      });
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it("does NOT warn when packageOwnedRoutes is false and content roots are all empty", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      zudoDocPreset({
        settings: {
          ...fixtureSettings,
          packageOwnedRoutes: false,
          docsDir: "",
          locales: {},
          versions: false,
        },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
      });
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it("does NOT warn (about packageOwnedRoutes=false) when packageOwnedRoutes is true and bindings are supplied", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      zudoDocPreset({
        settings: { ...fixtureSettings, packageOwnedRoutes: true },
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
        // Supply both bindings so neither #2404 nor #2405 warning fires.
        translations: { en: { "doc.allTags": "All Tags" } },
        colorSchemes: { "Default Dark": fixtureColorScheme },
      });
      expect(warnSpy).not.toHaveBeenCalled();
    });

    it("does NOT warn (about packageOwnedRoutes=false) when packageOwnedRoutes is omitted and bindings are supplied (default-on)", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const { packageOwnedRoutes: _omitted, ...settingsWithoutFlag } = fixtureSettings;
      zudoDocPreset({
        settings: settingsWithoutFlag,
        buildDocsSchema: buildFixtureSchema,
        directiveVocabulary: fixtureDirectives,
        // Supply both bindings so neither #2404 nor #2405 warning fires.
        translations: { en: { "doc.allTags": "All Tags" } },
        colorSchemes: { "Default Dark": fixtureColorScheme },
      });
      expect(warnSpy).not.toHaveBeenCalled();
    });
  });
});

// ── #2405 warning: packageOwnedRoutes on but host bindings missing ────────────
describe("zudoDocPreset silent-degradation diagnostic (#2405)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("warns when packageOwnedRoutes is on and colorSchemes is absent", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
      translations: { en: { "doc.allTags": "All Tags" } },
      // colorSchemes intentionally absent
    });
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0]?.[0]).toContain("colorSchemes");
    expect(warnSpy.mock.calls[0]?.[0]).toContain("packageOwnedRoutes is on");
  });

  it("warns when packageOwnedRoutes is on and translations is absent", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
      // translations intentionally absent
      colorSchemes: { "Default Dark": fixtureColorScheme },
    });
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0]?.[0]).toContain("translations");
    expect(warnSpy.mock.calls[0]?.[0]).toContain("packageOwnedRoutes is on");
  });

  it("does NOT warn when packageOwnedRoutes is off (about missing bindings)", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
      // no colorSchemes, no translations — but routes are off so no binding warning
    });
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("does NOT warn when both translations and colorSchemes are supplied", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    zudoDocPreset({
      settings: { ...fixtureSettings, packageOwnedRoutes: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
      translations: { en: { "doc.allTags": "All Tags" } },
      colorSchemes: { "Default Dark": fixtureColorScheme },
    });
    expect(warnSpy).not.toHaveBeenCalled();
  });
});

describe("zudoDocPreset markdown.features", () => {
  it("reproduces the showcase feature block", () => {
    const { markdown } = preset();
    expect(markdown.features).toEqual({
      directives: {
        note: "Note",
        tip: "Tip",
        info: "Info",
        warning: "Warning",
        danger: "Danger",
        caution: "Caution",
        details: "Details",
      },
      mermaid: true,
      headingMarkerToc: true,
      githubAlerts: true,
      readingTime: true,
      codeEnrichment: {},
      codeTabs: true,
      ruby: true,
      tocExport: {},
      imageDimensions: {},
      linkValidation: { failOnBroken: false },
      headingIds: { strategy: "hierarchical" },
    });
  });

  it("copies (does not alias) the passed-in directive vocabulary", () => {
    const directives: DirectiveVocabulary = { note: "Note" };
    const r = zudoDocPreset({
      settings: fixtureSettings,
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: directives,
    });
    expect(r.markdown.features.directives).toEqual({ note: "Note" });
    expect(r.markdown.features.directives).not.toBe(directives);
  });

  it("threads settings.mermaid while keeping hierarchical heading IDs", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, mermaid: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.markdown.features.mermaid).toBe(false);
    expect(r.markdown.features.headingIds).toEqual({ strategy: "hierarchical" });
  });

  it("threads transclude as zfb's object-typed feature config", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, transclude: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.markdown.features.transclude).toEqual({});
  });

  // #3210 — zfb's markdown.gfm default is conservative (strikethrough +
  // table only); the preset turns on task lists + footnotes by default so
  // this is a real product default, not a config nobody ships.
  it("enables GFM task lists + footnotes by default", () => {
    const { markdown } = preset();
    expect(markdown.gfm).toEqual({ taskListItem: true, footnoteDefinition: true });
  });

});

describe("zudoDocPreset top-level pipeline fields", () => {
  it("emits class-mode codeHighlight, stripMdExt, trailingSlash, and minifyHtml", () => {
    const r = preset();
    expect(r.codeHighlight).toEqual({
      mode: "class",
      defaultStylesheet: true,
    });
    expect(r.codeHighlight).not.toHaveProperty("themeLight");
    expect(r.codeHighlight).not.toHaveProperty("themeDark");
    expect(r.codeHighlight).not.toHaveProperty("themesDir");
    expect(r.codeHighlight).not.toHaveProperty("classPrefix");
    expect(r.codeHighlight).not.toHaveProperty("roleClasses");
    expect(r.stripMdExt).toBe(true);
    expect(r.trailingSlash).toBe(true);
    expect(r.minifyHtml).toBe(true);
  });

  it("mirrors settings.trailingSlash", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, trailingSlash: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.trailingSlash).toBe(false);
  });

  it("defaults minifyHtml to true when the setting is omitted", () => {
    const { minifyHtml: _omitted, ...settingsWithoutMinifyHtml } = fixtureSettings;
    const r = zudoDocPreset({
      settings: settingsWithoutMinifyHtml,
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.minifyHtml).toBe(true);
  });

  it("mirrors settings.minifyHtml when explicitly false", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, minifyHtml: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.minifyHtml).toBe(false);
  });

  it("builds resolveMarkdownLinks dirs for docs + locales + versions", () => {
    const { resolveMarkdownLinks } = preset();
    expect(resolveMarkdownLinks.enabled).toBe(true);
    expect(resolveMarkdownLinks.onBrokenLinks).toBe("warn");
    expect(resolveMarkdownLinks.dirs).toEqual([
      { dir: "src/content/docs", routePrefix: "/docs/" },
      { dir: "src/content/docs-ja", routePrefix: "/ja/docs/" },
      { dir: "src/content/docs-v1", routePrefix: "/v/1.0/docs/" },
    ]);
  });

  it("threads settings.onBrokenMarkdownLinks into resolveMarkdownLinks", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, onBrokenMarkdownLinks: "error" },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.resolveMarkdownLinks.onBrokenLinks).toBe("error");
  });
});

describe("zudoDocPreset markdown.cjkFriendly", () => {
  it("forwards cjkFriendly: false to markdown.cjkFriendly", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, cjkFriendly: false },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.markdown.cjkFriendly).toBe(false);
  });

  it("forwards cjkFriendly: true to markdown.cjkFriendly", () => {
    const r = zudoDocPreset({
      settings: { ...fixtureSettings, cjkFriendly: true },
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.markdown.cjkFriendly).toBe(true);
  });

  it("leaves markdown.cjkFriendly absent when the setting is omitted", () => {
    const { cjkFriendly: _omitted, ...settingsWithoutCjk } = { ...fixtureSettings, cjkFriendly: undefined };
    const r = zudoDocPreset({
      settings: settingsWithoutCjk,
      buildDocsSchema: buildFixtureSchema,
      directiveVocabulary: fixtureDirectives,
    });
    expect(r.markdown).not.toHaveProperty("cjkFriendly");
  });
});
