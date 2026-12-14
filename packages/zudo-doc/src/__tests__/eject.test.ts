import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "fs-extra";
import os from "os";
import path from "path";
import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
import { eject, EJECTABLE } from "@takazudo/zudo-doc/eject";
import type { ZudoDocJson } from "@takazudo/zudo-doc/eject";

const TEMP_PREFIX = "create-zudo-doc-eject-test-";
const execFileAsync = promisify(execFile);
const REAL_PACKAGE_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const requireFromTest = createRequire(import.meta.url);
const ESBUILD_ROOT = path.resolve(
  path.dirname(requireFromTest.resolve("esbuild")),
  "..",
);

// ── Fixture helpers ───────────────────────────────────────────────────────────

/**
 * Build a minimal fixture package tree that looks like what
 * @takazudo/zudo-doc ships: an `eject/<component>/` directory with a couple
 * of TS source files. This allows tests to run without the real installed
 * package.
 *
 * Returns the path to the fake package root.
 */
async function buildFixturePackage(
  dir: string,
  component: string,
  files: Record<string, string> = {},
): Promise<string> {
  const pkgRoot = path.join(dir, "fake-pkg");
  await fs.ensureDir(path.join(pkgRoot, "eject", component));
  await fs.writeJson(path.join(pkgRoot, "package.json"), {
    name: "@takazudo/zudo-doc",
    version: "0.2.22",
  });

  // Default files if none provided
  const defaultFiles: Record<string, string> = {
    "index.ts": `export { Comp } from "./comp.js";\n`,
    "comp.tsx": `/** @jsxRuntime automatic */\nexport function Comp() { return null; }\n`,
  };
  const toWrite = Object.keys(files).length > 0 ? files : defaultFiles;

  for (const [name, content] of Object.entries(toWrite)) {
    await fs.outputFile(path.join(pkgRoot, "eject", component, name), content);
  }
  return pkgRoot;
}

/**
 * Injectable package-root resolver that always returns `fixturePkgRoot`.
 */
function makeResolver(fixturePkgRoot: string) {
  return (_cwd: string) => fixturePkgRoot;
}

const ANSI_ESCAPE = new RegExp(
  `${String.fromCharCode(27)}\\[[0-?]*[ -/]*[@-~]`,
  "g",
);

function capturedOutput(spy: ReturnType<typeof vi.spyOn>): string {
  return spy.mock.calls.flat().join("\n").replace(ANSI_ESCAPE, "");
}

function extractFrozenScript(generatedModule: string): string {
  const match = generatedModule.match(/  return (".*");$/m);
  if (!match?.[1]) throw new Error("generated module did not contain a string return");
  return JSON.parse(match[1]) as string;
}

function evaluateTypeScriptModule(source: string): Record<string, unknown> {
  const code = transformSync(source, {
    loader: "ts",
    format: "cjs",
    target: "es2020",
    platform: "neutral",
  }).code;
  const moduleObj: { exports: Record<string, unknown> } = { exports: {} };
  new Function("module", "exports", code)(moduleObj, moduleObj.exports);
  return moduleObj.exports;
}

// ── Test state ────────────────────────────────────────────────────────────────

let tempDir: string;
let originalCwd: string;

beforeEach(async () => {
  originalCwd = process.cwd();
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
});

afterEach(async () => {
  vi.restoreAllMocks();
  process.chdir(originalCwd);
  await fs.remove(tempDir);
});

// ── EJECTABLE map ─────────────────────────────────────────────────────────────

describe("EJECTABLE map", () => {
  it("contains exactly 19 components", () => {
    expect(Object.keys(EJECTABLE)).toHaveLength(19);
  });

  it("includes all required components", () => {
    const required = [
      "asset-components",
      "header",
      "footer",
      "breadcrumb",
      "toc",
      "sidebar",
      "theme-toggle",
      "page-loading",
      "tab-item",
      "doc-pager",
      "content-admonition",
      "code-group",
      "details",
      "sidebar-tree-island",
      "sidebar-toggle-island",
      "desktop-sidebar-toggle-island",
      "image-enlarge",
      "doc-history",
      "site-tree-nav-island",
    ];
    for (const name of required) {
      expect(EJECTABLE).toHaveProperty(name);
    }
  });

  it("all entries have the correct package subpath shape", () => {
    for (const [name, entry] of Object.entries(EJECTABLE)) {
      expect(entry.packageSubpath).toBe(`@takazudo/zudo-doc/${name}`);
      expect(entry.localDir).toBe(`src/components/zudo-doc/${name}`);
    }
  });

  it("statically classifies every entry and fails closed on new classes or entries", () => {
    const byClass: Record<string, Array<[string, (typeof EJECTABLE)[string]]>> = {};
    for (const pair of Object.entries(EJECTABLE)) {
      const kind = pair[1].classification.kind;
      (byClass[kind] ??= []).push(pair);
    }

    expect((byClass.primary ?? []).map(([name]) => name).sort()).toEqual([
      "breadcrumb",
      "doc-pager",
      "footer",
      "header",
      "sidebar",
      "toc",
    ]);
    expect((byClass.nested ?? []).map(([name]) => name).sort()).toEqual([
      "asset-components",
      "desktop-sidebar-toggle-island",
      "doc-history",
      "image-enlarge",
      "page-loading",
      "sidebar-toggle-island",
      "sidebar-tree-island",
      "site-tree-nav-island",
      "theme-toggle",
    ]);
    expect((byClass.content ?? []).map(([name]) => name).sort()).toEqual([
      "code-group",
      "content-admonition",
      "details",
      "tab-item",
    ]);
    expect(Object.keys(byClass).sort()).toEqual(["content", "nested", "primary"]);
  });
});

