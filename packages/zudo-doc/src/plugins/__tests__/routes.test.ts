// Fast, isolated unit coverage for the routes plugin's THIRD virtual module
// (#2658): `virtual:zudo-doc-design-token-panel-config`. Calls `plugin.setup()`
// directly against a minimal mock `ZfbSetupContext` (no full `zfb build`) —
// this is the fast-lane proof that:
//
//   1. Absent `settings.designTokenPanelConfigModule` → the loader re-exports
//      the PACKAGE DEFAULT builder (`@takazudo/zudo-doc/design-token-panel-config`).
//   2. A configured, EXISTING module path → the loader re-exports the host's
//      resolved absolute path.
//   3. A configured, MISSING module path → `setup()` throws, naming the
//      setting AND the resolved absolute path (never a silent fallback).
//   4. An explicitly empty string → `setup()` throws naming the setting and
//      "empty string".
//   5. A directory-valued path → `setup()` throws naming "directory, not a
//      module file".
//
// This mirrors the `chromeBindingsModule` contract exactly (#2501) — see
// `../routes.ts` for the shared design. The real end-to-end proof (marker in
// built HTML + client bundle registration + a real build failure) lives in
// the slow-tier `__tests__/route-injection-build.slow.test.ts` (Case DTP),
// per the project's fast/slow test-tier split (zudolab/zudo-doc#2530).
//
// The loader contract below is UNCHANGED by #3396 — what changed is WHO
// imports the specifier the loader serves. The second describe block is the
// fast guard for that: the routes-only wrapper must be the sole importer, or
// `@takazudo/zudo-doc/chrome` silently regains its routes-plugin coupling.

import { describe, expect, it, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync, readFileSync, existsSync } from "node:fs";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import routesPlugin, { shouldWarnDtpFullyShadowed } from "../routes.js";

/** Minimal mock of the fields `routes.ts`'s `setup()` actually reads
 *  (`options`, `projectRoot`) plus no-op stubs for the rest of
 *  `ZfbSetupContext` (`command`, `config`, `logger`, `addAlias`,
 *  `addClientEntry`) — this plugin's `setup()` never touches those.
 *  `warnings` collects every `ctx.logger.warn(...)` call verbatim, for the
 *  DTP shadow-diagnostic coverage below (#3428). */
function makeCtx(
  projectRoot: string,
  settings: Record<string, unknown>,
  pluginOptions: Record<string, unknown> = {},
) {
  const virtualModules = new Map<string, () => string | Promise<string>>();
  const virtualOptions = new Map<
    string,
    { watchFiles?: string[]; watchDirectories?: { path: string; include?: string[]; exclude?: string[] }[] } | undefined
  >();
  const injectedRoutes: Array<{ pattern: string; entrypoint: string; opts?: { prerender?: boolean } }> = [];
  const warnings: string[] = [];
  const ctx = {
    command: "build" as const,
    projectRoot,
    config: {} as never,
    options: { settings, translations: {}, tagVocabulary: [], colorSchemes: null, ...pluginOptions },
    logger: {
      info() {},
      warn(msg: string) {
        warnings.push(msg);
      },
      error() {},
    },
    addAlias() {},
    addVirtualModule(
      specifier: string,
      loader: () => string | Promise<string>,
      options?: {
        watchFiles?: string[];
        watchDirectories?: { path: string; include?: string[]; exclude?: string[] }[];
      },
    ) {
      virtualModules.set(specifier, loader);
      virtualOptions.set(specifier, options);
    },
    injectRoute(pattern: string, entrypoint: string, opts?: { prerender?: boolean }) {
      injectedRoutes.push({ pattern, entrypoint, opts });
    },
    addClientEntry() {},
  };
  return { ctx, virtualModules, virtualOptions, injectedRoutes, warnings };
}

