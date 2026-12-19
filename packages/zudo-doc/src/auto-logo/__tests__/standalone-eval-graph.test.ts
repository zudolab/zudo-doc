import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { GLYPH_NAMES } from "../glyphs.js";

// ───────────────────────────────────────────────────────────────────────────
// IMPORT-GRAPH GUARD for standalone.ts (issue #3048) and icon.ts (#3286),
// plus the zudo-icons reach limit (#4958).
//
// The `zudo-doc eject logo` CLI (sibling issue #3050) imports the compiled
// `dist/auto-logo/standalone.js` directly — no client runtime, no bundler —
// and the icon rasterizer script (#3287) does the same with
// `dist/auto-logo/icon.js`. So neither module's graph may ever reach a
// `.tsx`-derived module or a UI runtime (`preact` / `zudo-react`), which would
// drag a runtime dependency into a plain CLI script. This mirrors the node-free
// eval-graph guard pattern in
// `src/__tests__/preset.test.ts` (bundle exactly the reachable graph, assert
// on what's reachable) but checks reachable *input files* via esbuild's
// metafile instead of `node:*` specifiers.
// ───────────────────────────────────────────────────────────────────────────

const __dirname = dirname(fileURLToPath(import.meta.url));
const standaloneSrc = resolve(__dirname, "../standalone.ts");
const iconSrc = resolve(__dirname, "../icon.ts");
const autoLogoIndexSrc = resolve(__dirname, "../index.tsx");

interface EsbuildMetafile {
  inputs: Record<string, unknown>;
}
interface EsbuildLike {
  build(opts: Record<string, unknown>): Promise<{
    errors: unknown[];
    outputFiles: Array<{ text: string }>;
    metafile: EsbuildMetafile;
  }>;
}

function loadEsbuild(): EsbuildLike {
  return createRequire(import.meta.url)("esbuild") as EsbuildLike;
}

function isTsxInput(path: string): boolean {
  return path.endsWith(".tsx");
}

function isPreactInput(path: string): boolean {
  return /(^|\/)node_modules\/preact(\/|$)/.test(path) || /(^|\/)preact\//.test(path);
}

function isZudoIconsInput(path: string): boolean {
  return /(^|\/)@takazudo\/zudo-icons\//.test(path);
}

// The only zudo-icons modules the graph may reach: the 16 static per-icon
// leaf modules (#4958) — never the registry, build, metadata or validate
// entries, which would drag the whole catalog into the CLI and browser graphs.
const ROUNDED_ICON_MODULE = /\/@takazudo\/zudo-icons\/styles\/rounded\/icons\/([a-z-]+)\.js$/;

function isZudoReactInput(path: string): boolean {
  return /(^|\/)node_modules\/@takazudo\/zfb\/(?:dist\/)?zudo-react\//.test(path);
}

describe("string-renderer module graphs are .tsx-free, UI-runtime-free and catalog-free", () => {
  it.each([
    ["standalone.ts", standaloneSrc],
    ["icon.ts", iconSrc],
  ])("bundles %s and reaches no .tsx module, no preact, and only the 16 rounded icon leaves", async (name, entry) => {
    const esbuild = loadEsbuild();
    const result = await esbuild.build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      platform: "neutral",
      format: "esm",
      logLevel: "silent",
      metafile: true,
    });

    expect(result.errors).toEqual([]);
    const inputs = Object.keys(result.metafile.inputs);
    const tsxOffenders = inputs.filter(isTsxInput);
    const preactOffenders = inputs.filter(isPreactInput);
    const zudoReactOffenders = inputs.filter(isZudoReactInput);

    expect(tsxOffenders, `${name} reached .tsx module(s): ${tsxOffenders.join(", ")}`).toEqual([]);
    expect(preactOffenders, `${name} reached preact module(s): ${preactOffenders.join(", ")}`).toEqual([]);
    expect(zudoReactOffenders, `${name} reached zudo-react module(s): ${zudoReactOffenders.join(", ")}`).toEqual([]);

    const iconInputs = inputs.filter(isZudoIconsInput);
    const nonLeaf = iconInputs.filter((path) => !ROUNDED_ICON_MODULE.test(path));
    expect(nonLeaf, `${name} reached non-leaf zudo-icons module(s): ${nonLeaf.join(", ")}`).toEqual([]);
    const reachedIds = iconInputs.map((path) => ROUNDED_ICON_MODULE.exec(path)![1]!).sort();
    expect(reachedIds).toEqual([...GLYPH_NAMES].sort());
  });

  // Self-test: prove both detectors are LIVE. auto-logo/index.tsx is a known
  // positive control for .tsx and the zudo-react runtime.
  it("DETECTS a .tsx module and zudo-react (guard is not dead code)", async () => {
    const esbuild = loadEsbuild();
    const result = await esbuild.build({
      entryPoints: [autoLogoIndexSrc],
      bundle: true,
      write: false,
      platform: "neutral",
      format: "esm",
      logLevel: "silent",
      metafile: true,
    });

    expect(result.errors).toEqual([]);
    const inputs = Object.keys(result.metafile.inputs);
    expect(inputs.some(isTsxInput)).toBe(true);
    expect(inputs.some(isZudoReactInput)).toBe(true);
  });
});