// ── eject() — binding-aware guidance ─────────────────────────────────────────

describe("eject() — binding-aware guidance", () => {
  const primaryCases = [
    ["header", "Header"],
    ["footer", "Footer"],
    ["sidebar", "Sidebar"],
    ["toc", "Toc"],
    ["breadcrumb", "Breadcrumb"],
    ["doc-pager", "DocPager"],
  ] as const;

  for (const [component, slot] of primaryCases) {
    it(`warns that an unwired ${component} copy needs the ${slot} primary slot`, async () => {
      const projectDir = path.join(tempDir, `project-${component}`);
      await fs.ensureDir(projectDir);
      const pkgRoot = await buildFixturePackage(tempDir, component);
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

      await eject(component, {
        cwd: projectDir,
        resolvePackageRoot: makeResolver(pkgRoot),
      });

      const warning = capturedOutput(warn);
      const output = capturedOutput(log);
      expect(warning).toContain(`chromeBindings.${slot}`);
      expect(warning).toContain(`the ${slot} primary replacement slot`);
      expect(warning).toContain("Editing the copy will not change your site");
      expect(warning).toContain("/docs/reference/customizing/");
      expect(output).toContain("but it is not wired into the rendered site");
      expect(output).not.toContain(`✓ Ejected ${component}`);

      warn.mockRestore();
      log.mockRestore();
    });
  }

  const nestedCases = [
    ["asset-components", "chromeBindings.mdxExtras.Asset"],
    ["theme-toggle", "chromeBindings.headerRightComponents"],
    ["page-loading", "chromeBindings.BodyEndIslands"],
    ["sidebar-tree-island", "chromeBindings.Sidebar"],
    ["sidebar-toggle-island", "chromeBindings.Header"],
    ["desktop-sidebar-toggle-island", "settings.sidebarToggle"],
    ["image-enlarge", "chromeBindings.BodyEndIslands"],
    ["doc-history", "chromeBindings.DocHistory"],
    ["site-tree-nav-island", "chromeBindings.mdxExtras.SiteTreeNav"],
  ] as const;

  for (const [component, remediation] of nestedCases) {
    it(`warns with the exact supported remediation for nested ${component}`, async () => {
      const projectDir = path.join(tempDir, `project-${component}`);
      await fs.ensureDir(projectDir);
      const pkgRoot = await buildFixturePackage(tempDir, component);
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

      await eject(component, {
        cwd: projectDir,
        resolvePackageRoot: makeResolver(pkgRoot),
      });

      const warning = capturedOutput(warn);
      expect(warning).toContain("rendered by package chrome");
      expect(warning).toContain(remediation);
      expect(warning).toContain("/docs/reference/customizing/");
      expect(capturedOutput(log)).toContain(
        "but it is not wired into the rendered site",
      );

      warn.mockRestore();
      log.mockRestore();
    });
  }

  it("points theme-toggle at a new named registry entry, not the reserved built-in", async () => {
    const projectDir = path.join(tempDir, "project-theme-toggle-registry");
    await fs.ensureDir(projectDir);
    const pkgRoot = await buildFixturePackage(tempDir, "theme-toggle");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await eject("theme-toggle", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const warning = capturedOutput(warn);
    expect(warning).toContain("under a new name");
    expect(warning).toContain("settings.headerRightItems");
    expect(warning).toContain('built-in name "theme-toggle" is reserved');

    warn.mockRestore();
    log.mockRestore();
  });

  const contentCases = [
    ["tab-item", "chromeBindings.mdxExtras.TabItem"],
    ["content-admonition", "matching chromeBindings.mdxExtras keys"],
    ["code-group", "chromeBindings.mdxExtras.CodeGroup"],
    ["details", "chromeBindings.mdxExtras.Details"],
  ] as const;

  for (const [component, remediation] of contentCases) {
    it(`keeps quiet manual mdxExtras guidance for ${component}`, async () => {
      const projectDir = path.join(tempDir, `project-${component}`);
      await fs.ensureDir(projectDir);
      const pkgRoot = await buildFixturePackage(tempDir, component);
      const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

      await eject(component, {
        cwd: projectDir,
        resolvePackageRoot: makeResolver(pkgRoot),
      });

      expect(warn).not.toHaveBeenCalled();
      const output = capturedOutput(log);
      expect(output).toContain(remediation);
      expect(output).toContain("/docs/guides/custom-components/");
      expect(output).toContain(`✓ Ejected ${component}`);

      warn.mockRestore();
      log.mockRestore();
    });
  }

  it("stays successful and quiet when a configured chrome import is rewritten", async () => {
    const projectDir = path.join(tempDir, "project-configured-header");
    const hostFile = path.join(projectDir, "src/chrome-bindings.tsx");
    await fs.outputFile(
      hostFile,
      `import { Header } from "@takazudo/zudo-doc/header";\nexport { Header };\n`,
    );
    const pkgRoot = await buildFixturePackage(tempDir, "header");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await eject("header", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    expect(warn).not.toHaveBeenCalled();
    expect(capturedOutput(log)).toContain("✓ Ejected header");
    expect(await fs.readFile(hostFile, "utf8")).not.toContain(
      '@takazudo/zudo-doc/header',
    );

    warn.mockRestore();
    log.mockRestore();
  });
});

// ── eject() — copy + provenance ───────────────────────────────────────────────

describe("eject() — copy + provenance", () => {
  it("copies the eject source tree into the local destination dir", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    const pkgRoot = await buildFixturePackage(tempDir, "footer");
    await eject("footer", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const destDir = path.join(projectDir, "src/components/zudo-doc/footer");
    expect(await fs.pathExists(destDir)).toBe(true);
    expect(await fs.pathExists(path.join(destDir, "index.ts"))).toBe(true);
    expect(await fs.pathExists(path.join(destDir, "comp.tsx"))).toBe(true);
  });

  it("ships a runnable header generator that embeds local tokens and package inputs", async () => {
    const projectDir = path.join(tempDir, "project-header-generator");
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const headerSourceDir = path.join(REAL_PACKAGE_ROOT, "src/header");
    const pkgRoot = await buildFixturePackage(tempDir, "header", {
      "gen-nav-overflow-script.mjs": await fs.readFile(
        path.join(REAL_PACKAGE_ROOT, "scripts/gen-nav-overflow-script.mjs"),
        "utf8",
      ),
      "nav-active.ts": await fs.readFile(
        path.join(headerSourceDir, "nav-active.ts"),
        "utf8",
      ),
      "nav-class-tokens.ts": await fs.readFile(
        path.join(headerSourceDir, "nav-class-tokens.ts"),
        "utf8",
      ),
      "nav-overflow-generated-script.ts": await fs.readFile(
        path.join(headerSourceDir, "nav-overflow-generated-script.ts"),
        "utf8",
      ),
    });

    const currentPathExports = evaluateTypeScriptModule(
      await fs.readFile(
        path.join(REAL_PACKAGE_ROOT, "src/current-path/index.ts"),
        "utf8",
      ),
    );
    const pageEventExports = evaluateTypeScriptModule(
      await fs.readFile(
        path.join(REAL_PACKAGE_ROOT, "src/transitions/page-events.ts"),
        "utf8",
      ),
    );
    await fs.outputFile(
      path.join(pkgRoot, "dist/current-path/index.js"),
      `export const CURRENT_PATH_SCRIPT_PRELUDE = ${JSON.stringify(currentPathExports.CURRENT_PATH_SCRIPT_PRELUDE)};\n`,
    );
    await fs.outputFile(
      path.join(pkgRoot, "dist/transitions/page-events.js"),
      `export const AFTER_NAVIGATE_EVENT = ${JSON.stringify(pageEventExports.AFTER_NAVIGATE_EVENT)};\n`,
    );
    await fs.ensureDir(path.join(pkgRoot, "node_modules"));
    await fs.ensureSymlink(
      ESBUILD_ROOT,
      path.join(pkgRoot, "node_modules/esbuild"),
      "dir",
    );

    await fs.ensureDir(path.join(projectDir, "node_modules/@takazudo"));
    await fs.ensureSymlink(
      pkgRoot,
      path.join(projectDir, "node_modules/@takazudo/zudo-doc"),
      "dir",
    );

    await eject("header", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    expect(capturedOutput(log)).toContain(
      "node ./src/components/zudo-doc/header/gen-nav-overflow-script.mjs",
    );

    const headerDir = path.join(
      projectDir,
      "src/components/zudo-doc/header",
    );
    const generatorPath = path.join(headerDir, "gen-nav-overflow-script.mjs");
    const tokensPath = path.join(headerDir, "nav-class-tokens.ts");
    const outputPath = path.join(headerDir, "nav-overflow-generated-script.ts");
    expect(await fs.pathExists(generatorPath)).toBe(true);

    const packageGenerated = await fs.readFile(outputPath, "utf8");

    // With untouched local sources, ejected regeneration must preserve the
    // exact inline-script bytes (and therefore the consumer's CSP hash), even
    // though the generated module's provenance banner is local-project-aware.
    await execFileAsync(process.execPath, [generatorPath], { cwd: projectDir });
    const ejectedGenerated = await fs.readFile(outputPath, "utf8");
    expect(extractFrozenScript(ejectedGenerated)).toBe(
      extractFrozenScript(packageGenerated),
    );

    const tokens = await fs.readFile(tokensPath, "utf8");
    await fs.writeFile(
      tokensPath,
      tokens.replace('"bg-fg"', '"ejected-regenerated-active"'),
      "utf8",
    );
    const navActivePath = path.join(headerDir, "nav-active.ts");
    const navActive = await fs.readFile(navActivePath, "utf8");
    await fs.writeFile(
      navActivePath,
      navActive.replace(
        "if (currentPath === navPath) return true;",
        'if (currentPath === navPath) return navPath !== "ejected-never-match";',
      ),
      "utf8",
    );

    await execFileAsync(process.execPath, [generatorPath], { cwd: projectDir });

    const after = await fs.readFile(outputPath, "utf8");
    expect(after).not.toBe(ejectedGenerated);
    expect(after).toContain("ejected-regenerated-active");
    expect(after).toContain("ejected-never-match");
    // These values come from the installed package's current-path and
    // transitions modules, proving all four generator inputs are available.
    expect(after).toContain("zdCurrentPath");
    expect(after).toContain("zfb:after-swap");
    log.mockRestore();
  });

  it("writes .zudo-doc.json with the component recorded", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    const pkgRoot = await buildFixturePackage(tempDir, "sidebar");
    await eject("sidebar", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const provenancePath = path.join(projectDir, ".zudo-doc.json");
    expect(await fs.pathExists(provenancePath)).toBe(true);
    const provenance = await fs.readJson(provenancePath) as ZudoDocJson;
    expect(provenance.packageVersion).toBe("0.2.22");
    expect(provenance.ejected["sidebar"]).toBe("src/components/zudo-doc/sidebar");
  });

  it("records the installed package version from eject source package.json", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    // Use a different version to verify it reads from the fixture pkg
    const pkgRoot = await buildFixturePackage(tempDir, "toc");
    await fs.writeJson(path.join(pkgRoot, "package.json"), {
      name: "@takazudo/zudo-doc",
      version: "1.5.0",
    });

    await eject("toc", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const provenance = await fs.readJson(
      path.join(projectDir, ".zudo-doc.json"),
    ) as ZudoDocJson;
    expect(provenance.packageVersion).toBe("1.5.0");
  });
});

// ── eject() — import rewiring ─────────────────────────────────────────────────

describe("eject() — import rewiring", () => {
  it("rewrites parent-relative cross-component imports to package subpaths", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    const componentFiles: Record<string, string> = {
      "index.ts": `export { Header } from "./header.js";\n`,
      "header.tsx": [
        `/** @jsxRuntime automatic */`,
        `import { ChevronRight } from "../icons/index.js";`,
        `import { SmartBreak } from "../smart-break/index.js";`,
        `export function Header() { return null; }`,
      ].join("\n") + "\n",
    };

    const pkgRoot = await buildFixturePackage(tempDir, "header", componentFiles);
    await eject("header", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const headerPath = path.join(
      projectDir,
      "src/components/zudo-doc/header/header.tsx",
    );
    const content = await fs.readFile(headerPath, "utf8");
    expect(content).toContain(`from "@takazudo/zudo-doc/icons"`);
    expect(content).toContain(`from "@takazudo/zudo-doc/smart-break"`);
    expect(content).not.toContain(`from "../icons/`);
    expect(content).not.toContain(`from "../smart-break/`);
  });

  it("rewrites a parent-relative FILE import (../settings.js) to its subpath", async () => {
    // The dated islands import `ResolvedDateFormats` from `../settings.js`
    // (#4075). That specifier has no directory segment, so the original
    // `../<seg>/<rest>` pattern left it untouched and the ejected copy could
    // not resolve it. `./settings` is a real package subpath.
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    const componentFiles: Record<string, string> = {
      "index.ts": `export { Header } from "./header.js";\n`,
      "header.tsx": [
        `/** @jsxRuntime automatic */`,
        `import type { ResolvedDateFormats } from "../settings.js";`,
        `import { ChevronRight } from "../icons/index.js";`,
        `export function Header(_p: { dateFormats?: ResolvedDateFormats }) { return null; }`,
      ].join("\n") + "\n",
    };

    const pkgRoot = await buildFixturePackage(tempDir, "header", componentFiles);
    await eject("header", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const content = await fs.readFile(
      path.join(projectDir, "src/components/zudo-doc/header/header.tsx"),
      "utf8",
    );
    expect(content).toContain(`from "@takazudo/zudo-doc/settings"`);
    expect(content).toContain(`from "@takazudo/zudo-doc/icons"`);
    expect(content).not.toContain(`from "../settings.js"`);
  });

  it("keeps same-dir relatives verbatim", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    const componentFiles: Record<string, string> = {
      "index.ts": `export { Footer } from "./footer.js";\n`,
      "footer.tsx": [
        `/** @jsxRuntime automatic */`,
        `import { types } from "./types.js";`,
        `import { helper } from "./utils.js";`,
        `export function Footer() { return null; }`,
      ].join("\n") + "\n",
      "types.ts": `export type FooterTypes = {};\n`,
    };

    const pkgRoot = await buildFixturePackage(tempDir, "footer", componentFiles);
    await eject("footer", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const footerPath = path.join(
      projectDir,
      "src/components/zudo-doc/footer/footer.tsx",
    );
    const content = await fs.readFile(footerPath, "utf8");
    expect(content).toContain(`from "./types.js"`);
    expect(content).toContain(`from "./utils.js"`);
  });

  it("rewrites transitions parent-relative import to @takazudo/zudo-doc/transitions", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    const componentFiles: Record<string, string> = {
      "index.ts": `export { Overlay } from "./overlay.js";\n`,
      "overlay.ts": [
        `import { AFTER_NAVIGATE_EVENT, BEFORE_NAVIGATE_EVENT } from "../transitions/page-events.js";`,
        `export const Overlay = null;`,
      ].join("\n") + "\n",
    };

    const pkgRoot = await buildFixturePackage(
      tempDir,
      "page-loading",
      componentFiles,
    );
    await eject("page-loading", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const overlayPath = path.join(
      projectDir,
      "src/components/zudo-doc/page-loading/overlay.ts",
    );
    const content = await fs.readFile(overlayPath, "utf8");
    // The transitions barrel re-exports page-events symbols, so this rewrite is safe
    expect(content).toContain(`from "@takazudo/zudo-doc/transitions"`);
    expect(content).not.toContain(`from "../transitions/`);
  });
});

// ── eject() — host call site rewiring ────────────────────────────────────────

describe("eject() — host call site rewiring", () => {
  it("ships ThemeToggle with its hydration-pending hook as a same-directory dependency", async () => {
    const ejectDir = path.join(REAL_PACKAGE_ROOT, "eject/theme-toggle");
    const indexSource = await fs.readFile(path.join(ejectDir, "index.tsx"), "utf8");
    const hookSource = await fs.readFile(
      path.join(ejectDir, "hydration-pending.ts"),
      "utf8",
    );

    expect(indexSource).toContain('from "./hydration-pending.js"');
    expect(indexSource).not.toContain('from "../hydration-pending.js"');
    expect(hookSource).toBe(
      await fs.readFile(path.join(REAL_PACKAGE_ROOT, "src/hydration-pending.ts"), "utf8"),
    );
  });

  it("does not mistake an import example inside the copied tree for a host call site", async () => {
    const projectDir = path.join(tempDir, "project-self-import-comment");
    await fs.ensureDir(projectDir);
    const pkgRoot = await buildFixturePackage(tempDir, "header", {
      "index.ts": [
        "/** Consumers can import the package entry like this:",
        ' * import { Header } from "@takazudo/zudo-doc/header";',
        " */",
        'export { Header } from "./header.js";',
      ].join("\n"),
      "header.tsx": "export function Header() { return null; }\n",
    });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);

    await eject("header", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const warning = capturedOutput(warn);
    const output = capturedOutput(log);
    expect(warning).toContain("chromeBindings.Header");
    expect(output).not.toContain("Rewrote 1 host file(s)");
    expect(output).toContain("but it is not wired into the rendered site");
    expect(
      await fs.readFile(
        path.join(projectDir, "src/components/zudo-doc/header/index.ts"),
        "utf8",
      ),
    ).toContain('from "@takazudo/zudo-doc/header"');

    warn.mockRestore();
    log.mockRestore();
  });

  it("rewrites host src/ import of the package subpath to local path", async () => {
    const projectDir = path.join(tempDir, "project");

    // Seed a host call site
    const hostFile = path.join(projectDir, "src/pages/my-page.tsx");
    await fs.outputFile(
      hostFile,
      [
        `import { ThemeToggle } from "@takazudo/zudo-doc/theme-toggle";`,
        `export default function Page() { return null; }`,
      ].join("\n") + "\n",
    );

    const pkgRoot = await buildFixturePackage(tempDir, "theme-toggle");
    await eject("theme-toggle", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const rewritten = await fs.readFile(hostFile, "utf8");
    expect(rewritten).not.toContain(`from "@takazudo/zudo-doc/theme-toggle"`);
    // Should now point at the local destination (as a relative path from the host file)
    expect(rewritten).toContain(`components/zudo-doc/theme-toggle`);
  });
});

// ── eject() — idempotency ─────────────────────────────────────────────────────

describe("eject() — idempotency", () => {
  it("is a safe no-op when the component is already recorded in .zudo-doc.json", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    // Pre-seed .zudo-doc.json as if the component was already ejected
    const provenancePath = path.join(projectDir, ".zudo-doc.json");
    const existing: ZudoDocJson = {
      packageVersion: "0.2.22",
      ejected: {
        details: "src/components/zudo-doc/details",
      },
    };
    await fs.writeJson(provenancePath, existing, { spaces: 2 });

    // Also create the destination dir with a "user-edited" file
    const destDir = path.join(projectDir, "src/components/zudo-doc/details");
    await fs.ensureDir(destDir);
    await fs.writeFile(path.join(destDir, "my-customization.tsx"), "// user edit\n");

    const pkgRoot = await buildFixturePackage(tempDir, "details");
    await eject("details", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    // The user's custom file must still exist (not clobbered)
    const customFile = path.join(destDir, "my-customization.tsx");
    expect(await fs.pathExists(customFile)).toBe(true);
    const customContent = await fs.readFile(customFile, "utf8");
    expect(customContent).toBe("// user edit\n");

    // .zudo-doc.json must not have gained duplicate entries
    const afterProvenance = await fs.readJson(provenancePath) as ZudoDocJson;
    expect(Object.keys(afterProvenance.ejected)).toHaveLength(1);
    expect(afterProvenance.ejected["details"]).toBe("src/components/zudo-doc/details");
  });

  it("secondary guard: skips if destination dir exists even without provenance entry", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    // No .zudo-doc.json entry, but the dest dir already exists
    const destDir = path.join(projectDir, "src/components/zudo-doc/details");
    await fs.ensureDir(destDir);
    await fs.writeFile(path.join(destDir, "user-file.tsx"), "// mine\n");

    const pkgRoot = await buildFixturePackage(tempDir, "details");
    await eject("details", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    // The user's file must still be untouched
    const userFile = path.join(destDir, "user-file.tsx");
    expect(await fs.pathExists(userFile)).toBe(true);
    expect(await fs.readFile(userFile, "utf8")).toBe("// mine\n");
  });

  it("appends to an existing .zudo-doc.json without overwriting other entries", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    // Seed with an existing ejected component
    const provenancePath = path.join(projectDir, ".zudo-doc.json");
    await fs.writeJson(
      provenancePath,
      {
        packageVersion: "0.2.22",
        metadata: { retained: true },
        ejected: { footer: "src/components/zudo-doc/footer" },
      },
      { spaces: 2 },
    );

    const pkgRoot = await buildFixturePackage(tempDir, "breadcrumb");
    await eject("breadcrumb", {
      cwd: projectDir,
      resolvePackageRoot: makeResolver(pkgRoot),
    });

    const afterProvenance = await fs.readJson(provenancePath) as ZudoDocJson;
    expect(afterProvenance).toMatchObject({ metadata: { retained: true } });
    // Both entries must exist
    expect(afterProvenance.ejected["footer"]).toBe("src/components/zudo-doc/footer");
    expect(afterProvenance.ejected["breadcrumb"]).toBe(
      "src/components/zudo-doc/breadcrumb",
    );
  });
});

// ── eject() — island smoke tests ─────────────────────────────────────────────
//
// Verify that each island can be ejected: source is copied and parent-relative
// cross-component imports are rewritten to @takazudo/zudo-doc/<seg>.
// Islands have parent-relative imports in their top-level index.tsx; no nested
// subdirectory files exist, so the existing rewireImports top-level pass covers them.

describe("eject() — island smoke tests", () => {
  const islandCases: Array<{
    component: string;
    // A parent-relative import that must be rewritten
    crossImport: string;
    // Expected segment after rewrite
    expectedSeg: string;
  }> = [
    {
      component: "sidebar-tree-island",
      crossImport: `import { ChevronRight } from "../icons/index.js";`,
      expectedSeg: "icons",
    },
    {
      component: "sidebar-toggle-island",
      crossImport: `import { AFTER_NAVIGATE_EVENT } from "../transitions/index.js";`,
      expectedSeg: "transitions",
    },
    {
      component: "desktop-sidebar-toggle-island",
      crossImport: `import { ChevronRight, ChevronLeft } from "../icons/index.js";`,
      expectedSeg: "icons",
    },
    {
      component: "image-enlarge",
      crossImport: `import { useModalDialog } from "../use-modal-dialog/index.js";`,
      expectedSeg: "use-modal-dialog",
    },
    {
      component: "doc-history",
      crossImport: `import { History, Close, ArrowLeft } from "../icons/index.js";`,
      expectedSeg: "icons",
    },
    {
      component: "site-tree-nav-island",
      crossImport: `import { ChevronRight } from "../icons/index.js";`,
      expectedSeg: "icons",
    },
  ];

  for (const { component, crossImport, expectedSeg } of islandCases) {
    it(`ejects ${component} and rewrites cross-component imports`, async () => {
      const projectDir = path.join(tempDir, `project-${component}`);
      await fs.ensureDir(projectDir);

      const files: Record<string, string> = {
        "index.tsx": [
          `"use client";`,
          `/** @jsxRuntime automatic */`,
          crossImport,
          `export function Component() { return null; }`,
        ].join("\n") + "\n",
      };

      const pkgRoot = await buildFixturePackage(tempDir, component, files);
      await eject(component, {
        cwd: projectDir,
        resolvePackageRoot: makeResolver(pkgRoot),
      });

      const destDir = path.join(
        projectDir,
        `src/components/zudo-doc/${component}`,
      );
      expect(await fs.pathExists(destDir)).toBe(true);

      const indexPath = path.join(destDir, "index.tsx");
      expect(await fs.pathExists(indexPath)).toBe(true);

      const content = await fs.readFile(indexPath, "utf8");
      // Parent-relative import must be rewritten to the package subpath
      expect(content).toContain(
        `from "@takazudo/zudo-doc/${expectedSeg}"`,
      );
      expect(content).not.toContain(`from "../${expectedSeg}/`);
    });
  }
});

// ── eject() — unknown component ───────────────────────────────────────────────

describe("eject() — unknown component", () => {
  it("rejects an unknown component name and calls process.exit(1)", async () => {
    const projectDir = path.join(tempDir, "project");
    await fs.ensureDir(projectDir);

    const pkgRoot = await buildFixturePackage(tempDir, "header");

    // process.exit throws in vitest — catch it
    let exitCode: number | undefined;
    const originalExit = process.exit.bind(process);
    process.exit = ((code?: number) => {
      exitCode = code;
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit;

    try {
      await eject("not-a-real-component", {
        cwd: projectDir,
        resolvePackageRoot: makeResolver(pkgRoot),
      });
    } catch {
      // Expected — process.exit was called
    } finally {
      process.exit = originalExit;
    }

    expect(exitCode).toBe(1);
  });
});

it("type-checks the shipped eject registry and the 17.0.0 sidebar migration", async () => {
  const scope = path.join(tempDir, "node_modules/@takazudo");
  await fs.ensureDir(scope);
  await fs.symlink(REAL_PACKAGE_ROOT, path.join(scope, "zudo-doc"), "junction");
  await fs.symlink(path.join(REAL_PACKAGE_ROOT, "node_modules/@takazudo/zfb"), path.join(scope, "zfb"), "junction");
  await fs.copy(
    path.resolve(REAL_PACKAGE_ROOT, "../create-zudo-doc/templates/base/tsconfig.json"),
    path.join(tempDir, "tsconfig.json"),
  );
  await fs.writeJson(path.join(tempDir, "package.json"), { type: "module" });
  const names = Object.keys(EJECTABLE);
  expect(names).toHaveLength(19);
  for (const [order, components] of [
    ["forward", names],
    ["reverse", [...names].reverse()],
    ["separate", names],
  ] as const) {
    for (const name of components) {
      const cwd = path.join(tempDir, "src", order, order === "separate" ? name : "");
      await fs.ensureDir(cwd);
      await eject(name, { cwd });
    }
  }

  const cwd = path.join(tempDir, "src/reverse");
  const root = path.join(cwd, "src/components/zudo-doc");
  expect(await fs.readFile(path.join(root, "sidebar/client-data.ts"), "utf8"))
    .toContain('from "@takazudo/zudo-doc/chrome/island-data"');
  expect(await fs.readFile(path.join(root, "content-admonition/index.tsx"), "utf8"))
    .toContain('from "@takazudo/zudo-doc/mdx-components/vocabulary"');
  const toggle = path.join(root, "sidebar-toggle-island/index.tsx");
  const source = await fs.readFile(toggle, "utf8");
  const helper = 'from "../sidebar-tree-island/sidebar-scroll-preserve.js"';
  expect(source).toContain(helper);
  const edited = source.replace(helper, 'from "../sidebar-tree-island"') + "\n// consumer edit\n";
  await fs.writeFile(toggle, edited);
  await eject("sidebar-toggle-island", { cwd });
  expect(await fs.readFile(toggle, "utf8")).toBe(edited);
  await fs.writeFile(toggle, edited.replace(
    'notifySidebarScrollReady } from "../sidebar-tree-island"',
    'notifySidebarScrollReady } ' + helper,
  ));

  await execFileAsync(path.join(REAL_PACKAGE_ROOT, "node_modules/.bin/tsc"), ["--noEmit", "--pretty", "false"], {
    cwd: tempDir,
  });
}, 30_000);

describe("syntax-aware eject", () => {
  const spec = "@takazudo/zudo-doc/header";
  const examples = [
    `// import { Header } from "${spec}";`,
    `/* export * from '${spec}' */`,
    `/** from "${spec}" */`,
    `const a = 'from "${spec}"';`,
    `const b = "from '${spec}'";`,
    'const c = `from "' + spec + '"`;',
    `const d = <p title='from "${spec}"'>from "${spec}"</p>;`,
    `export * from "${spec}-other";`,
  ].join("\r\n") + "\r\n";

  it("preserves examples in both trees and counts only real references", async () => {
    const copied = examples.replaceAll(spec, "../icons/index.js");
    const pkg = await buildFixturePackage(tempDir, "header", {
      "index.tsx": copied + 'export * from /* keep */ "../icons/index.js";',
    });
    const log = vi.spyOn(console, "log");
    const host = path.join(tempDir, "pages/view.tsx");
    const prior = path.join(tempDir, EJECTABLE.footer!.localDir, "index.ts");
    const imports = (target: string) =>
      `import type {\r\n Header as H } from /* keep */ '${target}';\r\nexport { Header } from "${target}";`;
    await fs.outputFile(host, examples + imports(spec));
    await fs.outputFile(prior, imports(spec));
    await fs.outputFile(path.join(tempDir, "src/example.tsx"), examples);
    await eject("header", { cwd: tempDir, resolvePackageRoot: makeResolver(pkg) });
    expect(await fs.readFile(host, "utf8")).toBe(examples + imports("../src/components/zudo-doc/header"));
    expect(await fs.readFile(prior, "utf8")).toBe(imports("../header"));
    expect(await fs.readFile(path.join(tempDir, EJECTABLE.header!.localDir, "index.tsx"), "utf8"))
      .toBe(copied.replace("../icons/index.js-other", "@takazudo/zudo-doc/icons") + 'export * from /* keep */ "@takazudo/zudo-doc/icons";');
    expect(capturedOutput(log)).toContain("Rewrote 2 host file");
  });

  it("still warns for example-only hosts", async () => {
    const pkg = await buildFixturePackage(tempDir, "header");
    const warn = vi.spyOn(console, "warn");
    await fs.outputFile(path.join(tempDir, "src/example.tsx"), examples);
    await eject("header", { cwd: tempDir, resolvePackageRoot: makeResolver(pkg) });
    expect(capturedOutput(warn)).toContain("not wired");
  });

  it("routes an aliased notification to the shared controller", async () => {
    const pkg = await buildFixturePackage(tempDir, "sidebar-tree-island");
    const host = path.join(tempDir, "src/sidebar.ts");
    const prefix = "import { notifySidebarScrollReady as ready } from /* keep */ ";
    await fs.outputFile(host, prefix + '"@takazudo/zudo-doc/sidebar-tree-island"');
    await eject("sidebar-tree-island", { cwd: tempDir, resolvePackageRoot: makeResolver(pkg) });
    expect(await fs.readFile(host, "utf8")).toBe(prefix + '"./components/zudo-doc/sidebar-tree-island/sidebar-scroll-preserve.js"');
  });

  it("uses the non-client barrel for combined and namespace references", async () => {
    const host = path.join(tempDir, "src/sidebar.ts");
    const source = (name: string) => [
      `import * as tree from "${name}";`,
      `export * from "${name}";`,
      `import { SidebarTree, notifySidebarScrollReady } from "${name}";`,
    ].join("\n");
    await fs.outputFile(host, source("@takazudo/zudo-doc/sidebar-tree-island"));
    await eject("sidebar-tree-island", { cwd: tempDir, resolvePackageRoot: () => REAL_PACKAGE_ROOT });
    expect(await fs.readFile(host, "utf8")).toBe(source("./components/zudo-doc/sidebar-tree-island/public.js"));
  });

  it("rejects an invalid candidate host before copying", async () => {
    const host = path.join(tempDir, "src/broken.ts");
    const source = `export * from "${spec}"; const =`;
    await fs.outputFile(host, source);
    await expect(eject("header", { cwd: tempDir, resolvePackageRoot: () => REAL_PACKAGE_ROOT })).rejects.toThrow("broken.ts");
    expect(await fs.readFile(host, "utf8")).toBe(source);
    expect(await fs.pathExists(path.join(tempDir, EJECTABLE.header!.localDir))).toBe(false);
  });

  it("preserves declaration syntax and the UTF-8 BOM", async () => {
    const host = path.join(tempDir, "src/types.d.ts");
    const source = `\uFEFFexport const count: number;\r\nexport * from "${spec}";`;
    await fs.outputFile(host, source);
    await eject("header", { cwd: tempDir, resolvePackageRoot: () => REAL_PACKAGE_ROOT });
    expect(await fs.readFile(host, "utf8")).toBe(source.replace(spec, "./components/zudo-doc/header"));
  });

  it("refuses a non-file provenance path before copying", async () => {
    const file = path.join(tempDir, ".zudo-doc.json");
    await fs.mkdir(file);
    await expect(eject("header", { cwd: tempDir, resolvePackageRoot: () => REAL_PACKAGE_ROOT })).rejects.toThrow(".zudo-doc.json");
    expect((await fs.stat(file)).isDirectory()).toBe(true);
    expect(await fs.pathExists(path.join(tempDir, EJECTABLE.header!.localDir))).toBe(false);
  });

  it.each(["{", "null", "{}", '{"packageVersion":"1","ejected":[]}', '{"packageVersion":"1","ejected":{"footer":0}}'])
  ("rejects invalid provenance %s before writing", async (raw) => {
    const pkg = await buildFixturePackage(tempDir, "header");
    const file = path.join(tempDir, ".zudo-doc.json");
    const host = path.join(tempDir, "src/view.ts");
    const source = `export * from "${spec}";`;
    await fs.outputFile(host, source);
    await fs.writeFile(file, raw);
    await expect(eject("header", { cwd: tempDir, resolvePackageRoot: makeResolver(pkg) })).rejects.toThrow(".zudo-doc.json");
    expect(await fs.readFile(file, "utf8")).toBe(raw);
    expect(await fs.readFile(host, "utf8")).toBe(source);
    expect(await fs.pathExists(path.join(tempDir, EJECTABLE.header!.localDir))).toBe(false);
  });
});