const tempDirs: string[] = [];
function makeProjectRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), "zudo-doc-routes-plugin-"));
  tempDirs.push(dir);
  return dir;
}
afterEach(() => {
  delete process.env.SKIP_DOC_HISTORY;
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("MCP route injection", () => {
  it("injects a base-prefixed runtime route even with ordinary package routes disabled", async () => {
    const { ctx, injectedRoutes } = makeCtx(makeProjectRoot(), { base: "/manual/", mcp: true }, { packageOwnedRoutes: false });
    await routesPlugin.setup!(ctx as never);
    expect(injectedRoutes).toContainEqual(expect.objectContaining({ pattern: "/manual/mcp", opts: { prerender: false } }));
  });
  it("omits the route when MCP is disabled", async () => {
    const { ctx, injectedRoutes } = makeCtx(makeProjectRoot(), { base: "/manual/", mcp: false }, { packageOwnedRoutes: false });
    await routesPlugin.setup!(ctx as never);
    expect(injectedRoutes.some(route => route.pattern.endsWith("/mcp"))).toBe(false);
  });
  it("injects the Server Card beside the endpoint and the AI Catalog only at a root base", async () => {
    const root = makeCtx(makeProjectRoot(), { base: "/", mcp: true }, { packageOwnedRoutes: false });
    await routesPlugin.setup!(root.ctx as never);
    for (const [pattern, entrypoint] of [["/mcp", /[\\/]dist[\\/]routes[\\/]mcp\.js$/], ["/mcp/server-card", /[\\/]dist[\\/]routes[\\/]mcp-server-card\.js$/], ["/.well-known/ai-catalog.json", /[\\/]dist[\\/]routes[\\/]ai-catalog\.js$/]] as const) {
      expect(root.injectedRoutes).toContainEqual({ pattern, entrypoint: expect.stringMatching(entrypoint), opts: { prerender: false } });
    }
    const subpath = makeCtx(makeProjectRoot(), { base: "/manual/", mcp: true }, { packageOwnedRoutes: false });
    await routesPlugin.setup!(subpath.ctx as never);
    expect(subpath.injectedRoutes).toContainEqual(expect.objectContaining({ pattern: "/manual/mcp/server-card", opts: { prerender: false } }));
    expect(subpath.injectedRoutes.some(route => route.pattern.includes("ai-catalog"))).toBe(false);
  });
  it("injects no discovery routes when MCP is disabled", async () => {
    for (const base of ["/", "/manual/"]) {
      const { ctx, injectedRoutes } = makeCtx(makeProjectRoot(), { base, mcp: false }, { packageOwnedRoutes: false });
      await routesPlugin.setup!(ctx as never);
      expect(injectedRoutes.some(route => /\/mcp(\/|$)|ai-catalog/.test(route.pattern)), base).toBe(false);
    }
  });
});

describe("routes plugin — virtual:zudo-doc-chrome-bindings docHistoryMeta default (#4708)", () => {
  async function chromeBindingsSource(projectRoot: string, settings: Record<string, unknown>): Promise<string> {
    const { ctx, virtualModules } = makeCtx(projectRoot, settings, { packageOwnedRoutes: false });
    await routesPlugin.setup!(ctx as never);
    const loader = virtualModules.get("virtual:zudo-doc-chrome-bindings");
    if (!loader) throw new Error("chrome-bindings virtual module not registered");
    return loader();
  }
  function writeHostBindings(projectRoot: string): string {
    mkdirSync(join(projectRoot, "src"), { recursive: true });
    writeFileSync(join(projectRoot, "src", "chrome-bindings.tsx"), "export const chromeBindings = {};\n");
    return "./src/chrome-bindings.tsx";
  }

  it("keeps the empty-object output byte-identical when docHistory is off", async () => {
    const projectRoot = makeProjectRoot();
    expect(await chromeBindingsSource(projectRoot, { docHistory: false })).toBe("export const chromeBindings = {};\n");
    expect(readdirSync(projectRoot)).not.toContain(".zfb");
  });

  it("keeps the plain host re-export when docHistory is off", async () => {
    const projectRoot = makeProjectRoot();
    const chromeBindingsModule = writeHostBindings(projectRoot);
    const hostPath = join(projectRoot, "src", "chrome-bindings.tsx").split("\\").join("/");
    expect(await chromeBindingsSource(projectRoot, { docHistory: false, chromeBindingsModule })).toBe(
      `export { chromeBindings } from ${JSON.stringify(hostPath)};\n`,
    );
  });

  it("statically imports the manifest as a default docHistoryMeta with no host module", async () => {
    const projectRoot = makeProjectRoot();
    const metaPath = join(projectRoot, ".zfb", "doc-history-meta.json").split("\\").join("/");
    const source = await chromeBindingsSource(projectRoot, { docHistory: true });
    expect(source).toBe(
      `import docHistoryMeta from ${JSON.stringify(metaPath)};\nexport const chromeBindings = { docHistoryMeta };\n`,
    );
    // No fs read of the manifest happens in the loader — only a static import.
    expect(source).not.toContain("{}");
  });

  it("spreads host bindings after the default so a host docHistoryMeta wins", async () => {
    const projectRoot = makeProjectRoot();
    const chromeBindingsModule = writeHostBindings(projectRoot);
    const source = await chromeBindingsSource(projectRoot, { docHistory: true, chromeBindingsModule });
    expect(source).toContain("import docHistoryMeta from ");
    expect(source).toContain("export const chromeBindings = { docHistoryMeta, ...hostChromeBindings };");
  });

  it("seeds an empty manifest when none exists so the import always resolves", async () => {
    const projectRoot = makeProjectRoot();
    await chromeBindingsSource(projectRoot, { docHistory: true });
    expect(readFileSync(join(projectRoot, ".zfb", "doc-history-meta.json"), "utf8")).toBe("{}\n");
  });

  it("never overwrites an existing manifest", async () => {
    const projectRoot = makeProjectRoot();
    mkdirSync(join(projectRoot, ".zfb"), { recursive: true });
    const existing = '{"intro":{"ext":".md"}}';
    writeFileSync(join(projectRoot, ".zfb", "doc-history-meta.json"), existing);
    await chromeBindingsSource(projectRoot, { docHistory: true });
    expect(readFileSync(join(projectRoot, ".zfb", "doc-history-meta.json"), "utf8")).toBe(existing);
  });
});

/** Resolve the design-token-panel-config virtual module's emitted source for
 *  a given settings object. Throws if `setup()` throws. */
async function emittedSource(projectRoot: string, settings: Record<string, unknown>): Promise<string> {
  const { ctx, virtualModules } = makeCtx(projectRoot, settings);
  await routesPlugin.setup!(ctx as never);
  const loader = virtualModules.get("virtual:zudo-doc-design-token-panel-config");
  if (!loader) {
    throw new Error("virtual:zudo-doc-design-token-panel-config was not registered");
  }
  return loader();
}

describe("routes plugin — virtual:zudo-doc-design-token-panel-config (#2658)", () => {
  it("is registered unconditionally, even when the setting is absent", async () => {
    const projectRoot = makeProjectRoot();
    const source = await emittedSource(projectRoot, { packageOwnedRoutes: true });
    expect(source).toContain("buildDesignTokenPanelConfig");
  });

  it("absent setting → re-exports the package default builder", async () => {
    const projectRoot = makeProjectRoot();
    const source = await emittedSource(projectRoot, { packageOwnedRoutes: true });
    expect(source).toBe(
      'export { buildDesignTokenPanelConfig } from "@takazudo/zudo-doc/design-token-panel-config";\n',
    );
  });

  it("configured + existing file → re-exports the host's resolved absolute path", async () => {
    const projectRoot = makeProjectRoot();
    mkdirSync(join(projectRoot, "src"), { recursive: true });
    const hostFile = join(projectRoot, "src", "design-token-panel-config.ts");
    writeFileSync(hostFile, "export function buildDesignTokenPanelConfig() { return {}; }\n");

    const source = await emittedSource(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanelConfigModule: "./src/design-token-panel-config.ts",
    });
    const resolved = hostFile.split("\\").join("/");
    expect(source).toBe(`export { buildDesignTokenPanelConfig } from ${JSON.stringify(resolved)};\n`);
  });

  it("configured + missing file → setup() throws naming the setting and the resolved absolute path", async () => {
    const projectRoot = makeProjectRoot();
    const resolved = join(projectRoot, "src", "does-not-exist.ts").split("\\").join("/");

    let thrown: Error | undefined;
    try {
      await emittedSource(projectRoot, {
        packageOwnedRoutes: true,
        designTokenPanelConfigModule: "./src/does-not-exist.ts",
      });
    } catch (err) {
      thrown = err as Error;
    }
    expect(thrown).toBeDefined();
    expect(thrown!.message).toContain("designTokenPanelConfigModule");
    expect(thrown!.message).toContain(resolved);
  });

  it("empty string → setup() throws naming the setting and 'empty string'", async () => {
    const projectRoot = makeProjectRoot();
    let thrown: Error | undefined;
    try {
      await emittedSource(projectRoot, {
        packageOwnedRoutes: true,
        designTokenPanelConfigModule: "",
      });
    } catch (err) {
      thrown = err as Error;
    }
    expect(thrown).toBeDefined();
    expect(thrown!.message).toContain("designTokenPanelConfigModule");
    expect(thrown!.message).toContain("empty string");
  });

  it("directory path → setup() throws naming 'directory, not a module file'", async () => {
    const projectRoot = makeProjectRoot();
    let thrown: Error | undefined;
    try {
      await emittedSource(projectRoot, {
        packageOwnedRoutes: true,
        designTokenPanelConfigModule: ".",
      });
    } catch (err) {
      thrown = err as Error;
    }
    expect(thrown).toBeDefined();
    expect(thrown!.message).toContain("designTokenPanelConfigModule");
    expect(thrown!.message).toContain("directory, not a module file");
  });
});

// ---------------------------------------------------------------------------
// #3396 seam guard — the routes-only wrapper is the SOLE importer of the
// design-token-panel-config virtual specifier.
//
// This automates the acceptance-criteria grep. The regression it catches is
// invisible to every other fast test: re-adding the import to
// `design-token-panel-bootstrap.tsx` (or anywhere else in the chrome graph)
// still typechecks and still builds under zfb, and only breaks the ONE thing
// the epic is about — bundling `@takazudo/zudo-doc/chrome` outside a zfb build,
// where nothing registers the specifier.
// ---------------------------------------------------------------------------

const SRC_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DTP_CONFIG_SPECIFIER = "virtual:zudo-doc-design-token-panel-config";

/** Every compiled `.ts`/`.tsx` source under `src/`, excluding tests and the
 *  ambient `.d.ts` declarations (which must keep naming the specifier). */
function collectSourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      collectSourceFiles(full, out);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name)) continue;
    if (/\.d\.ts$/.test(entry.name)) continue;
    if (/\.test\.tsx?$/.test(entry.name)) continue;
    out.push(full);
  }
  return out;
}

// ---------------------------------------------------------------------------
// DTP shadow diagnostic (zudolab/zudo-doc#3420, spec #3428; scoped by
// #3434/#3435) — warns at plugin setup when `designTokenPanel` is on,
// `designTokenPanelConfigModule` is set, and every READER-FACING derived
// route's URL is shadowed by a kept user `pages/` file, unless the resolved
// `chromeBindingsModule` already names the documented workaround.
// ---------------------------------------------------------------------------

/** The static/always-on route patterns `deriveRoutes()` emits when locales,
 *  versions, `docTags`, `aiAssistant`, and `sitemap` are all absent — see
 *  `routes.ts` section "Static / always-on". `/sitemap.xml` is NOT one of
 *  these: it is gated on `settings.sitemap` (#3931/#3933) and so is absent
 *  under these default fixtures — see the dedicated gate coverage below.
 *  Used below to build full vs. partial shadowing fixtures without reaching
 *  into the plugin's private catalog. */
const ALWAYS_ON_ROUTE_PATTERNS = ["/404", "/robots.txt", "/docs/[[...slug]]"];

/** The subset of `ALWAYS_ON_ROUTE_PATTERNS` tagged
 *  `includedInDtpShadowDiagnostic: true` — i.e. the diagnostic's whole
 *  denominator for a project with no locales, versions or tags. */
const ALWAYS_ON_READER_FACING_PATTERNS = ["/docs/[[...slug]]"];

/** Write a `pages/` stub file that shadows `pattern` (the plain FILE form —
 *  one of the two shapes `derivePagesCandidates` recognises). */
function shadowRouteWithStub(projectRoot: string, pattern: string) {
  const relPath = `${pattern.replace(/^\//, "")}.tsx`;
  const absPath = join(projectRoot, "pages", relPath);
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, "export default function Page() { return null; }\n");
}

/** Write a valid, existing `designTokenPanelConfigModule` file and return its
 *  project-root-relative path for the settings object. */
function writeConfigModule(projectRoot: string): string {
  mkdirSync(join(projectRoot, "src"), { recursive: true });
  writeFileSync(
    join(projectRoot, "src", "dtp-config.ts"),
    "export function buildDesignTokenPanelConfig() { return {}; }\n",
  );
  return "./src/dtp-config.ts";
}

describe("routes plugin — DTP shadow diagnostic (#3420, #3428)", () => {
  it("warns exactly once when every derived route is shadowed and no chromeBindings workaround is present", () => {
    const projectRoot = makeProjectRoot();
    for (const pattern of ALWAYS_ON_ROUTE_PATTERNS) shadowRouteWithStub(projectRoot, pattern);
    const designTokenPanelConfigModule = writeConfigModule(projectRoot);

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanel: true,
      designTokenPanelConfigModule,
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("designTokenPanelConfigModule");
    expect(warnings[0]).toContain("zudolab/zudo-doc#3420");
    expect(warnings[0]).toContain("DesignTokenPanelBootstrap");
  });

  // The #3420 motivating shape, and the regression #3434 exists to fix: the
  // locked minimal scaffold keeps exactly two `pages/` stubs — `index.tsx`
  // (which shadows nothing in the catalog, since `/` is never injected) and
  // `docs/[[...slug]].tsx`. `/404` and `/robots.txt` therefore survive, which
  // held the old all-routes `every()` at `false` forever — even though every
  // doc page a reader visits is stub-rendered with no panel. (`/sitemap.xml`
  // is not part of this fixture's catalog at all under default settings —
  // it is gated on `settings.sitemap`, #3931/#3933 — but it was never counted
  // by the diagnostic either way, since it is tagged
  // `includedInDtpShadowDiagnostic: false`.)
  it("warns for the locked minimal scaffold, where /404 and /robots.txt survive unshadowed (#3434)", () => {
    const projectRoot = makeProjectRoot();
    // `pages/index.tsx` verbatim — NOT via `shadowRouteWithStub`, because it
    // shadows no injected route at all (that is the point of this fixture).
    mkdirSync(join(projectRoot, "pages"), { recursive: true });
    writeFileSync(
      join(projectRoot, "pages", "index.tsx"),
      "export default function Page() { return null; }\n",
    );
    shadowRouteWithStub(projectRoot, "/docs/[[...slug]]");
    const designTokenPanelConfigModule = writeConfigModule(projectRoot);

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanel: true,
      designTokenPanelConfigModule,
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("zudolab/zudo-doc#3420");
  });

  it("stays silent when shadowing is only partial", () => {
    const projectRoot = makeProjectRoot();
    // `docTags` widens the reader-facing set to three patterns; shadow all but
    // one of them (plus every always-on route, to prove the surviving
    // reader-facing route is what keeps this silent).
    for (const pattern of ALWAYS_ON_ROUTE_PATTERNS) shadowRouteWithStub(projectRoot, pattern);
    shadowRouteWithStub(projectRoot, "/docs/tags");
    const designTokenPanelConfigModule = writeConfigModule(projectRoot);

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      docTags: true,
      designTokenPanel: true,
      designTokenPanelConfigModule,
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(0);
  });

  it("stays silent when no route is shadowed", () => {
    const projectRoot = makeProjectRoot();
    const designTokenPanelConfigModule = writeConfigModule(projectRoot);

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanel: true,
      designTokenPanelConfigModule,
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(0);
  });

  it("stays silent when only the non-reader-facing routes are shadowed", () => {
    const projectRoot = makeProjectRoot();
    for (const pattern of ALWAYS_ON_ROUTE_PATTERNS) {
      if (ALWAYS_ON_READER_FACING_PATTERNS.includes(pattern)) continue;
      shadowRouteWithStub(projectRoot, pattern);
    }
    const designTokenPanelConfigModule = writeConfigModule(projectRoot);

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanel: true,
      designTokenPanelConfigModule,
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(0);
  });

  it("stays silent when designTokenPanelConfigModule is unset, even with full shadowing", () => {
    const projectRoot = makeProjectRoot();
    for (const pattern of ALWAYS_ON_ROUTE_PATTERNS) shadowRouteWithStub(projectRoot, pattern);

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanel: true,
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(0);
  });

  // #3435 — `designTokenPanelConfigModule` resolves unconditionally and
  // `designTokenPanel` defaults to false, so a host with the feature off and a
  // leftover config-module value must not be told to wire up a panel that
  // never renders either way (settings.ts documents the setting as irrelevant
  // in that state).
  it("stays silent when designTokenPanel is off, even with a config module and full shadowing (#3435)", () => {
    const projectRoot = makeProjectRoot();
    for (const pattern of ALWAYS_ON_ROUTE_PATTERNS) shadowRouteWithStub(projectRoot, pattern);
    const designTokenPanelConfigModule = writeConfigModule(projectRoot);

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanelConfigModule,
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(0);
  });

  it("stays silent when the resolved chromeBindingsModule file names DesignTokenPanelBootstrap", () => {
    const projectRoot = makeProjectRoot();
    for (const pattern of ALWAYS_ON_ROUTE_PATTERNS) shadowRouteWithStub(projectRoot, pattern);
    const designTokenPanelConfigModule = writeConfigModule(projectRoot);
    writeFileSync(
      join(projectRoot, "src", "chrome-bindings.tsx"),
      'import { DesignTokenPanelBootstrap } from "@takazudo/zudo-doc/design-token-panel-bootstrap";\n' +
        "export const chromeBindings = { DesignTokenPanelBootstrap };\n",
    );

    const { ctx, warnings } = makeCtx(projectRoot, {
      packageOwnedRoutes: true,
      designTokenPanel: true,
      designTokenPanelConfigModule,
      chromeBindingsModule: "./src/chrome-bindings.tsx",
    });
    routesPlugin.setup!(ctx as never);

    expect(warnings).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// DTP shadow diagnostic — re-export false-positive guard (#3451).
//
// Narrowing the denominator to reader-facing routes (#3434) made a false
// positive reachable: a `pages/docs/[[...slug]].tsx` that merely default
// re-exports the package route it shadows —
//
//   export { default, paths, frontmatter } from "@takazudo/zudo-doc/routes/docs-slug";
//
// — still reaches the configured bootstrap through `routes/_chrome.tsx`, so
// it should not warn. Every fixture below shadows ONLY `/docs/[[...slug]]`,
// which is the sole reader-facing route under default settings (no locales,
// versions, docTags, or aiAssistant) — so that one file alone determines
// warn vs. silent.
// ---------------------------------------------------------------------------

/** The `/docs/[[...slug]]` route's own package entrypoint — mirrors the
 *  "Static / always-on" entry in `deriveRoutes()`. */
const DOCS_SLUG_ENTRYPOINT = "@takazudo/zudo-doc/routes/docs-slug";

/** Write `pages/docs/[[...slug]].tsx` with arbitrary `content` — the sole
 *  reader-facing route under default settings, so it alone drives warn vs.
 *  silent for the fixtures below. */
function writeDocsSlugPage(projectRoot: string, content: string) {
  const absPath = join(projectRoot, "pages", "docs", "[[...slug]].tsx");
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content);
}

/** Run `setup()` against a `pages/docs/[[...slug]].tsx` fixture with the
 *  given `content` and return the collected warnings. */
function warningsForDocsSlugFixture(content: string): string[] {
  const projectRoot = makeProjectRoot();
  writeDocsSlugPage(projectRoot, content);
  const designTokenPanelConfigModule = writeConfigModule(projectRoot);

  const { ctx, warnings } = makeCtx(projectRoot, {
    packageOwnedRoutes: true,
    designTokenPanel: true,
    designTokenPanelConfigModule,
  });
  routesPlugin.setup!(ctx as never);
  return warnings;
}

describe("routes plugin — DTP shadow diagnostic re-export guard (#3451)", () => {
  it("case 1: exact default re-export from the shadowed route's own entrypoint → silent", () => {
    const warnings = warningsForDocsSlugFixture(
      `export { default, paths, frontmatter } from "${DOCS_SLUG_ENTRYPOINT}";\n`,
    );
    expect(warnings).toHaveLength(0);
  });

  it("case 2: specifier appears only in a comment → warns", () => {
    const warnings = warningsForDocsSlugFixture(
      `// export { default, paths, frontmatter } from "${DOCS_SLUG_ENTRYPOINT}";\n` +
        "export default function Page() { return null; }\n",
    );
    expect(warnings).toHaveLength(1);
  });

  it("case 3: unused import of the specifier → warns", () => {
    const warnings = warningsForDocsSlugFixture(
      `import "${DOCS_SLUG_ENTRYPOINT}";\n` +
        "export default function Page() { return null; }\n",
    );
    expect(warnings).toHaveLength(1);
  });

  it("case 4: imports a different package route than the one shadowed → warns", () => {
    const warnings = warningsForDocsSlugFixture(
      'export { default, paths } from "@takazudo/zudo-doc/routes/locale-index";\n',
    );
    expect(warnings).toHaveLength(1);
  });

  it("case 5: imports the package route but exports its own default → warns", () => {
    const warnings = warningsForDocsSlugFixture(
      `import DocsSlug, { paths, frontmatter } from "${DOCS_SLUG_ENTRYPOINT}";\n` +
        "export default function CustomPage(props) { return DocsSlug(props); }\n" +
        "export { paths, frontmatter };\n",
    );
    expect(warnings).toHaveLength(1);
  });

  it("case 6: genuine stub with no package-route reference at all → warns", () => {
    const warnings = warningsForDocsSlugFixture("export default function Page() { return null; }\n");
    expect(warnings).toHaveLength(1);
  });

  it("the warning text states the re-export heuristic's limits", () => {
    const warnings = warningsForDocsSlugFixture("export default function Page() { return null; }\n");
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("re-exports a shadowed route's own entrypoint");
    expect(warnings[0]).toContain("best-effort text scan");
  });
});

// ---------------------------------------------------------------------------
// The extracted warn/silent predicate (#3434). `deriveRoutes` always emits a
// counted `/docs/[[...slug]]`, so the empty-denominator case is unreachable
// through `setup()` — calling the helper directly is the only way to prove the
// vacuity guard is live rather than dead code.
// ---------------------------------------------------------------------------

describe("shouldWarnDtpFullyShadowed — vacuity guard (#3434)", () => {
  const alwaysShadowed = () => true;

  it("returns false for an empty route list (never vacuously true)", () => {
    expect(shouldWarnDtpFullyShadowed([], alwaysShadowed)).toBe(false);
  });

  it("returns false when no route is tagged reader-facing, however shadowed", () => {
    expect(
      shouldWarnDtpFullyShadowed(
        [
          { pattern: "/sitemap.xml", includedInDtpShadowDiagnostic: false },
          { pattern: "/robots.txt", includedInDtpShadowDiagnostic: false },
        ],
        alwaysShadowed,
      ),
    ).toBe(false);
  });

  it("ignores unshadowed non-reader-facing routes when deciding", () => {
    const shadowed = new Set(["/docs/[[...slug]]"]);
    expect(
      shouldWarnDtpFullyShadowed(
        [
          { pattern: "/404", includedInDtpShadowDiagnostic: false },
          { pattern: "/sitemap.xml", includedInDtpShadowDiagnostic: false },
          { pattern: "/docs/[[...slug]]", includedInDtpShadowDiagnostic: true },
        ],
        (pattern) => shadowed.has(pattern),
      ),
    ).toBe(true);
  });

  it("returns false while any reader-facing route survives", () => {
    const shadowed = new Set(["/docs/[[...slug]]"]);
    expect(
      shouldWarnDtpFullyShadowed(
        [
          { pattern: "/docs/[[...slug]]", includedInDtpShadowDiagnostic: true },
          { pattern: "/docs/tags", includedInDtpShadowDiagnostic: true },
        ],
        (pattern) => shadowed.has(pattern),
      ),
    ).toBe(false);
  });
});

describe("routes plugin — design-token-panel-config specifier is routes-only (#3396)", () => {
  const importers = collectSourceFiles(SRC_ROOT)
    .filter((file) =>
      new RegExp(String.raw`\bfrom\s+(["'])${DTP_CONFIG_SPECIFIER}\1`).test(
        readFileSync(file, "utf8"),
      ),
    )
    .map((file) => relative(SRC_ROOT, file).split("\\").join("/"));

  it("exactly one source module imports the specifier", () => {
    expect(importers).toEqual(["routes/_design-token-panel-bootstrap.tsx"]);
  });

  it("the generic bootstrap facade exports its controller and client entry", () => {
    const source = readFileSync(join(SRC_ROOT, "design-token-panel-bootstrap.tsx"), "utf8");
    expect(source).toContain('export * from "./design-token-panel-bootstrap-controller.js"');
    expect(source).toContain(
      'export { DesignTokenPanelBootstrap } from "./design-token-panel-bootstrap-island.js"',
    );
    expect(source).not.toContain(`from "${DTP_CONFIG_SPECIFIER}"`);
  });
});

describe("routes plugin — asset viewer virtual modules", () => {
  it("keeps the route-only bodies module out of the generic chrome graph", () => {
    const importers = collectSourceFiles(SRC_ROOT)
      .filter((file) =>
        readFileSync(file, "utf8").includes('from "virtual:zudo-doc-asset-bodies"'),
      )
      .map((file) => relative(SRC_ROOT, file).split("\\").join("/"));
    expect(importers).toEqual(["routes/files-path.tsx", "routes/locale-files-path.tsx"]);
  });

  it("retains only the asset route when package-owned docs are disabled", async () => {
    const projectRoot = makeProjectRoot();
    mkdirSync(join(projectRoot, "public", "assets"), { recursive: true });
    const { ctx, injectedRoutes } = makeCtx(
      projectRoot,
      { base: "/", trailingSlash: true, locales: { ja: { label: "日本語", dir: "src/content/docs-ja" } } },
      {
        packageOwnedRoutes: false,
        assetViewer: true,
        assetViewerDir: "assets",
        assetViewerRoutePrefix: "files",
        assetViewerExclude: [],
      },
    );
    await routesPlugin.setup!(ctx as never);

    expect(injectedRoutes.map(({ pattern }) => pattern)).toEqual([
      "/files/[[...path]]",
      "/[locale]/files/[[...path]]",
    ]);
  });

  it("emits an empty manifest without waiting for an unreferenced bodies module", async () => {
    const projectRoot = makeProjectRoot();
    mkdirSync(join(projectRoot, "public", "assets"), { recursive: true });
    const { ctx, virtualModules } = makeCtx(
      projectRoot,
      { base: "/", trailingSlash: true },
      {
        packageOwnedRoutes: true,
        assetViewer: true,
        assetViewerDir: "assets",
        assetViewerRoutePrefix: "files",
        assetViewerExclude: [],
      },
    );
    await routesPlugin.setup!(ctx as never);
    const source = await virtualModules.get("virtual:zudo-doc-route-context")!();
    expect(source).toContain('"entries":[]');
  });

  it("shares one fresh snapshot and identical absolute file watches across both loaders", async () => {
    const projectRoot = makeProjectRoot();
    const assetRoot = join(projectRoot, "public", "assets");
    const docsRoot = join(projectRoot, "src", "content", "docs");
    mkdirSync(assetRoot, { recursive: true });
    mkdirSync(docsRoot, { recursive: true });
    const assetFile = join(assetRoot, "a.js");
    writeFileSync(assetFile, "const a = 1;\n");
    process.env.SKIP_DOC_HISTORY = "1";
    const { ctx, virtualModules, virtualOptions } = makeCtx(
      projectRoot,
      { base: "/", trailingSlash: true },
      {
        packageOwnedRoutes: true,
        assetViewer: true,
        assetViewerDir: "assets",
        assetViewerRoutePrefix: "files",
        assetViewerExclude: ["skip/**"],
        docsDir: "src/content/docs",
      },
    );
    await routesPlugin.setup!(ctx as never);
    const bodies = virtualModules.get("virtual:zudo-doc-asset-bodies")!;
    const context = virtualModules.get("virtual:zudo-doc-route-context")!;

    expect([...virtualModules.keys()].indexOf("virtual:zudo-doc-asset-bodies")).toBeLessThan(
      [...virtualModules.keys()].indexOf("virtual:zudo-doc-route-context"),
    );

    const expectedWatch = [
      { path: assetRoot, exclude: ["skip/**"] },
      { path: docsRoot, include: ["*.md", "*.mdx", "**/*.md", "**/*.mdx"] },
    ];
    expect(virtualOptions.get("virtual:zudo-doc-asset-bodies")?.watchDirectories).toEqual(
      expectedWatch,
    );
    expect(virtualOptions.get("virtual:zudo-doc-route-context")?.watchDirectories).toEqual(
      expectedWatch,
    );
    expect(virtualOptions.get("virtual:zudo-doc-asset-bodies")?.watchFiles).toBeUndefined();

    // zfb may request the generic context before the route-only bodies module.
    // That order must still seed the highlighter and settle without deadlock.
    const firstContext = await context();
    const firstBodies = await bodies();
    expect(firstContext).toContain('"bytes":13');
    expect(firstBodies).toContain('"bytes":13');

    writeFileSync(assetFile, "const answer = 42;\n");
    const [refreshedContext, refreshedBodies] = await Promise.all([
      context(),
      bodies(),
    ]);
    expect(refreshedBodies).toContain('"bytes":19');
    expect(refreshedContext).toContain('"bytes":19');

    const added = join(assetRoot, "nested", "b.js");
    mkdirSync(join(assetRoot, "nested"), { recursive: true });
    writeFileSync(added, "export const b = 2;\n");
    const withAdded = await bodies();
    expect(withAdded).toContain("nested/b.js");
  });

  it("does not register or create an asset root that is missing at setup", async () => {
    const projectRoot = makeProjectRoot();
    const { ctx, virtualOptions } = makeCtx(
      projectRoot,
      { base: "/", trailingSlash: true },
      {
        packageOwnedRoutes: true,
        assetViewer: true,
        assetViewerDir: "assets",
        assetViewerRoutePrefix: "files",
        assetViewerExclude: ["skip/**"],
      },
    );
    await routesPlugin.setup!(ctx as never);
    expect(existsSync(join(projectRoot, "public", "assets"))).toBe(false);
    expect(virtualOptions.get("virtual:zudo-doc-asset-bodies")?.watchDirectories).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// /sitemap.xml injection gate on settings.sitemap (#3931/#3933). With
// `sitemap` at its documented `@default false`, the build used to still emit
// `dist/sitemap.xml` as a well-formed but empty `<urlset>` — a positive
// assertion to crawlers that the site has no indexable URLs, and one that
// contradicted `/robots.txt`, which already drops its `Sitemap:` line in the
// same state. `deriveRoutes()` now gates the `/sitemap.xml` push on
// `settings.sitemap === true`, so it is simply absent (no injected route,
// same shape `/robots.txt` already used) whenever the feature is off.
// ---------------------------------------------------------------------------

describe("routes plugin — /sitemap.xml injection gate (#3931/#3933)", () => {
  it("injects /sitemap.xml when settings.sitemap is true", async () => {
    const projectRoot = makeProjectRoot();
    const { ctx, injectedRoutes } = makeCtx(projectRoot, { sitemap: true });
    await routesPlugin.setup!(ctx as never);

    expect(injectedRoutes.map(({ pattern }) => pattern)).toContain("/sitemap.xml");
    expect(injectedRoutes.map(({ pattern }) => pattern)).toContain("/robots.txt");
  });

  it("omits /sitemap.xml when settings.sitemap is false", async () => {
    const projectRoot = makeProjectRoot();
    const { ctx, injectedRoutes } = makeCtx(projectRoot, { sitemap: false });
    await routesPlugin.setup!(ctx as never);

    expect(injectedRoutes.map(({ pattern }) => pattern)).not.toContain("/sitemap.xml");
    expect(injectedRoutes.map(({ pattern }) => pattern)).toContain("/robots.txt");
  });

  it("omits /sitemap.xml when settings.sitemap is absent (matches the @default false)", async () => {
    const projectRoot = makeProjectRoot();
    const { ctx, injectedRoutes } = makeCtx(projectRoot, {});
    await routesPlugin.setup!(ctx as never);

    expect(injectedRoutes.map(({ pattern }) => pattern)).not.toContain("/sitemap.xml");
    expect(injectedRoutes.map(({ pattern }) => pattern)).toContain("/robots.txt");
  });
});

describe("routes plugin — package route families stay within the catalog", () => {
  it("keeps the default route set free of locale, version, tags, and home injection", async () => {
    const projectRoot = makeProjectRoot();
    const { ctx, injectedRoutes } = makeCtx(projectRoot, {
      locales: {},
      versions: false,
      docTags: false,
      aiAssistant: false,
      sitemap: false,
    });
    await routesPlugin.setup!(ctx as never);

    expect(injectedRoutes.map(({ pattern }) => pattern)).toEqual([
      "/404",
      "/robots.txt",
      "/docs/[[...slug]]",
    ]);
  });

  it.each(["ja/404.tsx", "ja/404/index.tsx"])("reserves only the locale owned by pages/%s", async (file) => {
    const root = makeProjectRoot();
    const host = join(root, "pages", file);
    mkdirSync(dirname(host), { recursive: true });
    writeFileSync(host, "export default function Page() { return null; }");
    const { ctx, virtualModules } = makeCtx(root, {
      defaultLocale: "en",
      locales: { ja: { dir: "docs-ja" }, de: { dir: "docs-de" } },
    });
    await routesPlugin.setup!(ctx as never);
    const source = await virtualModules.get("virtual:zudo-doc-route-context")!();
    const payload = JSON.parse(source.slice("export const routeContext = ".length).trim().replace(/;$/, ""));
    expect(payload.hostErrorLocales).toEqual(["ja"]);
    expect(Object.keys(payload.settings.locales)).toEqual(["ja", "de"]);
  });

  it("omits both error routes when package routes are disabled", async () => {
    const { ctx, injectedRoutes } = makeCtx(makeProjectRoot(), {
      locales: { ja: { label: "日本語", dir: "src/content/docs-ja" } },
    }, { packageOwnedRoutes: false });
    await routesPlugin.setup!(ctx as never);
    expect(injectedRoutes.filter(({ pattern }) => pattern.endsWith("/404"))).toEqual([]);
  });

  it("adds only configured locale/version families without fabricating sibling routes", async () => {
    const projectRoot = makeProjectRoot();
    const { ctx, injectedRoutes } = makeCtx(
      projectRoot,
      {
        locales: { ja: { label: "日本語", dir: "src/content/docs-ja" } },
        versions: [{ slug: "v1", docsDir: "src/content/docs-v1", locales: { ja: { dir: "src/content/docs-v1-ja" } } }],
        docTags: true,
        aiAssistant: true,
        sitemap: true,
      },
      {
        packageOwnedRoutes: true,
        assetViewer: true,
        assetViewerRoutePrefix: "files",
      },
    );
    await routesPlugin.setup!(ctx as never);

    const patterns = injectedRoutes.map(({ pattern }) => pattern);
    expect(patterns).toEqual([
      "/404",
      "/sitemap.xml",
      "/robots.txt",
      "/docs/[[...slug]]",
      "/docs/tags",
      "/docs/tags/[tag]",
      "/api/ai-chat",
      "/docs/versions",
      "/v/[version]/docs/[[...slug]]",
      "/v/[version]/[locale]/docs/[[...slug]]",
      "/[locale]",
      "/[locale]/404",
      "/[locale]/docs/[[...slug]]",
      "/[locale]/docs/tags",
      "/[locale]/docs/tags/[tag]",
      "/[locale]/docs/versions",
      "/[locale]/files/[[...path]]",
      "/files/[[...path]]",
    ]);

    for (const absent of [
      "/",
      "/v/[version]/[locale]/404",
      "/v/[version]",
      "/v/[version]/docs/tags",
      "/v/[version]/docs/versions",
      "/v/[version]/files/[[...path]]",
      "/v/[version]/[locale]",
      "/v/[version]/[locale]/docs/tags",
      "/v/[version]/[locale]/docs/versions",
      "/v/[version]/[locale]/files/[[...path]]",
    ]) {
      expect(patterns).not.toContain(absent);
    }
  });
});

describe("home introduction preparation in the virtual loader", () => {
  it("prepares serializable locale content even for host-owned routes", async () => {
    const { ctx, virtualModules } = makeCtx(makeProjectRoot(), {
      base: "/manual/", defaultLocale: "en", mermaid: false, transclude: false,
      home: { introMarkdown: "# Intro\n\n[Docs](docs/start)" },
      locales: { ja: { label: "日本語", dir: "docs-ja", introMarkdown: "紹介" } },
    }, { packageOwnedRoutes: false });
    await routesPlugin.setup!(ctx as never);
    const source = await virtualModules.get("virtual:zudo-doc-route-context")!();
    const payload = JSON.parse(source.slice("export const routeContext = ".length).trim().replace(/;$/, ""));
    expect(payload.homeIntros.en.nodes[0].tag).toBe("h2");
    expect(JSON.stringify(payload.homeIntros.en)).toContain("/manual/docs/start");
    expect(JSON.stringify(payload.homeIntros.ja)).toContain("紹介");
  });

  it("fails the loader loudly for unsafe Markdown rather than serializing it", async () => {
    const { ctx, virtualModules } = makeCtx(makeProjectRoot(), {
      base: "/", defaultLocale: "en", mermaid: false, transclude: false,
      home: { introMarkdown: "<script>alert(1)</script>" }, locales: {},
    });
    await routesPlugin.setup!(ctx as never);
    await expect(virtualModules.get("virtual:zudo-doc-route-context")!()).rejects.toThrow("unsupported html");
  });
});

// #4838: zfb >= 7.2.0 accepts compiled ESM route modules, so every catalog
// entry is injected as the package's own `dist/routes/*.js` — no route source
// is reverse-mapped or staged into the consumer's `.zudo-doc/routes-src`.
describe("compiled route entrypoints (#4838)", () => {
  const FULL_SETTINGS = {
    base: "/",
    mcp: true,
    sitemap: true,
    docTags: true,
    aiAssistant: true,
    locales: { ja: { dir: "src/content/docs-ja" } },
    versions: [{ slug: "1.0", docsDir: "src/content/docs-v1" }],
  };
  const SSR_PATTERNS = ["/mcp", "/mcp/server-card", "/.well-known/ai-catalog.json", "/api/ai-chat"];

  it("injects all 21 catalog entries as existing compiled dist/routes/*.js modules and stages nothing", async () => {
    const projectRoot = makeProjectRoot();
    mkdirSync(join(projectRoot, "public", "assets"), { recursive: true });
    const { ctx, injectedRoutes } = makeCtx(projectRoot, FULL_SETTINGS, { assetViewer: true });
    await routesPlugin.setup!(ctx as never);

    expect(injectedRoutes).toHaveLength(21);
    expect(new Set(injectedRoutes.map((route) => route.pattern)).size).toBe(21);
    const distRoutes = resolve(dirname(fileURLToPath(import.meta.url)), "../../../dist/routes");
    for (const route of injectedRoutes) {
      expect(route.entrypoint, route.pattern).toMatch(/[\\/]dist[\\/]routes[\\/][^\\/]+\.js$/);
      expect(dirname(route.entrypoint), route.pattern).toBe(distRoutes);
      expect(readdirSync(distRoutes)).toContain(route.entrypoint.slice(distRoutes.length + 1));
      expect(route.opts, route.pattern).toEqual(SSR_PATTERNS.includes(route.pattern) ? { prerender: false } : undefined);
    }
    expect(readdirSync(projectRoot)).not.toContain(".zudo-doc");
  });
});

describe("category icon preparation", () => {
  async function load(categoryIcons: unknown) {
    const { ctx, virtualModules } = makeCtx(makeProjectRoot(), { categoryIcons }, { packageOwnedRoutes: false });
    await routesPlugin.setup!(ctx as never);
    const source = await virtualModules.get("virtual:zudo-doc-route-context")!();
    return JSON.parse(source.slice("export const routeContext = ".length).trim().replace(/;$/, ""));
  }

  it("omits the entire bank for disabled and empty configurations", async () => {
    for (const config of [undefined, false, { style: "solid", bySlug: {} }]) {
      const payload = await load(config);
      expect(payload).not.toHaveProperty("categoryIcons");
      expect(payload.settings).not.toHaveProperty("categoryIcons");
    }
  });

  it.each(["fine-line", "rounded", "chisel", "solid", "duotone", "folded", "pixel", "reverse", "copper", "prism"])(
    "resolves only unique selected %s vectors", async style => {
      const bySlug = { guides: "book-open", start: "rocket", again: "rocket" };
      const payload = await load({ style, bySlug });
      expect(payload.settings).not.toHaveProperty("categoryIcons");
      expect(payload.categoryIcons).toMatchObject({ style, bySlug, leaves: [
        { family: style, id: "book-open", viewBox: [0, 0, 24, 24] },
        { family: style, id: "rocket", viewBox: [0, 0, 24, 24] },
      ] });
    },
  );
});

it("emits one shared asset per referenced category and ignores stale IDs and prose", async () => {
  const outDir = makeProjectRoot();
  const settings = { categoryIcons: { style: "rounded", bySlug: {
    start: "rocket", alias: "rocket", guides: "book-open", stale: "components",
  } } };
  writeFileSync(join(outDir, "index.html"), [
    "<nav data-zd-category-assets=rounded/rocket.svg></nav>",
    "<nav data-zd-category-assets='rounded/book-open.svg rounded/rocket.svg'></nav>",
    "<code>&lt;nav data-zd-category-assets=rounded/components.svg&gt;</code>",
    "<!-- <nav data-zd-category-assets=rounded/components.svg> -->",
    "<nav data-zd-category-assets='pixel/rocket.svg ../../unsafe'></nav>",
  ].join(""));
  const ctx = { outDir, options: { settings } };
  await routesPlugin.postBuild!({ ...ctx, options: { settings: { categoryIcons: false } } } as never);
  const dir = join(outDir, "_zd/category-icons");
  expect(existsSync(dir)).toBe(false);
  await routesPlugin.postBuild!(ctx as never);
  expect(readdirSync(dir)).toEqual(["rounded"]);
  expect(readdirSync(join(dir, "rounded")).sort()).toEqual(["book-open.svg", "rocket.svg"]);
  const rocket = readFileSync(join(dir, "rounded/rocket.svg"), "utf8");
  expect(rocket).toContain('id="glyph"');
  expect(rocket).toContain("currentColor");
  expect(rocket).toContain('transform="rotate(45 12 12)"');
});
