// A2 #2363 — Build-time proof: package-owned injected routes render correct HTML.
//
// Strategy: "dedicated, minimal build test" (preferred per the issue's
// Clarification over a full e2e fixture). The test:
//
//   1. Copies the committed fixture source to a temp directory.
//   2. Creates `node_modules` + `pages/` symlinks so `zfb build` resolves
//      the workspace packages and has the correct pages topology.
//   3. Runs `zfb build` with SKIP_DOC_HISTORY=1 (no git; fast).
//   4. Asserts rendered HTML **content**, not just HTTP-200.
//
// Two cases are covered:
//
//   (A) No-stub: `pages/` is empty — the injected routes own the URL.
//       Static: /404 → asserts "Page Not Found" from the package 404 entrypoint.
//       Dynamic: /docs/getting-started → asserts page title from the MDX doc.
//
//   (B) Precedence: `pages/404.tsx` stub collides with the injected /404 route —
//       Decision 6 (ADR): the user's pages/ wins. Asserts STUB-WINS-UNIQUE-MARKER
//       appears in dist/404.html and the package default text does NOT appear.
//
// The test timeout is intentionally generous (180s): a cold `zfb build` including
// Tailwind compilation runs in ~30s on a warm machine; 180s provides CI headroom.
//
// ## Tier
//
// This file runs ~12 real `zfb build`s end-to-end (~240s total) plus
// `npm pack` round trips — too slow for the default `pnpm test` / pr-checks
// package-tests lane, so it lives in the slow tier (`*.slow.test.ts`,
// excluded by packages/zudo-doc/vitest.config.ts, run via
// `pnpm --filter @takazudo/zudo-doc test:slow`, wired into
// .github/workflows/exam.yml). Mirrors the create-zudo-doc slow-tier split
// (packages/create-zudo-doc/vitest.slow.config.ts). See zudolab/zudo-doc#2530.

import { describe, it, expect, afterAll } from "vitest";
import { execSync, execFileSync, spawn, type ExecSyncOptions, type ChildProcess } from "node:child_process";
import { mkdtempSync, mkdirSync, cpSync, symlinkSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync, renameSync, readlinkSync, realpathSync, lstatSync } from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { parse, type DefaultTreeAdapterMap } from "parse5";
import { ZDTP_DISABLED_MESSAGE_PREFIX } from "../plugins/zdtp-loader";

// ---------------------------------------------------------------------------
// Parity helpers — imported from the shared, side-effect-free module also
// shared with scripts/parity-html-normalize.mjs, so call sites hash HTML identically
// (zudolab/zudo-doc#2530; previously hand-copied here). Loaded via dynamic
// import (not compiled by tsup, not typechecked as part of this package's
// strict `src/` program) — mirrors the gen-component-tokens.test.ts pattern
// for reaching a plain-.mjs helper from outside `src/`. `__dirname` here is
// the ambient CJS-interop global Vite/esbuild injects (used bare elsewhere
// in this file, e.g. FIXTURE_SRC below) — not a Node ESM built-in.
// ---------------------------------------------------------------------------

const { sha256Html, normalizeHtml } = await import(
  resolve(__dirname, "../../../../scripts/parity-html-normalize.mjs")
);

// Fingerprints live outside the linked package tree: updating the reference
// must never itself change a native linked-package build identity (#4470).
const a2Reference = JSON.parse(readFileSync(
  resolve(__dirname, "../../../../scripts/__tests__/fixtures/a2-route-reference.json"), "utf8",
)) as Record<string, string>;

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

/** The committed fixture source (config, content, stubs — no node_modules). */
const FIXTURE_SRC = resolve(__dirname, "fixtures/route-injection");

/** i18n variant fixture (one non-default locale `ja`) — used by the no-src test
 *  to exercise the locale-prefixed injected route (`/[locale]/docs/[[...slug]]`). */
const FIXTURE_I18N_SRC = resolve(__dirname, "fixtures/route-injection-i18n");

/** The locked 17-file target-manifest fixture (epic zudolab/zudo-doc#2651 Wave
 *  5, #2659; grew 13 → 17 for the default favicon set, epic #3184 / #3186) —
 *  see the "Case TM" section near the end of this file. */
const TARGET_MANIFEST_FIXTURE_SRC = resolve(__dirname, "fixtures/target-manifest");

/** The `@takazudo/zudo-doc` package root (…/packages/zudo-doc). */
const PKG_ROOT = resolve(__dirname, "../..");

// Resolve to the workspace/worktree root that owns the node_modules for this
// package. From packages/zudo-doc/src/__tests__/ we go up 4 levels:
//   __tests__ → src → zudo-doc → packages → repo-root (or worktrees/X)
// Using the local node_modules (not a parent) is essential: the symlinked
// @takazudo/zudo-doc there points at THIS package's dist/, so createRequire
// inside the routes plugin resolves routes to the correct package when building.
const WORKSPACE_ROOT = resolve(__dirname, "../../../../");

/** All temp build dirs created by this test — cleaned up in afterAll. */
const tempDirs: string[] = [];

/** All `zfb dev` child processes spawned by the Case TM dev probes — killed in
 *  afterAll as a safety net even if a test throws mid-way (confirm-gate brief:
 *  "kill every server"). */
const devServers: ChildProcess[] = [];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Populate a packed-tarball fixture's `node_modules` with everything the build
 *  needs EXCEPT `@takazudo/zudo-doc` itself (the caller extracts that from the
 *  tarball).
 *
 *  Two source directories, in this order:
 *
 *  1. the workspace-root `node_modules` — the root package's own deps, plus
 *     whatever pnpm happened to hoist there;
 *  2. **this package's** `node_modules` — under pnpm's strict (non-hoisting)
 *     layout a dependency declared only by `packages/zudo-doc/package.json`
 *     lives HERE and is absent from the root entirely. `yaml` is the
 *     load-bearing case: `dist/frontmatter/index.js` imports it at build time,
 *     so a root-only sweep produces `Cannot find package 'yaml' imported
 *     from …/dist/frontmatter/index.js` and every packed-tarball group fails
 *     (zudolab/zudo-doc#3189; the dependency was `gray-matter` until #3729).
 *
 *  Root wins on collision — pass 2 only fills gaps — so the resolution order a
 *  real consumer sees is preserved. `@takazudo` is skipped in both passes; the
 *  caller links that scope itself. */
function linkFixtureNodeModules(nm: string, omitPackages: string[] = []): void {
  const wsNm = join(WORKSPACE_ROOT, "node_modules");
  const pkgNm = join(PKG_ROOT, "node_modules");

  // readdirSync includes dotfiles (e.g. `.bin`) by default — unlike a bare
  // shell glob, no `dotglob` equivalent needed here.
  for (const entry of readdirSync(wsNm)) {
    if (entry === "@takazudo") continue;
    if (omitPackages.includes(entry)) continue;
    symlinkSync(join(wsNm, entry), join(nm, entry));
  }

  if (!existsSync(pkgNm)) return;
  for (const entry of readdirSync(pkgNm)) {
    if (entry === "@takazudo") continue;
    if (omitPackages.includes(entry)) continue;
    // Root already provided it — keep the root copy (see "root wins" above).
    if (existsSync(join(nm, entry))) continue;
    symlinkSync(join(pkgNm, entry), join(nm, entry));
  }
}

/** Populate a packed-tarball fixture's `node_modules/@takazudo` scope dir with
 *  every `@takazudo/*` package the build needs EXCEPT `@takazudo/zudo-doc`
 *  itself (the caller extracts that from the tarball into `scopeDir/zudo-doc`
 *  BEFORE calling this, so the published manifest can be read).
 *
 *  Same two sources and the same "root wins" order as
 *  `linkFixtureNodeModules`, applied inside the scope:
 *
 *  1. every entry of the workspace-root `node_modules/@takazudo`;
 *  2. gaps filled from **this package's** `node_modules/@takazudo`, but only
 *     for the `@takazudo/*` names in the PUBLISHED manifest's `dependencies` —
 *     exactly what a real `npm install @takazudo/zudo-doc` always provides.
 *     Under pnpm's strict layout a dependency declared only by
 *     `packages/zudo-doc/package.json` lives only here: `@takazudo/zudo-icons`
 *     is the load-bearing case (`dist/category-icons` imports
 *     `@takazudo/zudo-icons/validate` at config-bundle time, zudolab/zudo-doc#4920).
 *     Optional peers and dev-only scope members (e.g. the history server) are
 *     deliberately NOT gap-filled, so their absence stays exercised.
 *
 *  `omit` lists unscoped names (e.g. `"zdtp"`) left out of BOTH passes, so an
 *  omission case keeps the package genuinely unresolvable (#4009). */
function linkFixtureScopedPackages(scopeDir: string, omit: string[] = []): void {
  const wsScope = join(WORKSPACE_ROOT, "node_modules/@takazudo");
  const pkgScope = join(PKG_ROOT, "node_modules/@takazudo");

  for (const entry of readdirSync(wsScope)) {
    if (entry === "zudo-doc") continue;
    if (omit.includes(entry)) continue;
    symlinkSync(join(wsScope, entry), join(scopeDir, entry));
  }

  const manifest = JSON.parse(readFileSync(join(scopeDir, "zudo-doc/package.json"), "utf-8")) as {
    dependencies?: Record<string, string>;
  };
  for (const name of Object.keys(manifest.dependencies ?? {})) {
    if (!name.startsWith("@takazudo/")) continue;
    const entry = name.slice("@takazudo/".length);
    if (omit.includes(entry)) continue;
    // Root already provided it — keep the root copy (see "root wins" above).
    if (existsSync(join(scopeDir, entry))) continue;
    const source = join(pkgScope, entry);
    if (!existsSync(source)) {
      throw new Error(`published dependency ${name} is not installed in ${pkgScope} or the workspace root`);
    }
    symlinkSync(source, join(scopeDir, entry));
  }
}

/** Create a temporary copy of the fixture, set up node_modules + pages symlinks,
 *  and write an empty `.zfb/doc-history-meta.json` seed so zfb can resolve the
 *  `#doc-history-meta` import on the first run. Returns the temp dir path.
 *  `fixtureSrc` defaults to the single-locale `FIXTURE_SRC`; the HOME describe
 *  block below passes `FIXTURE_I18N_SRC` (symlink method, NOT `npm pack` — this
 *  stays cheap unlike the Case C `setupNoSrcFixture` helper) to exercise the
 *  `/[locale]` home route, which only exists when a locale is configured. */
function setupFixture(
  options: { emptyPages?: boolean; fixtureSrc?: string } = {},
): string {
  const dir = mkdtempSync(join(tmpdir(), "zudo-doc-route-proof-"));
  tempDirs.push(dir);
  const fixtureSrc = options.fixtureSrc ?? FIXTURE_SRC;

  // Copy committed fixture source (config, content, zfb.config.ts, tsconfig.json).
  cpSync(fixtureSrc, dir, { recursive: true });

  // node_modules: symlink to the workspace root so @takazudo/zudo-doc resolves.
  symlinkSync(join(WORKSPACE_ROOT, "node_modules"), join(dir, "node_modules"));

  // pages/: set up as directed by the caller.
  if (options.emptyPages) {
    // No-stub case: empty pages/ directory → all routes come from the injected plugin.
    mkdirSync(join(dir, "pages"));
  } else {
    // Precedence case: copy pages-stubs/ as pages/ so the 404 stub collides.
    cpSync(join(fixtureSrc, "pages-stubs"), join(dir, "pages"), { recursive: true });
  }

  // .zfb/doc-history-meta.json seed (required by #doc-history-meta import in the
  // bundler even when SKIP_DOC_HISTORY=1 disables all git calls).
  mkdirSync(join(dir, ".zfb"), { recursive: true });
  writeFileSync(join(dir, ".zfb/doc-history-meta.json"), "{}");

  return dir;
}

/** Run `zfb build` in the given directory, throwing on non-zero exit.
 *
 * Uses `./node_modules/.bin/zfb` (the workspace-local binary) rather than a
 * globally-installed `zfb`. The global binary (if present) may be an older
 * version that rejects `injectRoute` during builds. The nested published
 * package case passes the same local CLI's JS entry with `directNodeCli` so
 * the pnpm wrapper cannot add a hoisted NODE_PATH resolution fallback.
 */
function runZfbBuild(
  dir: string,
  outDir = "dist",
  zfbBin = "./node_modules/.bin/zfb",
  directNodeCli = false,
): string {
  const opts: ExecSyncOptions = {
    cwd: dir,
    env: {
      ...process.env,
      // A pnpm .bin wrapper sets NODE_PATH to its install's hoisted modules.
      // The nested published-package case invokes zfb's JS entry directly and
      // clears this fallback so imports resolve from the consumer's own tree.
      ...(directNodeCli ? { NODE_PATH: undefined } : {}),
      // Skip git-history calls — no git repo in the temp dir.
      SKIP_DOC_HISTORY: "1",
    },
    // Surface build errors in test output rather than hiding them.
    stdio: "pipe",
    encoding: "utf-8",
  };
  try {
    // Merge stderr into stdout (2>&1) so the returned string carries BOTH streams.
    // zfb emits the island-registry warning on a SUCCESSFUL build, so callers that
    // assert on build diagnostics (the docHistory registration case) need stderr
    // too — plain execSync would drop it on success. Existing callers ignore the
    // return value, so widening void→string is backward-compatible.
    const command = directNodeCli ? `"${process.execPath}" "${zfbBin}"` : `"${zfbBin}"`;
    return execSync(`${command} build --outdir ${outDir} 2>&1`, opts) as string;
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    throw new Error(
      `zfb build failed in ${dir}:\n${e.stdout ?? ""}\n${e.stderr ?? ""}\n${e.message ?? ""}`,
    );
  }
}

/** Literal markers that only zdtp's own lazy chunks carry (#4197 / #4201): the
 *  main payload's singleton symbol key and the DOM-tweaker chunk's overlay. */
const ZDTP_CHUNK_MARKERS = ["@takazudo/zdtp:singleton", "data-zdtp-dom-tweaker-overlay"] as const;

/** Relative paths of every file under `dist/` whose text contains any of
 *  `markers` — scans ALL emitted files, not only `islands*.js`, so a zdtp
 *  chunk emitted under any name is still caught. */
function findDistFilesContaining(dir: string, markers: readonly string[]): string[] {
  const distDir = join(dir, "dist");
  return (readdirSync(distDir, { recursive: true }) as string[]).filter((rel) => {
    const full = join(distDir, rel);
    try {
      const text = readFileSync(full, "utf-8");
      return markers.some((m) => text.includes(m));
    } catch {
      return false; // directory entry
    }
  });
}

/** Read a built HTML file from the dist/ output and return its content. */
function readBuiltHtml(dir: string, path: string): string {
  const fullPath = join(dir, "dist", path);
  if (!existsSync(fullPath)) {
    throw new Error(`Built HTML file not found: ${fullPath}`);
  }
  return readFileSync(fullPath, "utf-8");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function htmlAttrPattern(name: string, value: string): RegExp {
  const attr = escapeRegExp(name);
  const escapedValue = escapeRegExp(value);
  return new RegExp(
    `\\b${attr}=(?:"${escapedValue}"|'${escapedValue}'|${escapedValue})(?=[\\s>/])`,
  );
}

function expectHtmlAttr(html: string, name: string, value: string): void {
  expect(html).toMatch(htmlAttrPattern(name, value));
}

function countHtmlAttr(html: string, name: string, value: string): number {
  const pattern = htmlAttrPattern(name, value);
  return html.match(new RegExp(pattern.source, "g"))?.length ?? 0;
}

// ---------------------------------------------------------------------------
// Cleanup
// ---------------------------------------------------------------------------

afterAll(() => {
  for (const child of devServers) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
    }
  }
  for (const dir of tempDirs) {
    if (existsSync(dir)) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

function rewriteFixtureSettings(
  dir: string,
  replacements: ReadonlyArray<[string, string]>,
): void {
  const file = join(dir, "src/config/settings.ts");
  let source = readFileSync(file, "utf8");
  for (const [from, to] of replacements) {
    if (!source.includes(from)) throw new Error(`fixture setting not found: ${from}`);
    source = source.replace(from, to);
  }
  writeFileSync(file, source);
}

function expectGeneratedTextExcludesFiles(dir: string): void {
  for (const output of ["search-index.json", "llms.txt", "sitemap.xml"]) {
    const file = join(dir, "dist", output);
    if (existsSync(file)) expect(readFileSync(file, "utf8")).not.toContain("/files/");
  }
}

describe("asset viewer injected-route regression", () => {
  it("builds extension-bearing nested pages, keeps raw assets, and excludes configured files", { timeout: 180_000 }, () => {
    const dir = setupFixture({ emptyPages: true });
    rewriteFixtureSettings(dir, [
      ["assetViewer: false", "assetViewer: true"],
      ["assetViewerIndex: false", "assetViewerIndex: true"],
      ["assetViewerExclude: []", 'assetViewerExclude: ["skip/**"]'],
    ]);
    mkdirSync(join(dir, "public", "assets", "img"), { recursive: true });
    mkdirSync(join(dir, "public", "assets", "skip"), { recursive: true });
    writeFileSync(join(dir, "public", "assets", "a.js"), "const answer = 42;\n");
    writeFileSync(
      join(dir, "public", "assets", "img", "b.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"></svg>\n',
    );
    writeFileSync(join(dir, "public", "assets", "skip", "hidden.txt"), "hidden\n");

    runZfbBuild(dir);

    expect(existsSync(join(dir, "dist", "files", "a.js", "index.html"))).toBe(true);
    expect(existsSync(join(dir, "dist", "files", "img", "b.svg", "index.html"))).toBe(true);
    expect(existsSync(join(dir, "dist", "files", "index.html"))).toBe(true);
    const indexHtml = readBuiltHtml(dir, "files/index.html");
    expect(indexHtml).toContain("data-zd-asset-index-page");
    expectHtmlAttr(indexHtml, "href", "/files/a.js/");
    expectHtmlAttr(indexHtml, "href", "/files/img/b.svg/");
    expect(readBuiltHtml(dir, "files/a.js/index.html")).toContain("19 B");
    expect(existsSync(join(dir, "dist", "assets", "a.js"))).toBe(true);
    expect(existsSync(join(dir, "dist", "files", "skip", "hidden.txt", "index.html"))).toBe(false);
    expectGeneratedTextExcludesFiles(dir);
  });

  it("supports custom namespaces and asset-only routing under a non-root base", { timeout: 180_000 }, () => {
    const dir = setupFixture({ emptyPages: true });
    rewriteFixtureSettings(dir, [
      ['base: "/"', 'base: "/pj/x/"'],
      ["assetViewer: false", "assetViewer: true"],
      ['assetViewerDir: "assets"', 'assetViewerDir: "downloads"'],
      ['assetViewerRoutePrefix: "files"', 'assetViewerRoutePrefix: "browse"'],
      ["assetViewerIndex: false", "assetViewerIndex: true"],
      ["  packageOwnedRoutes: true", "  packageOwnedRoutes: false"],
    ]);
    mkdirSync(join(dir, "public", "downloads"), { recursive: true });
    writeFileSync(join(dir, "public", "downloads", "a.js"), "export default 1;\n");

    runZfbBuild(dir);

    expect(existsSync(join(dir, "dist", "browse", "a.js", "index.html"))).toBe(true);
    const html = readBuiltHtml(dir, "browse/index.html");
    expect(html).toMatch(/href=(?:"\/pj\/x\/browse\/a\.js\/"|\/pj\/x\/browse\/a\.js\/)/);
    expect(html).not.toContain("/pj/x/pj/x/");
    expect(existsSync(join(dir, "dist", "docs", "getting-started", "index.html"))).toBe(false);
  });

  it("accepts an empty asset directory without emitting viewer pages", { timeout: 180_000 }, () => {
    const dir = setupFixture({ emptyPages: true });
    rewriteFixtureSettings(dir, [["assetViewer: false", "assetViewer: true"]]);
    mkdirSync(join(dir, "public", "assets"), { recursive: true });

    runZfbBuild(dir);

    expect(existsSync(join(dir, "dist", "files"))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Case A — No-stub: injected routes own the URL (the mandatory case).
// ---------------------------------------------------------------------------

describe("localized error documents (#5004)", () => {
  // Use the public config entry, which merges translations. The low-level
  // preset fixtures intentionally omit their UI translation tables.
  function buildErrors(options: string, localized = true, stub?: string) {
    const dir = setupFixture({ emptyPages: true, fixtureSrc: localized ? FIXTURE_I18N_SRC : FIXTURE_SRC });
    writeFileSync(join(dir, "zfb.config.ts"), `
      import { defineConfig } from "zfb/config";
      import { zudoDoc } from "@takazudo/zudo-doc/config";
      import { settings } from "./src/config/settings";
      export default defineConfig(zudoDoc({
        ...settings, noindex: false,
        headerRightItems: [{ type: "component", component: "language-switcher" }],
        ${options}
      }));
    `);
    if (stub) {
      const file = join(dir, "pages", stub);
      mkdirSync(dirname(file), { recursive: true });
      const paths = stub.startsWith("[locale]/")
        ? 'export function paths() { return [{ params: { locale: "ja" } }]; }'
        : "";
      writeFileSync(file, paths +
        'export default function Custom() { return <html><body>HOST-ERROR</body></html>; }');
    }
    runZfbBuild(dir);
    return dir;
  }

  it.each(["swap", "none"])("forwards %s to one router on both error documents (#5012)", (fallback) => {
    const dir = buildErrors(`dynamicPageTransition: true, clientRouterFallback: "${fallback}"`);
    for (const file of ["404.html", "ja/404/index.html"]) {
      const html = readBuiltHtml(dir, file);
      const metas = html.match(/<meta\b[^>]*>/g) ?? [];
      const expectSingleMeta = (name: string, content: string) => {
        const matches = metas.filter((tag) => htmlAttrPattern("name", name).test(tag));
        expect(matches, file).toHaveLength(1);
        expectHtmlAttr(matches[0]!, "content", content);
      };
      expectSingleMeta("zfb-view-transitions-enabled", "true");
      expectSingleMeta("zfb-view-transitions-fallback", fallback);
      expectSingleMeta("zfb-preserve-html-attrs",
        "data-sidebar-hidden data-theme data-theme-pack style data-toc-hidden data-asset-details-hidden");
      expect(html.match(/document\.__zdChromeTransitionPolicy=true/g)).toHaveLength(1);
      expectHtmlAttr(html, "content", "noindex, nofollow");
    }
  });

  it("localizes a Japanese-only root fallback even when site indexing is enabled", () => {
    const dir = buildErrors('defaultLocale: "ja"', false);
    const html = readBuiltHtml(dir, "404.html");
    expect(html).toMatch(/<html[^>]*lang=["']?ja/);
    expect(html).toContain("<title>ページが見つかりません");
    expect(html).toContain("ページが見つかりませんでした。");
    expect(html).toContain("ホームに戻る");
    expectHtmlAttr(html.slice(html.indexOf("zd-not-found")), "href", "/");
    expectHtmlAttr(html, "content", "noindex, nofollow");
    expect(existsSync(join(dir, "dist/ja/404/index.html"))).toBe(false);
  });

  it.each([false, true])("renders reciprocal desktop and drawer links with a base, partial overrides and trailingSlash=%s", (trailingSlash) => {
    const dir = buildErrors(`base: "/manual/", trailingSlash: ${trailingSlash}, translations: { ja: { "notFound.message": "独自の案内" } }`);
    const root = readBuiltHtml(dir, "404.html");
    const ja = readBuiltHtml(dir, "ja/404/index.html");
    expect(root).toContain("<title>Page Not Found");
    expect(root).toContain("Page not found.");
    expect(root).toContain("Back to Home");
    expect(ja).toContain("<title>ページが見つかりません");
    expect(ja).toContain("独自の案内");
    expect(ja).toContain("ホームに戻る");
    expectHtmlAttr(ja, "content", "noindex, nofollow");
    expectHtmlAttr(ja.slice(ja.indexOf("zd-not-found")), "href", "/manual/ja/");
    expect(countHtmlAttr(root, "href", trailingSlash ? "/manual/ja/404/" : "/manual/ja/404")).toBe(2);
    if (!trailingSlash) expect(countHtmlAttr(root, "href", "/manual/ja/404/")).toBe(0);
    expect(countHtmlAttr(ja, "href", "/manual/404")).toBe(2);
    expect(countHtmlAttr(ja, "href", "/manual/404/")).toBe(0);
    expect(countHtmlAttr(ja, "data-current-locale", "ja")).toBe(2);
  });

  it.each([
    { stub: "ja/404.tsx", base: "/", trailingSlash: true },
    { stub: "ja/404/index.tsx", base: "/manual/", trailingSlash: false },
  ])("preserves concrete $stub and still generates the German error page", ({ stub, base, trailingSlash }) => {
    const dir = buildErrors(`
      base: "${base}", trailingSlash: ${trailingSlash},
      locales: { ...settings.locales, de: { label: "DE", dir: "src/content/docs-de" } },
    `, true, stub);
    expect(readBuiltHtml(dir, "ja/404/index.html")).toContain("HOST-ERROR");
    const de = readBuiltHtml(dir, "de/404/index.html");
    expect(de).toMatch(/<html[^>]*lang=["']?de/);
    expect(de).toContain("zd-not-found");
    const suffix = trailingSlash ? "/" : "";
    expect(countHtmlAttr(de, "href", `${base}ja/404${suffix}`)).toBe(2);
    // The default document is a file (404.html), even on directory-style sites.
    expect(countHtmlAttr(de, "href", `${base}404`)).toBe(2);
    expect(countHtmlAttr(de, "href", `${base}404/`)).toBe(0);
    expect(readBuiltHtml(dir, "404.html")).toContain("Page not found.");
    expect(readBuiltHtml(dir, "ja/docs/getting-started/index.html")).not.toContain("HOST-ERROR");
  });

  it("accepts a concrete host page for the only additional locale", () => {
    const dir = buildErrors("", true, "ja/404.tsx");
    expect(readBuiltHtml(dir, "ja/404/index.html")).toContain("HOST-ERROR");
    expect(readBuiltHtml(dir, "404.html")).toContain("Page not found.");
  });

  it("honors a locale route stub and falls back to English for untranslated keys", () => {
    const dir = buildErrors('defaultLocale: "fr"', true, "[locale]/404.tsx");
    expect(readBuiltHtml(dir, "ja/404/index.html")).toContain("HOST-ERROR");
    const root = readBuiltHtml(dir, "404.html");
    expect(root).toMatch(/<html[^>]*lang=["']?fr/);
    expect(root).toContain("<title>Page Not Found");
    expect(root).toContain("Page not found.");
    expect(root).toContain("Back to Home");
  });
});

describe("A2 no-stub: injected routes render correct HTML (packageOwnedRoutes:true, empty pages/)", () => {
  let fixtureDir: string;

  it("setup: fixture builds successfully with empty pages/", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    // Should not throw — failure message includes the build output.
    const buildOutput = runZfbBuild(fixtureDir);
    // Capture original bytes before teardown without altering the asserted HTML.
    // The destination is external to the linked package to avoid source-digest feedback.
    if (process.env.ZUDO_A2_CAPTURE_DIR) {
      const captureDir = resolve(process.env.ZUDO_A2_CAPTURE_DIR);
      mkdirSync(captureDir, { recursive: true });
      const pages = ["404.html", "docs/getting-started/index.html", "docs/getting-started/coverage/index.html"];
      const manifest = pages.map((page) => {
        const html = readBuiltHtml(fixtureDir, page);
        const name = page.replaceAll("/", "--");
        writeFileSync(join(captureDir, name), html);
        writeFileSync(join(captureDir, name + ".normalized.html"), normalizeHtml(html));
        return { page, bytes: Buffer.byteLength(html), sha256Html: sha256Html(html) };
      });
      writeFileSync(join(captureDir, "build.log"), buildOutput);
      writeFileSync(join(captureDir, "manifest.json"), JSON.stringify({
        sourceHead: execSync("git rev-parse HEAD", { cwd: WORKSPACE_ROOT, encoding: "utf8" }).trim(),
        pages: manifest,
      }, null, 2) + "\n");
    }
  });

  it("static: /404 HTML contains package-default 'Page Not Found' (not a stub)", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    // Package's 404 entrypoint (routes/404.tsx) renders this heading.
    expect(html).toContain("Page Not Found");
    // Must NOT contain the stub marker — stub is absent in the no-stub case.
    expect(html).not.toContain("STUB-WINS-UNIQUE-MARKER");
  });

  it("static: /404 HTML contains the site name from the route-context virtual module", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    // The chrome (_chrome.tsx) builds the <title> using composeMetaTitle(settings.siteName).
    // settings.siteName = "Route Injection Proof" → appears in <title>.
    expect(html).toContain("Route Injection Proof");
  });

  // #3931/#3933 — this fixture's settings.ts sets `sitemap: false`, so
  // `/sitemap.xml` is no longer injected at all (deriveRoutes() gates the
  // push on `settings.sitemap === true`). A disabled sitemap is absent
  // rather than a served-but-empty `<urlset>`. `setupFixture()` copies into a
  // fresh `mkdtemp` dir per run, so no stale artifact from a prior build can
  // mask this.
  it("static: dist/sitemap.xml does not exist when settings.sitemap is false", () => {
    expect(existsSync(join(fixtureDir, "dist", "sitemap.xml"))).toBe(false);
  });

  it("dynamic: /docs/getting-started/ HTML contains the MDX page title", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // The docs-slug.tsx route enumerates the 'docs' collection via paths()
    // and renders through renderDocPage → the page title appears in the output.
    expect(html).toContain("Getting Started");
  });

  it("dynamic: /docs/getting-started/ HTML contains the MDX content body", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // The MDX source includes this phrase; renderDocPage renders it into the HTML.
    expect(html).toContain("injected-route-render-proof");
  });

  it("highlight: a native fenced block emits semantic class HTML without fixed colors", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    const highlightedBlock =
      html.match(
        /<pre\b[^>]*\bclass=(?:"hi-root"|'hi-root'|hi-root)(?=[\s>])[^>]*>[\s\S]*?<\/pre>/,
      )?.[0] ?? "";
    expect(highlightedBlock).not.toBe("");
    expect(highlightedBlock).toMatch(/<pre\b[^>]*><code\b[^>]*>/);
    expectHtmlAttr(highlightedBlock, "class", "hi-kw");
    expectHtmlAttr(highlightedBlock, "class", "hi-var");
    expect(highlightedBlock).not.toContain("syntect-dual");
    expect(highlightedBlock).not.toContain("--shiki-light");
    expect(highlightedBlock).not.toMatch(/\bstyle=/);
  });

  // #3179 — Case A2 fixture growth: `getting-started/coverage.mdx` is a
  // second content file in the same fixture, exercising constructs
  // `getting-started/index.mdx` never touched — hierarchical heading-ID
  // collisions, a GFM task list, a GFM footnote, and both directive shapes
  // (container + text). Standing coverage so a future zfb bump can't
  // silently regress any of these. All four tests read the same
  // `fixtureDir` built by the "setup" test above — no extra build needed.
  it("coverage: /docs/getting-started/coverage/ HTML gives colliding heading texts distinct hierarchical ids", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/coverage/index.html");
    // "Overview" appears three times (h2, h4, h3) and "Details" twice (h3, h2)
    // at different nesting depths; headingIds: { strategy: "hierarchical" }
    // (pinned in the preset) must still give every one of them a distinct,
    // ancestor-prefixed id rather than falling back to a `-1`/`-2` dedup
    // counter (which would mean the allocator treated them as flat collisions).
    const ids = [
      "overview",
      "overview-details",
      "overview-details-overview",
      "overview-configuration",
      "details",
      "details-overview",
    ];
    for (const id of ids) {
      expectHtmlAttr(html, "id", id);
    }
    expect(html).not.toContain("id=overview-1");
    expect(html).not.toContain("id=details-1");
  });

  it("coverage: /docs/getting-started/coverage/ HTML renders a GFM task list with checked + unchecked checkboxes", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/coverage/index.html");
    const checkboxes =
      html
        .match(/<input\b[^>]*>/g)
        ?.filter((tag) => /\btype=(?:"checkbox"|'checkbox'|checkbox)(?=[\s>/])/.test(tag)) ?? [];
    expect(checkboxes).toHaveLength(2);
    expect(checkboxes.some((tag) => /\bchecked\b/.test(tag))).toBe(true);
    expect(checkboxes.some((tag) => !/\bchecked\b/.test(tag))).toBe(true);
  });

  it("coverage: /docs/getting-started/coverage/ HTML renders a GFM footnote (reference + definition)", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/coverage/index.html");
    expect(html).toContain("data-footnote-ref");
    expectHtmlAttr(html, "href", "#user-content-fn-coverage-note");
    expectHtmlAttr(html, "id", "user-content-fn-coverage-note");
    expect(html).toContain("data-footnote-backref");
  });

  it("coverage: /docs/getting-started/coverage/ HTML renders both directive shapes (container admonition + inline text directive)", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/coverage/index.html");
    // Container: `:::note` resolves through the canonical seven
    // (`defaultDirectiveVocabulary`) to the real Admonition component.
    expectHtmlAttr(html, "data-admonition", "note");
    expect(html).toContain("<p class=admonition-title>Note</p>");
    // Text: `:hl[…]` resolves to a plain `<mark>` intrinsic element
    // (directiveVocabulary's `hl: { component: "mark", kind: "text" }`) —
    // no component wiring needed, and it renders inline (not a block).
    expect(html).toContain("<mark>highlighted inline text</mark>");
  });

  // CB #2501 baseline: `settings.chromeBindingsModule` is unset in this
  // fixture, so `buildFrontmatterPreviewEntries` stays at its package-default
  // `() => []` stub and the FrontmatterPreview table stays absent — the
  // un-stranding only happens when the setting is explicitly configured (see
  // the "CB chrome-bindings" describe block below).
  it("bindings (baseline): /docs/getting-started/ HTML has NO FrontmatterPreview table when chromeBindingsModule is unset", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).not.toMatch(htmlAttrPattern("data-testid", "frontmatter-preview"));
  });

  // #2406 / #2401(c): the package-default BodyEndIslands replaces the old no-op
  // BodyEndIslandsStub. The route-injection fixture ships aiAssistant /
  // imageEnlarge / mermaid OFF, so NO island marker (and no AI-assistant
  // landmark) must reach the SSG output — the feature-off gating end-to-end.
  it("body-end islands: /404 HTML has NO island markers when the flags are off", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    expect(html).not.toContain("data-zfb-island-skip-ssr");
    expect(html).not.toContain('data-zfb-island-skip-ssr="AiChatModal"');
    expect(html).not.toContain('data-zfb-island-skip-ssr="ImageEnlarge"');
    expect(html).not.toContain('data-zfb-island-skip-ssr="MermaidEnlarge"');
    expect(html).not.toContain("AI Assistant");
  });

  // #4201: this fixture ships designTokenPanel OFF while @takazudo/zdtp IS
  // installed (workspace node_modules) — the preset's zdtp-loader virtual
  // module must keep every zdtp lazy chunk out of the artifact. (The packed
  // OPT-ZDTP case proves the same shadowing from a real node_modules install:
  // without it, `dist/zdtp-loader.js`'s static re-export fails to resolve.)
  it("zdtp-off: no emitted file carries a zdtp chunk marker when designTokenPanel is off", () => {
    expect(findDistFilesContaining(fixtureDir, ZDTP_CHUNK_MARKERS)).toEqual([]);
  });

  // ---------------------------------------------------------------------------
  // PKGWIRE #2425 — byte-parity: stub-defaults path renders byte-identically.
  // ---------------------------------------------------------------------------
  // Locks normalized-HTML SHA-256 fingerprints for the package-owned route path
  // where `createChrome(context)` is called with stub-default `hostBindings`
  // (i.e. no host overrides). These hashes guard against accidental regressions
  // in FACTORIES #2424 or later refactors: any change to rendered output must
  // produce a visible hash diff and be deliberately reviewed before updating.
  //
  // normalization: content-hashed asset filenames are replaced with stable
  // placeholders (matching scripts/parity-html-normalize.mjs) so the fingerprint survives
  // refactors that only change build hashes.
  //
  // To update: run `vitest run --update-snapshots`, inspect the diff, and
  // confirm the output delta is intentional before committing.
  //
  // 2026-07-18 re-baseline (zudolab/zudo-doc#2911): old-vs-new normalized-HTML
  // diff confirmed every changed byte traces to already-merged, intentional
  // output changes since the prior baseline (set at 27d95e578, compat-cleanup) —
  //   - `<html data-theme-pack=default>` + the inlined FOUC-safe theme-pack
  //     bootstrap `<script>` in `<head>` (theme-packs runtime switching engine,
  //     #2822, base/theme-feature-core)
  //   - `data-footer`, `data-doc-description`, `data-doc-pager` stable data-*
  //     DOM hooks (#2873, base/theme-pack-hooks)
  //   - `data-zd-mobile-sidebar` stable DOM hook on the mobile sidebar aside
  //     (#2887, base/theme-nav-fonts chrome font seam + mobile hooks)
  //   - the stateDiagram `;`→newline mermaid-init fix + its explanatory
  //     comment (#2909, this epic's Wave-1 mermaid-semicolon-fix)
  // No other bytes changed. See sub-issue #2911 for the full diff.
  //
  // 2026-07-21 re-baseline (zudolab/zudo-doc#3039, nightly exam failure): the
  // prior baseline (b1eea45) was rebuilt in a worktree and its normalized HTML
  // diffed byte-for-byte against HEAD. That old build still reproduced the old
  // hashes exactly, so the delta below is the complete and only change —
  //   - the accent hover/focus pass over non-active header nav —
  //     `hover:text-accent` / `focus:text-accent` / `focus-visible:text-accent`
  //     (#3011, #3020, #3023) — reaching this HTML from two distinct sources:
  //       * `src/header/header.tsx`, which SSR-renders the overflow ("···")
  //         toggle unconditionally (this fixture has `headerNav: []`, so the
  //         button is present-but-hidden rather than absent) — its class
  //         string is static markup here, not script output
  //       * `src/header/nav-overflow-script.ts`, whose inlined source carries
  //         the top-level nav link classList swap and the dropdown-child
  //         `className` strings
  //   - in that script, the overflow dropdown child's resting colour moving
  //     `text-muted` → `text-fg` (and its `hover:text-fg` →
  //     `hover:text-accent`) (#3020)
  //   - `border-b border-fg pb-vsp-xs` on the doc-title `<h1>`
  //     (`src/doc-content-header/index.tsx`) — the title rule is now kept when
  //     meta is absent, which is exactly this fixture's shape
  //     (SKIP_DOC_HISTORY=1, no meta), so it newly renders here (#3025)
  // All of it traces to already-merged, intentional PRs; no unattributed bytes,
  // no lost chrome. Only /docs/getting-started/ carries the `<h1>` delta; the
  // header-nav deltas hit both pages. Note the sidebar-hover PR (#3010) is NOT
  // in this list — its markup does not reach either fixture page.
  //
  // 2026-07-22 re-baseline (zudolab/zudo-doc#3074, nightly exam failure): the
  // prior baseline (5e46831d4) was rebuilt in a worktree and its normalized
  // HTML diffed byte-for-byte against HEAD. That old build still reproduced
  // the old hashes exactly, so the delta below is the complete and only
  // change — a single line in both pages' inlined FOUC theme-pack bootstrap
  // `<script>`, the `packs` object literal built from each pack's
  // `meta.json` `{slug: version}` (`src/theme/theme-pack-provider.tsx:64`):
  //   - 10 new Theme Batch 5 packs added to the object — academia, bauhaus,
  //     blueprint, botanica, eink, riso, sakura, scandi, tidepool, timberline,
  //     each at `1.0.0` (#3072)
  //   - existing-pack version bumps (cache-busting `?v=` contract; content
  //     unchanged for these pages, only the version string moves):
  //       * `brutalist` 1.0.1 → 1.0.2 (#3038) → 1.0.3 (#3046)
  //       * `foundry`, `hearth`, `observatory`, `sumi` 1.0.1 → 1.0.2 (#3038)
  //       * `washi` 1.0.1 → 1.0.2 (#3038) → 1.0.3 (part of the same #3038
  //         merge that also bumped washi 1.0.1→1.0.2 for the h1-seal fix)
  // All of it traces to already-merged, intentional PRs; no unattributed
  // bytes. See sub-issue #3074 for the full diff.
  //
  // 2026-07-31 re-baseline (zudolab/zudo-doc#3140, nightly exam failure): the
  // prior baseline (4fd642c3b) was rebuilt in a worktree and its normalized
  // HTML diffed byte-for-byte against HEAD (512efe094). That old build still
  // reproduced the old hashes exactly, so the delta below is the complete and
  // only change — a single purely-additive 14-line insertion, byte-identical
  // on both pages, in the inlined FOUC theme-pack bootstrap `<script>`, with
  // zero removals anywhere:
  //   - a new `zfb:before-swap` listener that pre-injects a matching pack
  //     `<link>` into the incoming document's `<head>`, so zfb's href-match
  //     persistence keeps the live, already-loaded stylesheet instead of
  //     dropping it — killing the flash of the default look on SPA soft
  //     navigation (`src/theme/theme-pack-provider.tsx`,
  //     `buildThemePackBootstrap`)
  //   - the interpolated event-name literal `"zfb:before-swap"` in that
  //     listener's first line, from the new `BEFORE_SWAP_EVENT` symbol
  //     (`src/transitions/page-events.ts`)
  // Both spans come from one commit, `da3c9d9a5` (#3139, refs #3136/#3137).
  // The existing `zfb:after-swap` handler is unchanged and remains as
  // fallback/cleanup; that commit's only other edits to the provider are
  // comment blocks and an import, neither of which is emitted — which is why
  // the rendered diff shows additions and no removals.
  //
  // Notable negative: the engine moved `@takazudo/zfb` 0.1.0-next.90 → 1.0.0
  // across this range (9 published releases) and contributed ZERO bytes.
  // Every shipped JS file in `@takazudo/zfb` and `@takazudo/zfb-runtime` is
  // byte-identical across the bump — only `.d.ts` files and the Rust binary
  // moved — and `zfb:before-swap`, `event.newDocument`, and the head-swap
  // href-match persistence rule all already existed at the baseline pin, so
  // the fix above used a capability that was already there rather than one
  // that arrived with 1.0.0. `1.0.0` itself was a version-number event:
  // three docs/chore commits, no engine behaviour change.
  //
  // All of it traces to already-merged, intentional PRs; no unattributed bytes.
  //
  // 2026-08-02 re-baseline (zudolab/zudo-doc#3188, epic #3174 "Theme Pack
  // Polish"): the prior baseline (00873483a) was rebuilt in a worktree and its
  // normalized HTML diffed byte-for-byte against HEAD. Both pages are
  // byte-identical to the old build except for 14 pack version strings in the
  // `packs` object literal of the inlined FOUC theme-pack bootstrap `<script>`
  // (`src/theme/theme-pack-provider.tsx`, `{slug: version}` from each pack's
  // `meta.json`) — the cache-busting `?v=` contract. Pure digit swaps: both
  // files are the same byte length before and after, with zero additions and
  // zero removals anywhere else in either page.
  //   - `academia` 1.0.0 → 1.0.1 (#3175 — low-opacity rest-state link
  //     underline + `pre.hi-root` 0.85rem → 0.9rem)
  //   - the 13 packs carrying `background-attachment: fixed` decorative
  //     layers, each bumped one patch for the catalog-wide
  //     `@media (pointer: coarse) { … background-attachment: scroll }`
  //     fallback (#3177, refs #3070): `blueprint` 1.0.0→1.0.1,
  //     `broadsheet` 1.0.1→1.0.2, `drift` 1.0.1→1.0.2, `fjord` 1.0.1→1.0.2,
  //     `hearth` 1.0.2→1.0.3, `hollow` 1.0.1→1.0.2, `matcha` 1.0.1→1.0.2,
  //     `nocturne` 1.0.1→1.0.2, `observatory` 1.0.2→1.0.3, `onyx` 1.0.2→1.0.3,
  //     `sakura` 1.0.0→1.0.1, `sumi` 1.0.2→1.0.3, `timberline` 1.0.0→1.0.1
  // Neither pack's CSS *content* reaches these two fixture pages — only the
  // version string does — so the whole delta is the version literal itself.
  //
  // Notable negative: this epic also extended the theme-pack validator to
  // accept top-level `@media` blocks (#3176). That is build-time validation
  // only and contributes ZERO bytes to either page.
  //
  // Caveat for the next re-baseliner: `dist/` is gitignored here, so a
  // `git stash`-based "does the clean tree still fail?" check is NOT a valid
  // baseline — the stash leaves the rebuilt `dist/theme-packs/` in place and
  // the old source reads the NEW pack versions, producing a third hash that
  // matches neither baseline. Rebuild the prior pin in a separate worktree
  // (as this entry and the three above did) instead.
  //
  // All of it traces to already-merged, intentional PRs; no unattributed bytes.
  //
  // 2026-08-02 re-baseline (zudolab/zudo-doc#3179, A2 fixture-coverage growth):
  // a second content file, `src/content/docs/getting-started/coverage.mdx`,
  // was added to the fixture (see the "coverage:" tests above) to give the
  // hierarchical heading-ID allocator, GFM task lists, GFM footnotes, and
  // both directive shapes standing build coverage. Two of the three parity
  // hashes below move as a direct, fully-accounted-for consequence:
  //
  //   - `/404.html` is UNCHANGED — confirmed byte-for-byte against a clean
  //     rebuild of the prior fixture state (pre-#3179 zfb.config.ts, no
  //     coverage.mdx) in a separate scratch directory, per the
  //     `dist/`-is-gitignored caveat below (NOT a `git stash` check). 404 is
  //     nav-isolated (`routes/404.tsx` sets `hideSidebar`/`sidebarOverride`),
  //     so a new sibling doc page cannot reach it, and doesn't.
  //   - `/docs/getting-started/index.html` MOVES, purely from the sidebar/
  //     pager now having a second page in the "Getting Started" category:
  //       * the `SidebarTree` island's `data-props` JSON gains a `children`
  //         array entry for `getting-started/coverage`
  //       * the "Getting Started" sidebar row, previously a childless leaf
  //         link, gains the collapse/expand toggle button + a nested
  //         one-item children list (category-with-children markup instead
  //         of category-without-children markup)
  //       * the doc-pager's `nav.next` slot, previously an empty `<div></div>`,
  //         now renders a real link to the new Coverage page
  //     No other bytes changed — confirmed by diffing this file's HTML
  //     against the same clean rebuild used for the `/404.html` check above.
  //   - A brand-new third hash, `/docs/getting-started/coverage/index.html`,
  //     is added below (see the next `it`) for the new page itself.
  //
  // All of it traces to this one intentional, self-contained change; no
  // unattributed bytes.
  //
  // 2026-08-02 re-baseline (zudolab/zudo-doc#3185, PR #3199, epic #3184
  // "Favicon Set"): the prior baseline (a rebuild of the pre-#3185 source
  // tree in a separate worktree) reproduced the old hashes exactly, so the
  // delta below is the complete and only change — a single purely-additive
  // one-line `<link rel="icon" type="image/svg+xml" href="...">` insertion,
  // placed FIRST in the favicon set ahead of the existing `.ico`/`.png`
  // entries, byte-identical across all three fixture pages, with zero
  // removals anywhere (`packages/zudo-doc/src/head-with-defaults/index.tsx`).
  // Confirmed against a `pnpm build` of the showcase: exactly four
  // `rel="icon"` links per page, the new svg entry first with a
  // base-prefixed href. Direct precedent: the #3140 entry above was itself a
  // purely-additive head-`<link>` insertion.
  //
  // All of it traces to this one intentional, self-contained change; no
  // unattributed bytes.
  //
  // 2026-08-06 re-baseline (zudolab/zudo-doc#3277, nightly "zudo-doc Slow
  // Tests" red since 2026-08-03): the prior baseline (368907ac6) was rebuilt
  // in a separate worktree and its normalized HTML byte-diffed against this
  // epic base's HEAD (ca39ea1b6, zfb 1.1.0 → 2.1.0 across the range). Every
  // changed byte traces to exactly two already-merged, intentional PRs — a
  // char-level diff confirmed the common prefix/suffix around each delta is
  // byte-identical, and the changed spans themselves are byte-identical
  // across all three pages (modulo the one coverage-only insertion below):
  //
  //   - `zd-toc-col` class added to the default-TOC wrapper `<div>`
  //     (`src/toc/...`, desktop TOC visibility toggle, #3254/epic #3252,
  //     commit 3f8511968) — a single `"zd-toc-col "` (11-byte) prefix
  //     insertion, present ONLY on `/docs/getting-started/coverage/` (the
  //     sole fixture page with a TOC); the other two pages are untouched by
  //     this change.
  //   - `CODE_BLOCK_ENHANCER_SCRIPT` (`code-syntax/code-block-enhancer-script.ts`)
  //     rewritten for the wrap-lines-toggle persistence feature (PR #3270:
  //     commit ae0b1db5d "remember the code-block wrap-lines toggle" +
  //     commit 912ee0294 "don't cache a hidden block's overflow as 'fits'")
  //     — the inlined script is byte-identical old-vs-old and new-vs-new
  //     across all three pages (it's unconditional on every page), growing
  //     5338 → 8288 chars (+2950 bytes) per page.
  //
  // Net per-page byte deltas confirm the accounting exactly: /404.html and
  // /docs/getting-started/ both grew by precisely 2950 bytes (script only);
  // /docs/getting-started/coverage/ grew by precisely 2961 bytes (script +
  // the 11-byte toc class). No other bytes moved on any page.
  //
  // Notable negative: zfb 1.1.0 → 2.1.0 across this range contributed ZERO
  // bytes to any of the three pages — this also closes the "not yet proven
  // neutral for the coverage page's engine-rendered GFM constructs" caveat
  // the #3179 entry above left open; the coverage page's heading-IDs, task
  // list, footnote, and directive output are all unchanged by the engine
  // bump.
  //
  // All of it traces to already-merged, intentional PRs; no unattributed
  // bytes.
  //
  // 2026-08-18 re-baseline (zudolab/zudo-doc#3401, epic #3394 wave-1 → base
  // merge): pre-epic HEAD (3902f7f0) rebuilt in a scratch worktree and
  // byte-diffed against this epic base's HEAD via the same
  // `parity-html-normalize.mjs` helper this test uses. All three pages grew
  // by IDENTICALLY 2040 bytes (no page-specific delta, unlike the #3277
  // entry's TOC-only +11 bytes) and every changed line traces to exactly two
  // already-merged, intentional wave-1 PRs:
  //
  //   - `zudolab/zudo-doc#3399` (theme-pack no-FOUC bootstrap rewrite,
  //     `theme/theme-pack-provider.tsx`): adds the anti-FOUC latch
  //     `<style>html[data-zd-theme-pack-loading] body{visibility:hidden}</style>`
  //     immediately before the bootstrap `<script>`, and replaces the old
  //     `document.write('<link ...>')` insertion with
  //     `createElement`/`head.appendChild` plus a `LOADING_ATTR`/`WATCHDOG`
  //     latch-release dance — present verbatim on every page (unconditional,
  //     not gated on `themePack`).
  //   - `zudolab/zudo-doc#3398` (explicit current-route input,
  //     `header/nav-overflow-script.ts`): replaces the inlined
  //     `isUnderPath`/raw `location.pathname` walk with a `getCurrentPath()`
  //     override read plus `pathMatchesNavPath`/`computeActiveNavPath`
  //     embedded verbatim from `nav-active.ts`, so the client script's
  //     longest-match walk can't drift from the SSR header's own
  //     `computeActiveNavPath` call — also unconditional, present on every
  //     page.
  //
  // Both scripts are page-independent boilerplate emitted on every SSG page,
  // which is exactly why all three otherwise-unrelated fixture pages moved by
  // the same byte count. No other wave-1 sub-issue (category-meta-fs #3397 —
  // this fixture has no `_category_.json` so `loadCategoryMeta` is an empty
  // map either way; dtp-virtual-seam #3396 — `designTokenPanel` stays `false`
  // in this fixture, so the DTP island markup is absent both before and
  // after; site-schema subpath/active-nav-input plumbing — pure refactors of
  // code this fixture's build doesn't exercise differently) touched a single
  // byte of these three pages.
  //
  // All of it traces to already-merged, intentional PRs; no unattributed
  // bytes.

  // 2026-08-18 re-baseline (Deps And Fixes epic, zudolab/zudo-doc#3410):
  // two independent deltas, both verified by building this fixture fresh at
  // the epic anchor (main @ 275b55729) and at the merged epic base, diffing
  // the normalized HTML of all three pages:
  //   - Pre-existing main-side drift: 85aee0625 (#3408, merged as PR #3409)
  //     consolidated the current-route override into CURRENT_PATH_SCRIPT_PRELUDE,
  //     changing the embedded nav-overflow / version-switcher / language-switcher
  //     script text on every SSG page AFTER the 54f4e55ea re-baseline — these
  //     three snapshots were red on main from 275b55729 onward (that agent-fix
  //     session did not run test:slow, and no CI/b4push tier runs it).
  //   - This epic: #3413 (theme-pack anti-FOUC latch readyState guard) adds
  //     `var shouldLatch=document.readyState==="loading"` and gates the
  //     LOADING_ATTR set + watchdog setTimeout on it — the ONLY anchor→base
  //     delta on all three pages (identical bytes per page). The zfb 2.6.0
  //     bump (#3411) contributed ZERO bytes (emitRenderArtifacts is flag-off
  //     inert; no sentinel leakage), and #3412's frozen SEARCH_WIDGET_SCRIPT
  //     contributed ZERO bytes because this fixture never embeds it (see the
  //     2026-08-18 wave1-esbuild-emit entry below for why "byte-identical by
  //     design" was the wrong framing for that claim).
  // GOTCHA re-learned during attribution: this fixture builds against the
  // workspace package's dist/ via the node_modules symlink, and the ensure
  // guard checks existence, not freshness (#3053) — a stale dist/ in the tree
  // that runs this suite silently tests OLD compiled code. Run
  // `pnpm build:workspace` before trusting these hashes.

  // 2026-08-18 re-baseline check (Widget Gen Hardening epic #3429, sub #3430):
  // switched scripts/gen-search-widget-script.mjs from `ts.transpileModule()`
  // to esbuild's `transformSync()` (zudolab/zudo-doc#3422) — a real change to
  // SEARCH_WIDGET_SCRIPT's frozen bytes, confirmed by the pinned CSP hash in
  // `src/search-widget-script/__tests__/index.test.ts` moving from
  // `sha256-+5B4Vd+U+da3+BnCkNPUykM/fhmKrp1vv/H9rtLotp8=` to
  // `sha256-tsOQwdl7im/ak4CiaOz+qHmK65mbUf6u93iFf0csoG0=`. All three hashes
  // below are UNCHANGED by that switch and needed no re-pin — this
  // route-injection fixture's `src/config/settings.ts` never wires a
  // `SearchWidget` binding through `chromeBindingsModule`, so `<site-search>`
  // and its embedded script never appear in any of the three fixture pages;
  // confirmed by running the targeted A2 no-stub subset after
  // `pnpm build:workspace` and observing all four tests green with no diff.
  //
  // This is also the correction promised by the entry directly above (and by
  // zudolab/zudo-doc#3422 itself): the prior "#3412's frozen
  // SEARCH_WIDGET_SCRIPT is byte-identical to the previous runtime-composed
  // text by design" claim was never true — `ts.transpileModule()`'s CommonJS
  // emit was never proven byte-identical to the pre-#3412 esbuild-compiled
  // live-binding embedding it replaced (different tool, different transpile
  // pass). The claim happened to cost nothing here only because this
  // particular fixture never embeds SEARCH_WIDGET_SCRIPT at all — not because
  // the two emits actually matched.
  //
  // All of it traces to this one intentional, self-contained toolchain
  // change; no unattributed bytes.

  // 2026-08-19 re-baseline (Drawer Refresh epic, zudolab/zudo-doc#3525, wave-3
  // confirm sub #3532): all three pages moved by a page-independent delta —
  // the same shape as the #3401 entry above. Root cause: #3530 (nested-island
  // props-refresh at the before-swap seam) adds a new module
  // `transitions/nested-island-props-refresh.ts` and wires it in from
  // `sidebar-toggle-island/index.tsx` (`ensureNestedIslandPropsRefresh()`,
  // called at module scope). That island ships inside this fixture's bundled
  // islands chunk (confirmed by grepping a fresh build's
  // `assets/islands-<hash>.js` for `SidebarToggle`), so the source change
  // shifts the chunk's content hash — and therefore the hashed filename string
  // (`assets/islands-<hash>.js`) embedded verbatim in every SSG page,
  // unconditional and page-independent, exactly like the #3401 script-text
  // deltas above. `header.tsx`/`transitions/index.ts`/`eject/index.ts` deltas
  // in this same epic (#3530's re-exported barrel entry + comment updates)
  // are comment/type-only and contribute no bytes. The sibling sub #3531 (new
  // e2e spec `smoke-mobile-drawer-section-swap.spec.ts`) touches only test
  // code and is likewise inert here.
  //
  // All of it traces to this one intentional, already-merged epic change; no
  // unattributed bytes.

  // 2026-08-20 (same epic, review fix — NO re-baseline needed): `applyProps`
  // in `transitions/nested-island-props-refresh.ts` now also sets
  // `data-zfb-island-remount` (the in-flight-import race fix), and
  // `sidebar-toggle-island/index.tsx` imports the ensure helper through the
  // transitions barrel instead of the deep path. A fresh run confirmed the
  // three hashes below are unmoved: the changed bytes live INSIDE the islands
  // chunk, and `parity-html-normalize.mjs` replaces hashed asset filenames
  // with stable placeholders, so chunk-content changes are inert here. (That
  // also means the entry above's "shifts the hashed filename embedded in
  // every page" mechanism cannot be what moved these hashes on 2026-08-19 —
  // the movement must have come from other non-normalized bytes of the same
  // epic change.)

  // 2026-08-20 re-baseline (Nav Overflow Literal epic zudolab/zudo-doc#3533,
  // motivated by #3502; confirm sub #3536) — NOT attributable to this epic's
  // changes. The Wave 1
  // sub (#3534) recorded the frozen `NAV_OVERFLOW_SCRIPT` literal as
  // byte-identical to the old module-eval text (old and new both 12390 bytes,
  // sha256 `9569d4127510607e8b69b8c0e3e22027eee443bbda3ff0e097de41cdf183dbd7`),
  // so a freeze-caused move was already implausible. This confirm sub verified
  // that directly: building the fixture at the pre-epic commit (`f247b6d0`,
  // the merged-base tip right after the Drawer Refresh epic landed) and at
  // this epic's HEAD produced byte-identical normalized HTML for all three
  // pages — ruling out #3534/#3535 entirely.
  //
  // The actual root cause predates this epic and even predates the Drawer
  // Refresh review-fix commit above: building the fixture at `d76231d4` itself
  // — the exact commit that pinned the hashes below (`22bb416f…` /
  // `b0e72a15…` / `e1bb7893…`, Drawer Refresh epic #3525, confirm sub #3532)
  // — with an otherwise-identical toolchain (same `@takazudo/zfb@2.7.1`, same
  // lockfile) reproducibly yields the NEW hashes below, never the committed
  // ones. So `d76231d4`'s committed baseline was never reproducible from a
  // clean build at the moment it was written — most likely computed against a
  // stale/dirty `dist/` rather than a fresh `pnpm build:workspace`. NOTE the
  // unresolved tension with the review-fix entry above, which recorded "a
  // fresh run confirmed the three hashes below are unmoved" for the OLD
  // values: both claims cannot hold, so either that run's `dist/` was itself
  // stale in the same way, or a live cross-environment non-determinism
  // remains undiagnosed — if these hashes move again on an unrelated PR,
  // treat THAT as the working hypothesis rather than re-baselining a third
  // time on prose. This is a
  // pre-existing gap in the merged base, exactly the class of drift this
  // confirm sub exists to catch (the slow lane doesn't gate PRs on its own).
  // Re-baselining here to the values every clean build actually produces; no
  // unattributed bytes.

  // 2026-08-22 re-baseline (Note Tray epic zudolab/zudo-doc#3620): the new
  // document date line intentionally changes package-owned doc-header markup.

  // 2026-08-30 re-baseline (Nav Padding And Blog Demo Notice epic
  // zudolab/zudo-doc#3731, sub #3732): replacing the sidebar tree's hardcoded
  // `pr-[4px]` with responsive `pr-hsp-xs lg:pr-hsp-sm` intentionally changes
  // the package-owned sidebar markup on both docs pages. The homepage-only
  // site-tree-nav row padding does not appear in these docs-page fixtures.
  // `/404.html` remains unchanged at `5513e16e…`, confirming the movement is
  // limited to pages that render the sidebar tree.

  // 2026-08-31 re-baseline (Header Overflow Active State epic #3772, sub
  // #3773; supersedes #3758): all three pages move through the same two
  // unconditional, page-independent header deltas. First, the frozen
  // `NAV_OVERFLOW_SCRIPT` literal now transfers active styling to the More
  // toggle and `aria-current="page"` to exactly one collapsed clone, then
  // clears that state on every responsive recomputation. Second,
  // `data-nav-more-toggle` composes its existing muted/hover/focus color tokens
  // from `NAV_MORE_INACTIVE`; that preserves the token set but reorders those
  // static class-attribute bytes. The branch changes no other rendered path,
  // and asset-filename normalization excludes bundle-hash noise. No
  // unattributed bytes.

  // 2026-08-31 re-baseline (Multi-locale Selection epic #3798, integration
  // sub #3805): all three pages intentionally move with the language-switcher
  // contract. The fixture enables i18n, so each page replaces the former
  // two-locale links and embedded re-wire script with the accessible disclosure
  // markup plus its delegated click/outside-click/Escape handling. The same
  // runtime is emitted on every fixture page; asset-filename normalization
  // excludes bundle-hash noise. The surrounding semantic assertions remain
  // green and no unrelated output changed.

  // 2026-09-02 re-baseline (Issue Batch 0902 epic #3886, title-wrap sub
  // #3887): both docs pages intentionally gain `break-words` on the
  // package-owned DocContentHeader h1 so long unbroken titles wrap instead of
  // widening the viewport. `/404.html` does not render that header and remains
  // unchanged. Asset-filename normalization excludes bundle-hash noise; no
  // unrelated bytes moved.

  // 2026-09-04 re-baseline (zudolab/zudo-doc#3950, cross-origin nav
  // active-state): all three pages move together because the only shipped
  // bytes that changed are NAV_OVERFLOW_SCRIPT's, and that script is inlined
  // verbatim into every page. `navPathname` now returns "" for a cross-origin
  // href, so an external `headerNav` entry can no longer collapse to "/" and
  // steal the highlight on the site's own root route.
  //
  // Scope proof — the PR's whole changed-file set is:
  //   scripts/gen-nav-overflow-script.mjs        (the script's template)
  //   src/header/nav-overflow-generated-script.ts (its frozen literal)
  //   src/header/__tests__/*                      (not shipped)
  // No SSR-markup source is touched, so no other bytes can move; the two
  // non-test files are exactly the CAN-MOVE-HASHES entries this gate's
  // workflow lists for this script. Net script size +173 bytes vs main
  // (the guard plus two short pointer comments — the full rationale lives in
  // the generator, outside the emitted template, precisely so it does not
  // ship on every page). Hashes reproduced identically across three local
  // runs and matched CI's received values before the re-baseline.
  // 2026-09-04 re-baseline (zudolab/zudo-doc#3953, reuse SSR's active-state
  // decision): all three pages move because header.tsx now emits
  // `data-nav-category` on every nav anchor, doc-layout.tsx emits
  // `data-zd-nav-section` on the content band, and NAV_OVERFLOW_SCRIPT (inlined
  // verbatim into every page) gained the `isAnchorActive` predicate that reads
  // them. `/404.html` renders no content band, so it moves only by the nav
  // attributes and the script; the two docs pages move by all three.
  //
  // Both changed markup sources are listed CAN-MOVE-HASHES entries for this
  // gate. Net script size +803 bytes vs the previous baseline. The behaviour
  // change is covered semantically by five DOM tests in
  // src/header/__tests__/nav-overflow-active-exec.test.ts, three of which were
  // confirmed to fail with the category branch removed, plus one covering the
  // shipped DOM order (the script is inlined inside <header>, so the content
  // band does not exist at its top-level run — hence the readyState guard and
  // the DOMContentLoaded re-init).
  // 2026-09-09 re-baseline (zudolab/zudo-doc#4071, epic "Configurable date
  // format (dateFormat)"): all three pages move because every dated island's
  // serialized `data-props` gains exactly one field. The epic resolves the new
  // `dateFormat` setting once at SSR (`deriveDateFormats`) and passes the
  // already-resolved roles across zfb's `<Island>` boundary, so `SidebarToggle`
  // (all three pages) and `SidebarTree` (the two docs pages) each gain
  //   "dateFormats":{"full":"locale","monthDay":"locale","year":"locale",
  //                  "yearMonth":"locale","numericMonthDay":"locale"}
  //
  // Scope proof — the fixture was built at `main` (8b244489e) and at the epic
  // head, and every island's `data-props` was JSON-parsed and deep-diffed
  // rather than compared as text. Result: 5 deltas across the three pages, ALL
  // of them the `dateFormats` key being ADDED at the default `"locale"`. No
  // existing prop value changed and none was removed; `MobileToc` and `Toc` are
  // byte-identical. The only other raw diff is the islands bundle filename
  // (`islands-4ba6e10e.js` -> `islands-62bafea4.js`), which necessarily moves
  // when island source changes and is excluded by asset-filename normalization.
  //
  // No rendered date text and no `<time>` attribute moved anywhere: the epic's
  // default is `dateFormat: "locale"`, which routes to the untouched `Intl`
  // path. Corroborated at showcase scale by the epic's own default-parity gate
  // (#4081) — 673 pages built at both commits, 0 `<time>` diffs, and no date-
  // text diff outside the guide pages the epic itself edited.
  //
  // This gate ran (rather than skipping) because `src/doc-content-header/
  // index.tsx` is a listed CAN-MOVE-HASHES entry and the epic edits it — though
  // in the event that header's own markup is unchanged and the movement comes
  // entirely from the island props above.
  // 2026-09-09 re-baseline (zudolab/zudo-doc#4100, breadcrumb overflow fix,
  // dependent on #4099): the current breadcrumb renderer adds `min-w-0` to
  // each crumb `<li>`, adds `min-w-0 break-words` to the terminal label, and
  // supplies `min-w-0 w-full` to the right-slot nav where applicable. The two
  // docs pages therefore move; `/404.html` remains identical after
  // asset-filename normalization because `packages/zudo-doc/src/routes/404.tsx`
  // renders no breadcrumb.
  //
  // Scope proof — the prior pin (`8d5bae918`) and current head
  // (`57c07a60a`) were each rebuilt with `pnpm build:workspace`, then the
  // route-injection fixture was built separately against each package dist/.
  // Every island's `data-props` was HTML-decoded, JSON-parsed, and deep-diffed:
  // 1→1 island on `/404.html`, 2→2 on `/docs/getting-started/`, and 4→4 on
  // `/docs/getting-started/coverage/`, with zero prop deltas on every page.
  // SSR was diffed independently after asset-filename normalization: all
  // bytes outside the breadcrumb nav are identical, and the breadcrumb's
  // non-class markup is identical; the only deltas are the expected class
  // additions listed above. Detailed JSON, retained fixture HTML, and the
  // reusable comparison harness are recorded in the #4100 parity evidence
  // accompanying this re-baseline.
  //
  // 2026-09-09 re-baseline (zudolab/zudo-doc#4105, source issues #4082/#4083;
  // depends on #4103/#4104): precondition checked before regeneration — this
  // base carries the #4098 breadcrumb fix (`min-w-0 break-words` on the
  // terminal crumb) and the breadcrumb emitter is registered in the A2
  // workflow. This is the SECOND re-baseline of this locale-threading sweep,
  // stacked on #4098's first re-baseline (#4100), so these hashes were rebuilt
  // from the current breadcrumb-containing base rather than its pre-breadcrumb
  // ancestor.
  //
  // The prior pin (`efd6117b50d59ecdb9cb8a493786ba17073f1e7f`) and this head
  // (`bddf6d4d40154de7e7785f4c4cc852b2472d1d80`) were each rebuilt with
  // `pnpm build:workspace`, then the route-injection fixture was built
  // separately against each package dist/. All three pages move after
  // normalized asset-filename replacement:
  // `/404.html` `1584d9769e1195eedbac94d95e81495737c5c89ab1d8ad7c2fbc298da62dd418`
  // → `25f43ef8ebd9dfbeb6c35f274ec15f5ac083d3794c9bb6529f536085027a80db`,
  // `/docs/getting-started/` `c8b39bc221a7968cef4aa4b7255be7a89a09be309b1047a3d54c5ce4322aac01`
  // → `8e62dc6fc4e7988e8181e0551f5ec9650205b28e15a06fa1cefc8358ca8111ad`,
  // and `/docs/getting-started/coverage/`
  // `01efe5d322f84446ef6ef892bc61f960bfa0b756befb72a1b33eb5dfbc6a178c`
  // → `75e480b2061eead0c58600bf822d08ece3ed481da4088d86161dc9c8cc100f4e`.
  // Raw asset filenames necessarily differ when the islands bundle changes;
  // the pinned values are normalized-HTML hashes.
  //
  // Parsed `data-props` were compared independently after HTML decoding and
  // JSON parsing: exactly five additions, all `locale: "en"` at the default
  // locale — one SidebarToggle island on `/404.html`, SidebarToggle plus
  // SidebarTree on `/docs/getting-started/`, and SidebarToggle plus
  // SidebarTree on `/docs/getting-started/coverage/`. No existing prop value
  // changed and none was removed. The independent SSR comparison found no
  // rendered-text or `<time>` movement; after replacing only `data-props`
  // values with a sentinel, every other normalized byte was identical.
  // Detailed parsed-props and SSR evidence is retained with #4105's parity
  // evidence.
  //
  // 2026-09-15 re-baseline (zudolab/zudo-doc#4202, source issues #4200/#4201,
  // sub-issue of the "Recent Issue Sweep 0915" epic #4198/#4199): run after
  // #4200 (home meta description, 3246dd1ce) and #4201 (zdtp-loader subpath +
  // plugin, 768acaa0d) merged into base/recent-issue-sweep-0915. Both landed
  // between the prior pin (13093105a) and this head.
  //
  // Scope proof — the prior pin (`13093105a`) and this head (`c06aa07bc`)
  // were each rebuilt with `pnpm build:workspace`, then the route-injection
  // fixture was built separately against each dist/ and every emitted byte
  // (not just the sha256) was diffed after normalized-asset-filename
  // replacement. All three pages carry EXACTLY ONE changed line, in the
  // inline theme-pack-loading FOUC script every page emits in its `<head>`:
  // the `packs` catalog-version map's `"academia"` entry moves `"1.0.1"` →
  // `"1.0.2"`. That is the theme-pack version bump from
  // `81266a2ba` ("fix(theme-packs): keep Academia home hero title left and
  // home dividers centered", #4194) landing between the pin and this head —
  // its commit message states the bump exists "so cached stylesheets
  // refresh". No other byte differs on any of the three pages: neither
  // #4200 (home-route-only; confirmed absent from `/404.html` and both docs
  // pages) nor #4201 (zdtp-loader subpath/plugin; this fixture has
  // `designTokenPanel` off, so no zdtp chunk graph is emitted here) leaves
  // any trace. `/404.html`
  // `25f43ef8ebd9dfbeb6c35f274ec15f5ac083d3794c9bb6529f536085027a80db` →
  // `ec412b0fc0435697216bc29b6865bd66efe7928c3ccac4123865cd68516b18f4`,
  // `/docs/getting-started/`
  // `8e62dc6fc4e7988e8181e0551f5ec9650205b28e15a06fa1cefc8358ca8111ad` →
  // `d0dea44a671b93cafd141d6a6c5961f4eda019550c9d097051f1aedf70ec8dff`, and
  // `/docs/getting-started/coverage/`
  // `75e480b2061eead0c58600bf822d08ece3ed481da4088d86161dc9c8cc100f4e` →
  // `7a33e1a357f875132e773734c2a5a2757f81fb165cbb22c7ec593edcdf53b346`.
  //
  // 2026-09-16 re-baseline (Secondary Nav epic zudolab/zudo-doc#4235,
  // integration confirm sub #4244): only the two docs pages move;
  // `/404.html` is unchanged at `ec412b0fc…` because it renders neither a
  // breadcrumb nor a doc pager. Both moved hashes trace to the epic's
  // sitewide link-color rule (rule 3 in `src/CLAUDE.md`, "every other link
  // is `text-fg`/`text-muted` with `hover:text-accent`/
  // `focus-visible:text-accent`; no static `underline` outside prose/inline
  // rows"), landed by sub #4239 ("apply link-color rule to footer,
  // breadcrumb, DocPager"):
  //   - `breadcrumb.tsx` crumb anchor class:
  //     `text-muted underline hover:text-fg flex items-center gap-x-hsp-2xs`
  //     → `text-muted hover:text-accent hover:underline focus-visible:text-accent
  //     focus-visible:underline flex items-center gap-x-hsp-2xs` (drops the
  //     static `underline`/`hover:text-fg`, adds `hover:text-accent` +
  //     focus-visible parity).
  //   - `doc-pager/index.tsx` prev/next title `<p>`, both directions:
  //     `text-small font-semibold underline group-hover:text-accent` →
  //     `text-small font-semibold text-fg group-hover:text-accent
  //     group-hover:underline group-focus-visible:text-accent
  //     group-focus-visible:underline` (drops the static `underline`, adds
  //     explicit `text-fg` rest state + focus-visible parity).
  // `config/component-tokens.ts`'s `--zdc-doc-link-decoration` entry also
  // changed in this epic, but only its comment/description text — the
  // `a.text-accent.underline` selector and default are unchanged, so it
  // contributes no bytes. No other epic-touched file (home-page,
  // site-tree-nav-island, nav-indexing card grids/lists, footer, note-tray
  // parts) renders on `/404.html` or the getting-started docs pages, so
  // these two class deltas are the complete, accounted-for cause of both
  // moved hashes. `/docs/getting-started/`
  // `d0dea44a671b93cafd141d6a6c5961f4eda019550c9d097051f1aedf70ec8dff` →
  // `f66a5c3e2f8c8ac24f4767f121a0b5dbde0bb58af89baab7451d9ed7136c9e11`, and
  // `/docs/getting-started/coverage/`
  // `7a33e1a357f875132e773734c2a5a2757f81fb165cbb22c7ec593edcdf53b346` →
  // `5b1dcff77cc2e1f58cf531d4299dc702c99e9340c87a47688bc813ce77ceb0b5`.
  //
  // 2026-09-19 re-baseline (Header Site Name Truncation epic
  // zudolab/zudo-doc#4287, sub #4288): all three pages move, because the
  // header renders on every one of them. The epic's complete set of
  // rendering-capable changes under `packages/zudo-doc/src/` (outside
  // `__tests__/`) is two files carrying three markup deltas, and they are
  // the entire, accounted-for cause of all three moved hashes:
  //   - `header/header.tsx` site-name anchor class:
  //     `whitespace-nowrap text-title font-bold text-fg hover:underline
  //     focus:underline shrink-0` → `min-w-0 truncate text-title font-bold
  //     text-fg hover:underline focus:underline` (drops `shrink-0` so the
  //     anchor can absorb the deficit; `truncate` re-declares
  //     `whitespace-nowrap`).
  //   - the same anchor gains `title={siteName}`, a pointer-hover
  //     affordance for the truncated text.
  //   - `sidebar-toggle-island/index.tsx` button class gains `shrink-0`.
  //     NOTE this one is inert in the package's own rendering —
  //     `header-with-defaults` wraps the toggle in `Island(...)`, which
  //     emits an unclassed `<div>`, so the button is not a flex item and
  //     `flex-shrink` never applies; it binds only for a host that slots
  //     `<SidebarToggle>` in directly. It still contributes bytes here.
  // `/404.html`
  // `ec412b0fc0435697216bc29b6865bd66efe7928c3ccac4123865cd68516b18f4` →
  // `fb43323cfb68ec845a2881590b824409d837d748d87a9e875bd9b753d061b122`,
  // `/docs/getting-started/`
  // `f66a5c3e2f8c8ac24f4767f121a0b5dbde0bb58af89baab7451d9ed7136c9e11` →
  // `8c028ed49044ec0445c30434f1e2bf86113a2cfefa10f0b3d7172c20b833a79b`, and
  // `/docs/getting-started/coverage/`
  // `5b1dcff77cc2e1f58cf531d4299dc702c99e9340c87a47688bc813ce77ceb0b5` →
  // `d821fd3ef9ca8eccd08ec5b1e9777ce8383e4de3ab7a69f9caac1a7feb26fd8c`.
  //
  // 2026-09-21 re-baseline (zudolab/zudo-doc#4355): all three pages move,
  // because the mobile sidebar toggle renders inside the header on every one
  // of them. One file carries the only markup delta, and it is the entire,
  // accounted-for cause:
  //   - `sidebar-toggle-island/index.tsx` hides the inactive toggle icon with
  //     an inline `style="display:none"` instead of the `hidden` class. Both
  //     `<svg>` elements move: the X icon loses ` hidden` from its class and
  //     gains the inline declaration (SSR always renders `open=false`), and
  //     the hamburger's class attribute is re-serialised without the
  //     conditional. Tailwind's `.hidden` ships inside `@layer utilities`, so
  //     an unlayered consumer media reset outranked it and both icons
  //     rendered; the inline declaration cannot be outranked.
  // No other file under `packages/zudo-doc/src/` changed in this PR outside
  // `__tests__/` and the e2e spec, neither of which renders.
  // `/404.html`
  // `fb43323cfb68ec845a2881590b824409d837d748d87a9e875bd9b753d061b122` →
  // `1b133c1331cefebb923c1d4013e0243b9d3b3f6b37db9314838f42738aa029a4`,
  // `/docs/getting-started/`
  // `8c028ed49044ec0445c30434f1e2bf86113a2cfefa10f0b3d7172c20b833a79b` →
  // `a3f7e6e58d3b80a7c5750369963754b12aeba12282d15f7a3935e9cbf462cf21`, and
  // `/docs/getting-started/coverage/`
  // `d821fd3ef9ca8eccd08ec5b1e9777ce8383e4de3ab7a69f9caac1a7feb26fd8c` →
  // `f0cff20357cf2c92bb554590e93d1dfe2b6a6f69a27b1944624a9c57991933de`.
  //
  // 2026-09-24 re-baseline (Compact theme epic zudolab/zudo-doc#4373): all
  // three pages move because the shared head bootstrap now resolves a
  // Light/Dark/System preference before paint, and the header/mobile sidebar
  // render the accessible appearance-menu trigger instead of the two-state
  // toggle. These are intentional every-page script and SSR markup changes;
  // the route/content assertions above remain unchanged. Local A2 hashes
  // matched the PR CI run's received values before this update.
  // `/404.html`
  // `1b133c1331cefebb923c1d4013e0243b9d3b3f6b37db9314838f42738aa029a4` →
  // `065642fa3f30c9675939bce40e15a1ca63e0e3194c17cf544a158a1d2aa72e25`,
  // `/docs/getting-started/`
  // `a3f7e6e58d3b80a7c5750369963754b12aeba12282d15f7a3935e9cbf462cf21` →
  // `452bf4b1ef86ab6286810e6e0969aecc9d6a450392f4ba64a97b185393077fa6`, and
  // `/docs/getting-started/coverage/`
  // `f0cff20357cf2c92bb554590e93d1dfe2b6a6f69a27b1944624a9c57991933de` →
  // `2b22f0512bd38d32efc09d5dcff884ea7ec2655b312964acbb47e787f74e979a`.
  //
  // 2026-09-24 re-baseline (header geometry, zudolab/zudo-doc#4381):
  // all three pages change only the header-right cluster class from
  // gap-x-hsp-md to gap-x-hsp-xs. This fixture has no icon controls, so
  // their target-size classes do not contribute. Reversing that single
  // class replacement in each newly built page exactly reproduces its
  // prior normalized SHA-256; the new hashes also match PR CI. Route and
  // content assertions remain unchanged.
  //
  // 2026-09-24 re-baseline (grouped header icons, zudolab/zudo-doc#4392):
  // the fixture has no icon controls, so the only normalized HTML change
  // is the header-right gap returning from gap-x-hsp-xs to gap-x-hsp-md.
  // The resulting hashes match the pre-#4381 baselines recorded above.
  // 2026-10-09 #4470 reconciliation: exact v2 337b9f110 reproduces all three
  // previous hashes. The repaired 4.2.1 captures differ by native build/protocol/
  // transport metadata and zr markers, calc spacing, omitted HTML-SVG xmlns,
  // computed aria-current=false, inherited category-icon ink, native hash-link/
  // admonition classes, an inert style trailing semicolon, and the measured
  // duration-0 repairs (TOC anchors + tabs script). Element open/close events,
  // prose, URLs, heading IDs and transported props are unchanged. Full per-page
  // census and repair evidence: docs/findings/4430-zfb3-migration/v4.2.1-gates.md.
  // A comment-only edit to THIS test changed every data-zfb-build identity and
  // nothing else after existing asset normalization. An external-reference edit
  // preserved every normalized byte. References therefore live outside the
  // linked package, retaining all native metadata/comments in the fingerprint.
  // This is a bounded A2 review, not final browser/release acceptance.
  //
  // 2026-10-13 re-baseline review (#4575, compatible audit maintenance):
  // Hono/fast-uri/smol-toml resolution and tracked package documentation change
  // native source identity. Every replacement reference requires per-page causal
  // comparison with accepted main, preserved raw/normalized captures and source
  // provenance in docs/findings/4575-toolchain-hardening/a2-causal-review.md.
  // Keep native metadata, normalization and all functional assertions intact.
  //
  // 2026-10-13 rebaseline intent (#4573), pending capture review:
  // the exact browser Mermaid URL changes from 11.15.0 to 11.17.2, and
  // tracked-package changes also change native build identity. Any reference
  // update requires per-page causal evidence at
  // docs/findings/4573-mermaid/a2-causal-review.md. This comment records intent,
  // not completed review; retain strict normalization and approvedBaseline.
  it.each(["404.html", "docs/getting-started/index.html", "docs/getting-started/coverage/index.html"])(
    "native transport: %s retains coherent owned-runtime metadata",
    (page) => {
      const html = readBuiltHtml(fixtureDir, page);
      const identities = [...html.matchAll(/data-zfb-build=([a-f0-9]{16})(?=[ >])/g)].map((match) => match[1]);
      const islands = [...html.matchAll(/data-zfb-island=/g)].length;
      expect(islands).toBeGreaterThan(0);
      expect(identities).toHaveLength(islands);
      expect(new Set(identities).size).toBe(1);
      expect([...html.matchAll(/data-zfb-protocol=zudo-react\/1(?=[ >])/g)]).toHaveLength(islands);
      expect([...html.matchAll(/data-zfb-transport=json\/1(?=[ >])/g)]).toHaveLength(islands);
      expect(html).toContain("<!--zr:1:");
      expect(html).toContain("<!--/zr:1:");
    },
  );

  // 2026-10-24 re-baseline (#4619, recursive SiteTreeNav initial collapse):
  // Compared the last passing PR capture (run 39942733867, source
  // a6f5c3c1) with this PR's A2 capture (run 39997199243, source
  // d4ec73fa). The offline causal report found residualEqual=true on each
  // page after replacing native data-zfb-build identities only. The first
  // difference on each normalized page is 5f0492af648969f5 ->
  // 6f251c980356899b; removing those identity attributes makes the full
  // normalized pages byte-identical. Each raw page also keeps its byte length:
  // 404.html 57025, getting-started/index.html 67457, and
  // getting-started/coverage/index.html 78909. The changed island source
  // changes zfb's build identity globally; these routes do not render the
  // changed SiteTreeNav, and their visible HTML and island props are stable.
  // Keep strict hashes and native-transport assertions intact.
  //
  // 2026-10-25 re-baseline (zudolab/zudo-doc#4645, row-scoped accent on
  // nav/asset-tree descendants): built this fixture locally at main
  // (e49b073a, which reproduced all three accepted references) and at this
  // PR's source, then compared the normalized captures. Replacing native
  // data-zfb-build identities only (a2ad1458d4c63f14 -> 8293c6eb3297babd)
  // makes every normalized page byte-identical, and each raw page keeps its
  // byte length: 404.html 57025, getting-started/index.html 67457, and
  // getting-started/coverage/index.html 78909. The changed sidebar and
  // SiteTreeNav island sources change zfb's build identity globally; these
  // routes render no note-tray rows or asset tree, so their visible HTML and
  // island props are stable.
  //
  // 2026-10-25 re-baseline (zfb 5.1.2 -> 5.1.3 and zdtp 0.8.6 -> 0.8.7 bump):
  // captured this fixture locally at the bump commit. Replacing native
  // data-zfb-build identities only (8293c6eb3297babd -> 8cb8ae8c51978909)
  // makes every normalized page hash to the accepted #4645 reference, and each
  // raw page keeps its byte length (57025, 67457, 78909). The zfb package
  // versions are inputs to the build identity; 5.1.3 changes only version
  // pins and rebuilt native/WASM binaries.
  //
  // 2026-10-26 re-baseline (zudolab/zudo-doc#4652, diff-loader shadow when
  // docHistory is off): captured this fixture at main (5dcddc84, which
  // reproduced all three accepted references) and at this PR's source.
  // Replacing native data-zfb-build identities only (2de73b519748bf8b ->
  // 8cb8ae8c51978909) makes every normalized page hash to the accepted
  // reference; raw pages additionally differ only in the islands entry
  // (islands-01be58e3.js -> islands-a51711e7.js) and keep their byte lengths
  // (57025, 67457, 78909). The entry changes because doc-history's lazy diff
  // chunk is now the shadow's throwing stub instead of the bundled diff module.
  //
  // 2026-10-26 re-baseline (8.1.1 lockstep release, zudolab/zudo-doc#4655):
  // the release PR's first hosted A2 run (40237932470) failed only the three
  // strict fingerprints. Replacing native data-zfb-build identities only
  // (1cb2cf5ca630ff99 -> 2de73b519748bf8b) makes every normalized page hash to
  // the accepted #4652 reference; raw pages additionally differ only in the
  // islands entry (islands-a32cac03.js -> islands-01be58e3.js) and keep their
  // byte lengths (57025, 67457, 78909). The workspace version bump
  // (8.1.0 -> 8.1.1) is an input to the build identity. Causal review:
  // docs/findings/4655-release-8.1.1-a2-causal-review.md.
  //
  // 2026-10-26 re-baseline (zfb 5.1.3 -> 5.1.4 bump): captured this fixture
  // locally at main (39cad20f, which reproduced all three accepted references)
  // and at the bump. Replacing native data-zfb-build identities only
  // (37f236e087bcd08c -> 1cb2cf5ca630ff99) makes every normalized page hash to
  // the accepted #4655 reference; raw pages additionally differ only in the
  // islands entry (islands-a32cac03.js -> islands-9770cacc.js) and keep their
  // byte lengths (57025, 67457, 78909). 5.1.4 changes only version pins and
  // rebuilt native/WASM binaries. Causal review:
  // docs/findings/zfb-5.1.4-a2-causal-review.md.
  //
  // 2026-10-26 re-baseline (zudolab/zudo-doc#4661, soft-tone theme packs):
  // captured this fixture locally at main (9d7bd416, which reproduced all
  // three accepted references) and at this PR's source. The fixture still
  // renders data-theme-pack=default. Replacing native data-zfb-build
  // identities (ece5cd410dae15e4 -> 5409c8c490a5fb98) and the inline
  // theme-pack loader's `var packs={...}` version map makes every normalized
  // page byte-identical. The map gains exactly the three new bundled packs
  // ("graphite", "quiet-slate", "warm-mineral", all 1.0.0), which is the
  // whole +64-byte raw growth: 404.html 57025 -> 57089,
  // getting-started/index.html 67457 -> 67521, and
  // getting-started/coverage/index.html 78909 -> 78973. Raw pages otherwise
  // differ only in the islands entry (islands-ad134e49.js ->
  // islands-6342ab16.js); new pack CSS and catalog sources change zfb's build
  // identity globally.
  //
  // 2026-10-27 re-baseline (zfb 5.1.4 -> 5.1.5 bump, #4662): compared the CI
  // A2 captures of #4661's accepted head (e8e5fa36) and this bump. Replacing
  // native data-zfb-build identities only (1967cdd98144b301 ->
  // 5409c8c490a5fb98) makes every normalized page hash to the accepted #4661
  // reference; raw pages additionally differ only in the islands entry
  // (islands-6342ab16.js -> islands-d48fa873.js) and keep their byte lengths
  // (57089, 67521, 78973). 5.1.5 changes only version pins and rebuilt
  // native/WASM binaries. Causal review:
  // docs/findings/zfb-5.1.5-a2-causal-review.md.
  //
  // 2026-10-27 re-baseline (zudolab/zudo-doc#4665, note-tray group guide line
  // on the toggle center): compared the CI A2 capture of #4663's run
  // 40393079612 (artifact 12686066301, whose normalized pages hash to the
  // accepted 9.0.0 reference) with this PR's run 40472443638 (artifact
  // 12718976787). Replacing native data-zfb-build identities only
  // (7a1fdf6e234ce3c8 -> 682abb0e0686b7dd) makes every normalized page
  // byte-identical; raw pages additionally differ only in the islands entry
  // (islands-d5efa665.js -> islands-8c7115bf.js) and keep their byte lengths
  // (57089, 67521, 78973). The changed sidebar island source changes zfb's
  // build identity globally; these routes render no note-tray rows.
  //
  // 2026-10-27 re-baseline (zudolab/zudo-doc#4674, sweep cleanup: categoryMatch
  // segment match #4676 + HtmlPreview hover fg #4677): compared the CI A2
  // capture of #4665's run 40472443638 (artifact 12718976787, the accepted
  // reference) with this PR's run 40496420926 (artifact 12730254253).
  // Replacing native data-zfb-build identities only (342c6f8360395e38 ->
  // 682abb0e0686b7dd) makes every normalized page byte-identical; raw pages
  // additionally differ only in the islands entry (islands-8c7115bf.js ->
  // islands-4bb59b6b.js) and keep their byte lengths (57089, 67521, 78973).
  // The changed sidebar-utils/nav-scope and HtmlPreview island sources change
  // zfb's build identity globally; this fixture's single getting-started
  // category has no prefix sibling, so its visible sidebar is unchanged.
  //
  // 2026-10-28 re-baseline (zudolab/zudo-doc#4682, sidebar focus frame + branch
  // preview): compared the A2 capture of #4680's run 40502626664 (artifact
  // 12734015074, source 00f7704d, whose normalized pages hash to the prior
  // reference) with this PR's run 40575355711 (artifact 12767398442, source
  // d7933c45) via scripts/a2-causal-diff.py. 404.html has no residual; both
  // doc pages differ only in the SidebarTree island markup this PR changes
  // (the "◎" span becomes the FocusFrame SVG, the frame's accessible name and
  // classes, aria-disabled/tabindex/data-sidebar-tip* on the already-focused
  // single root, data-sidebar-branch/-row/-current/-children and
  // data-tree-connector hooks) plus the zudo-react region markers renumbered
  // around the added SVG node. The final head's run 40575384355 (artifact
  // 12767463008, source 56d1b974) differs from 40575355711 only by the native
  // build identity (92fb283d67891f70 -> f9a21a36004da117); these hashes are
  // taken from that final capture.
  //
  // 2026-10-28 re-baseline (zudolab/zudo-doc#4689, categoryMatch dash
  // satellites): compared the A2 capture of #4688's run 40601430138 (artifact
  // 12778837465, the accepted 9.1.0 reference) with this PR's run 40663103871
  // (artifact 12804887608). Replacing the native data-zfb-build identity only
  // (ca0ecf7705f8db4b -> e306665fef0d5754) makes every normalized page
  // byte-identical; raw pages additionally differ only in the islands entry
  // (islands-c18ecec5.js -> islands-25fa3554.js) and keep their byte lengths
  // (57089, 68052, 79443). The changed nav-scope/sidebar-utils/nav-tree
  // sources change zfb's build identity globally; this fixture's single
  // getting-started category has no dash sibling, so its sidebar is unchanged.
  //
  // 2026-11-08 re-baseline (zudolab/zudo-doc#4715, "default" theme pack becomes
  // an alias for Graphite; Classic moves to the slug "classic"): this PR's run
  // 42500770566 (A2 job 128792799972, artifact 13625785567) reports the three
  // new hashes below, and a local capture of the same head reproduces them
  // exactly. Replacing only the native data-zfb-build identity
  // (5dc2d91b39c32ee6 -> 7b593adcb637b443, the accepted 9.1.5 capture's value)
  // and the four "classic" slug occurrences per page (the html
  // data-theme-pack attribute and the bootstrap's inlined packs map) with
  // "default" reproduces every accepted 9.1.5 reference hash, with no residual.
  // Normalized byte lengths are unchanged (57095, 68058, 79449) because both
  // slugs are seven bytes.
  // 2026-11-10 re-baseline (ZFB 5.2.2 -> 6.0.1, #4717): isolated main
  // ab9644bb and candidate cd621258 captures reproduce the accepted and new
  // fingerprints. All three normalized pages differ only in native build
  // identity (5dc2d91b39c32ee6 -> 83deded1b7c8303a; 1/2/4 attributes).
  // Raw bytes additionally change only islands-7e38a4d7.js -> islands-6622a70d.js.
  // Reversing those two identities makes each raw page byte-identical; no
  // stylesheet, pack-map, protocol, prose or structural differences remain.
  // Evidence and release blockers: docs/findings/zfb-6.0.1-a2-causal-review.md.
  // 2026-11-12 re-baseline (Tauri / find-in-page retirement, #4758): main
  // 4bba02eb and candidate captures differ only in native build identity
  // (5524bd9db4476f35 -> eb8122cb68fcc5b3; 1/2/4 attributes) and the
  // bauhaus/beacon/eink pack cache-busters (1.0.1 -> 1.0.2); the helper's
  // residual diff is empty. Raw bytes additionally change only the styles
  // and islands entry hashes. Evidence: docs/findings/4758-a2-rebaseline/.
  // 2026-11-12 re-baseline (home image layouts, HomeHero, og:image overrides,
  // section covers; #4751-#4754): main bbb22f93 and candidate captures differ
  // only in native build identity (eb8122cb68fcc5b3 -> new value; 1/2/4
  // attributes); the helper's residual diff is empty. Raw bytes additionally
  // change only the styles and islands entry hashes (new features.css rules,
  // SiteTreeNav cover markup). Evidence: docs/findings/4772-a2-rebaseline/.
  // 2026-11-12 re-baseline (homepage navigation composition; #4771): main
  // 2b67af76 and candidate captures differ only in native build identity
  // (c190c79e033ac678 -> new value; 1/2/4 attributes); the helper's residual
  // diff is empty. Raw bytes additionally change only the styles and islands
  // entry hashes (SiteTreeNav geometry rules, described variant island).
  // Evidence: docs/findings/4771-a2-rebaseline/.
  // 2026-11-16 re-baseline (ZFB 6.0.1 -> 7.0.0): compared the A2 capture of
  // #4805 run 43831239980 (accepted main reference, identity 0b9642ac047d3b67)
  // with a local capture of this bump. Normalized pages differ only in native
  // build identity (0b9642ac047d3b67 -> a62fb08ea8931b4e; 1/2/4 attributes).
  // Normalized byte lengths stay 57095, 68058 and 79449. Raw bytes additionally
  // change only islands-5f6e2b1e.js -> islands-4bd53065.js; styles-8f862a7c.css
  // is unchanged. Replacing the identity makes each normalized page byte-identical.
  // 2026-11-16 re-baseline (13.0.0 release): compared with the zfb 7 capture
  // (identity a62fb08ea8931b4e, islands-4bd53065.js). Normalized pages differ
  // only in native build identity (a62fb08ea8931b4e -> caedb09534adc44f;
  // 1/2/4 attributes). Normalized lengths stay 57095, 68058 and 79449. Raw
  // bytes additionally change only islands-4bd53065.js -> islands-834940af.js;
  // styles-8f862a7c.css is unchanged.
  // 2026-11-19 re-baseline (ZFB 7.0.0 -> 7.1.0): compared the A2 capture of
  // PR Checks run 43970754556 (accepted 13.0.0 candidate c5693d43a) with a
  // local capture of this bump. Normalized pages differ only in native build
  // identity (caedb09534adc44f -> 6d20a48efc2ac521; 1/2/4 attributes).
  // Normalized lengths stay 57095, 68058 and 79449. Replacing that identity
  // makes each normalized page byte-identical. Raw bytes additionally change
  // only islands-834940af.js -> islands-fcb9cc54.js; styles-8f862a7c.css is
  // unchanged.
  // 2026-11-19 re-baseline (13.0.1 release): compared PR Checks run
  // 44467945447 (accepted reference, identity 6d20a48efc2ac521) with run
  // 44472648167 (candidate checkout 9840a44ee1b5fabd06309d42969531a438167926).
  // Normalized pages differ only in native build identity
  // (6d20a48efc2ac521 -> 2574d2d127020708; 1/2/4 attributes). Lengths stay
  // 57095, 68058 and 79449. Raw bytes additionally change only
  // islands-fcb9cc54.js -> islands-358ac9fc.js; styles-8f862a7c.css is
  // unchanged. Evidence: docs/findings/4812-release-13.0.1-a2-causal-review.md.
  // 2026-11-24 re-baseline (ZFB 7.1.0 -> 7.2.0): local capture of this bump
  // against the 13.0.1 reference. Normalized pages differ only in native
  // build identity (2574d2d127020708 -> a4c62ff183ce18f1; 1/2/4 attributes).
  // Normalized lengths stay 57095, 68058 and 79449. Replacing that identity
  // makes each normalized page byte-identical. Raw bytes additionally change
  // only islands-358ac9fc.js -> islands-b3c95463.js; styles-8f862a7c.css is
  // unchanged.
  // 2026-11-24 re-baseline (14.0.0 release): local capture of this version
  // bump against the ZFB 7.2.0 reference. Normalized pages differ only in
  // native build identity (a4c62ff183ce18f1 -> 74d546770b7ede25; 1/2/4
  // attributes). Normalized lengths stay 57095, 68058 and 79449. Replacing
  // that identity makes each normalized page byte-identical. Raw bytes
  // additionally change only islands-b3c95463.js -> islands-be4eb485.js;
  // styles-8f862a7c.css is unchanged.
  // 2026-11-29 re-baseline (content view + ZFB 8.0.0): local capture at
  // 470888a9a. The same describe's content assertions pass. Native build
  // identity is 0ea06e4a2eed5c4d (1/2/4 attributes). Raw lengths are 57073,
  // 68036 and 79427. Asset names are islands-a7f5a26f.js and
  // styles-44b6f341.css. The previous normalized HTML was not available to
  // diff, so this refresh records the zfb 8 content-view build rather than
  // claiming an identity-only residual.
  // 2026-11-29 re-baseline (15.0.0 release identity): the content assertions
  // in this describe pass. Raw lengths stay 57073, 68036 and 79427. Native
  // build identity moves 0ea06e4a2eed5c4d -> 6826b00e7921a10c (1/2/4
  // attributes). Raw asset names move islands-a7f5a26f.js ->
  // islands-733bfbd5.js; styles-44b6f341.css is unchanged. Normalized HTML
  // strips the islands hash, so the fingerprint change is that identity.
  // 2026-11-30 re-baseline (zudolab/zudo-doc#4849, 15.0.1 release with ZFB
  // 8.1.0 + zdtp 0.10.1): CI capture (run 46368315720) against the 15.0.0
  // reference (run 46301138184). Lengths are unchanged. Native build identity
  // moves 6826b00e7921a10c -> 4dc9f22e4aec4f3b (1/2/4 attributes); raw asset
  // names move islands-733bfbd5.js -> islands-337c8949.js. Substituting both
  // back reproduces the accepted bytes. See
  // docs/findings/4849-release-15.0.1-a2-causal-review.md.
  // 2026-12-02 re-baseline (ZFB 8.1.2 -> 8.1.4, #4865): compared the A2
  // capture of PR Checks run 46845195476 attempt 2 (accepted reference,
  // identity 0c03860f84c869b8, artifact 15587175325) with run 46936295010
  // attempt 1 (checkout 10979099fbece1a6caf7d6b8e563e67eebb5609f). Normalized
  // pages differ only in native build identity (0c03860f84c869b8 ->
  // e86ae3ece2c4d32e; 1/2/4 attributes). Lengths stay 57079, 68042 and 79433.
  // Replacing that identity reproduces the accepted normalized bytes. Raw
  // bytes additionally change only islands-69280505.js -> islands-fec012ec.js;
  // styles-44b6f341.css is unchanged. Evidence:
  // docs/findings/4865-zfb-8.1.4-a2-causal-review.md.
  // 2026-12-02 re-baseline (15.0.3 release, #4866): compared the A2 capture
  // of PR Checks run 46939369191 (accepted ZFB 8.1.4 reference, identity
  // e86ae3ece2c4d32e, artifact 15638327028) with run 46950212895 attempt 1
  // (checkout c7c46354c8a4f33de384200594eedbe04368fdeb). Normalized pages
  // differ only in native build identity (e86ae3ece2c4d32e ->
  // df43715ad64ef3ec; 1/2/4 attributes). Lengths stay 57079, 68042 and 79433.
  // Replacing that identity reproduces the accepted normalized bytes. Raw
  // bytes additionally change only islands-fec012ec.js -> islands-e4d1581c.js;
  // styles-44b6f341.css is unchanged. Evidence:
  // docs/findings/4866-release-15.0.3-a2-causal-review.md.
  // 2026-12-07 re-baseline (zudolab/zudo-doc#4870): cross-section signposts.
  // PR Checks run 47861597993 captured the new normalized hashes. Every page
  // ships the signpost rules in compiled CSS. Doc pages also mount one
  // SectionCueTooltip island (`data-zd-section-cue-controller`); 404 changes
  // with the stylesheet identity. The three pages are otherwise the same
  // stub-defaults documents.
  // 2026-12-07 re-baseline (merge #4853 onto the signpost branch): CI run
  // 47866628238, artifact 16080797794. The no-stub content assertions pass.
  // These stub pages still have an empty footer and no tag chips. Normalized
  // pages differ from the local capture only in native build identity
  // (98cae69ba3809778 -> 7d6a1733390d23df). Lengths stay 57073, 68661 and
  // 79970. getting-started keeps the empty TOC column and the signpost
  // controller; coverage keeps its TOC and the same controller.
  // 2026-12-08 re-baseline (ZFB 8.1.4 -> 8.2.0, #4872): compared the A2
  // capture of PR Checks run 47868591456 (accepted reference, identity
  // 7d6a1733390d23df, artifact 16082461679) with run 47886391748 attempt 1
  // (checkout 59884f4d65986c352dee8b911a5fc3b41d378ce7). Normalized pages
  // differ only in native build identity (7d6a1733390d23df ->
  // bb3326f73954f3b8; 1/3/5 attributes). Lengths stay 57073, 68661 and
  // 79970. Replacing that identity reproduces the accepted normalized bytes.
  // Raw bytes additionally change only islands-efdc511a.js ->
  // islands-0e01f977.js; styles-44b6f341.css is unchanged. Evidence:
  // docs/findings/4872-zfb-8.2.0-a2-causal-review.md.
  // 2026-12-08 re-baseline (16.0.0 release, #4874): compared the A2 capture
  // of PR Checks run 47898840283 (accepted zdtp 0.10.4 reference, identity
  // bb3326f73954f3b8, artifact 16093664707) with run 47902917941 attempt 1
  // (checkout 5f7eac9513316637c1ceb55d75fa3208d89200d0). Normalized pages
  // differ only in native build identity (bb3326f73954f3b8 ->
  // 637c62f7fd17cdc0; 1/3/5 attributes). Lengths stay 57073, 68661 and
  // 79970. Replacing that identity reproduces the accepted normalized bytes.
  // Raw bytes additionally change only islands-0e01f977.js ->
  // islands-89558803.js; styles-44b6f341.css is unchanged. Evidence:
  // docs/findings/4874-release-16.0.0-a2-causal-review.md.
  // 2026-12-09 re-baseline (ZFB 8.2.0 -> 8.3.0, #4879): compared the A2
  // capture of PR Checks run 47902917941 attempt 1 (the checked-in 16.0.0
  // reference, identity 637c62f7fd17cdc0, artifact 16095828342) with run
  // 48291436732 attempt 1 (checkout 295b0482324061430b67a1e038f334b965d8f19f).
  // Normalized pages differ only in native build identity
  // (637c62f7fd17cdc0 -> cf460cf24b4cc0fd; 1/3/5 attributes). Lengths stay
  // 57073, 68661 and 79970. Replacing that identity reproduces the accepted
  // normalized bytes. Raw bytes additionally change only
  // islands-89558803.js -> islands-a376ffb5.js; styles-44b6f341.css is
  // unchanged. Evidence: docs/findings/4879-zfb-8.3.0-a2-causal-review.md.
  // 2026-12-09 re-baseline (16.0.1 release, #4881): compared the A2 capture
  // of PR Checks run 48292595484 attempt 1 (the checked-in 8.3.0 reference,
  // identity cf460cf24b4cc0fd, artifact 16279156234) with run 48300172810
  // attempt 1 (checkout e47ac68358b82962fe36ca53f1c2cd9d71ff20c8). Normalized
  // pages differ only in native build identity (cf460cf24b4cc0fd ->
  // 428919b14847d242; 1/3/5 attributes). Lengths stay 57073, 68661 and 79970.
  // Replacing that identity reproduces the accepted normalized bytes. Raw
  // bytes additionally change only islands-a376ffb5.js -> islands-c6c75cc6.js;
  // styles-44b6f341.css is unchanged. Evidence:
  // docs/findings/4881-release-16.0.1-a2-causal-review.md.
  // 2026-12-09 re-baseline (plugin-free optional peers, #4877 / #4882):
  // local capture of this branch. The same describe's content assertions
  // pass. Raw lengths stay 57073, 68661 and 79970. Native build identity
  // moves 428919b14847d242 -> 7d29a6f842ef76e1 (1/3/5 attributes). Normalized
  // HTML strips the islands filename hash and does not contain the gate
  // specifiers or the disabled-loader messages, so the fingerprint change is
  // that identity. The client graph now imports the on-disk loader gates.
  // 2026-12-12 Round 03 (#4891), local captures 1ef9e9f54 -> e4f44e11d.
  // Seven new Appearance labels add 179 bytes to SidebarToggle on all
  // routes and another 179 to SidebarTree on both docs pages. Removing
  // only those fields and restoring data-zfb-build (7d29a6f842ef76e1 ->
  // 913eb42e700affe6, 1/3/5 occurrences) reproduces the accepted normalized
  // HTML exactly. Raw bytes also change islands-5788bf36 -> islands-ba716398
  // and styles-44b6f341 -> styles-e9ccc35e. All 17 content assertions pass.
  // Round 03 review fixes (e4f44e11d -> d15b9d2d9). Local A2 reproduced
  // all three hashes from PR Checks job 150414281210. The sole normalized
  // change is data-zfb-build 913eb42e700affe6 -> bc91aee388822eee (1/3/5).
  // Raw HTML also changes islands-ba716398 -> islands-71a92d61. Restoring
  // both values reproduces the prior pages exactly, including the labels.
  // 2026-12-12 re-baseline (ZFB 9.0.1 adoption, PR #4898): compared the A2
  // capture of PR Checks run 48907520364 (accepted bc91aee388822eee
  // reference) with run 48943774138 attempt 1 (checkout 9a705a31b).
  // Raw lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build bc91aee388822eee -> b31a21f4dfbf2be0 (1/3/5
  // occurrences); swapping it back reproduces the accepted normalized bytes
  // exactly. Raw HTML also changes islands-71a92d61 -> islands-0ee39378.
  // 2026-12-12 re-baseline (17.0.0 release, PR #4899): compared the A2
  // capture of PR Checks run 48945912392 (accepted b31a21f4dfbf2be0
  // reference) with run 48947990815 attempt 1 (checkout a3d3cab35).
  // Raw lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build b31a21f4dfbf2be0 -> bb3632b14942fe1a (1/3/5); swapping it
  // back reproduces the accepted normalized bytes exactly. Raw HTML also
  // changes islands-0ee39378 -> islands-f1511180. Evidence:
  // docs/findings/release-17.0.0-a2-causal-review.md.
  // 2026-12-14 re-baseline (#4902, PR #4903, eject exports and sidebar entry):
  // Hosted 48948145435 -> 49222446233. Reverting data-zfb-build
  // 3344b30d66ff912e to bb3632b14942fe1a (1/3/5) restores all normalized
  // bytes. Raw pages also change islands-f1511180.js to islands-25efd6bf.js
  // once each. See docs/findings/4902-a2-causal-review.md.
  // 2026-12-14 re-baseline (ZFB 9.0.1 -> 9.0.3, PR #4906): PR Checks run
  // 49316738984 attempt 1, artifact 16768601306, checkout 5a88b130f.
  // Raw lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build 3344b30d66ff912e -> fe725e5dcc3d80e7 (1/3/5); swapping it
  // back reproduces the checked-in reference hashes. Raw HTML references
  // islands-49e6b00c.js; styles-e9ccc35e.css is unchanged. The same describe's
  // content assertions passed. Evidence:
  // docs/findings/zfb-9.0.3-a2-causal-review.md.
  // 2026-12-14 re-baseline (17.0.1 release, PR #4908): PR Checks run
  // 49333065293 attempt 1, artifact 16776629504, checkout e8adc1401.
  // Raw lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build fe725e5dcc3d80e7 -> 5797919f9a982068 (1/3/5); swapping it
  // back reproduces the checked-in reference hashes. Raw HTML references
  // islands-575cc724.js; styles-e9ccc35e.css is unchanged. Evidence:
  // docs/findings/release-17.0.1-a2-causal-review.md.
  // 2026-12-16 re-baseline (ZFB 9.0.3 -> 9.1.0, PR #4911): PR Checks run
  // 49763990195 attempt 1, artifact 16982685741, checkout ddb5e54de.
  // Raw lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build 5797919f9a982068 -> c669c5f4cc076d33 (1/3/5); swapping it
  // back reproduces the checked-in reference hashes. Raw HTML references
  // islands-4a620c0a.js and styles-cd577930.css (wind 9.1.0 compiled.css;
  // the normalizer strips both filenames). The same describe's content
  // assertions passed. Evidence:
  // docs/findings/zfb-9.1.0-a2-causal-review.md.
  // 2026-12-16 re-baseline (17.0.2 release, PR #4913): PR Checks run
  // 49774569265 attempt 1, artifact 16987156213, checkout 7e3421ec8.
  // Raw lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build c669c5f4cc076d33 -> a9e9c66c906aef38 (1/3/5); swapping it
  // back reproduces the checked-in reference hashes. Raw HTML references
  // islands-6cfd8c21.js; styles-cd577930.css is unchanged. The same
  // describe's content assertions passed. Evidence:
  // docs/findings/release-17.0.2-a2-causal-review.md.
  // 2026-12-17 re-baseline (zudolab/zudo-doc#4916, PR #4918, category icons).
  // Job 154384211307 exposed a 31-byte extra fallback component boundary
  // on both docs pages. Commit 224721a restores the original chevron leaf.
  // Clean captures against a005fa7 retain these raw sizes and identity counts:
  //   404.html                             57,252 bytes, 1 data-zfb-build
  //   docs/getting-started/index.html      69,019 bytes, 3 data-zfb-build
  //   docs/getting-started/coverage/index.html 80,328 bytes, 5 data-zfb-build
  // Replacing only the native linked-package identity with a9e9c66c906aef38
  // restores each normalized page byte for byte, including hydration comments
  // and serialized props. All 17 content checks passed. The causal helper's
  // component lists omit SectionCueTooltip on both docs pages and reject
  // even the baseline compared with itself, so we compared the captures
  // directly. The strict normalizer and component lists remain unchanged.
  // 2026-12-18 re-baseline (ZFB 9.1.0 -> 9.2.0, PR #4925): PR Checks run
  // 50290142170 attempt 1, artifact 17223916761, checkout a012afd66.
  // Raw lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build 81bb9af6cc444b0b -> 7afe39c3572f8842 (1/3/5); swapping it
  // back reproduces the previous reference hashes. Raw HTML references
  // islands-fed6c149.js (zfb-runtime 9.2.0); styles-cd577930.css is
  // unchanged. Evidence: docs/findings/zfb-9.2.0-a2-causal-review.md.
  // 2026-12-18 re-baseline (note-tray category icons, PR #4926): PR Checks
  // run 50296940829, artifact 17224749841, checkout e6a69d24. Raw lengths
  // stay 57252, 69019 and 80328. The sole normalized change is data-zfb-build
  // 7afe39c3572f8842 -> 6cc5ad385d47a312 from the sidebar island source edit;
  // swapping it back reproduces the previous reference hashes. Raw HTML moves
  // islands-fed6c149.js -> islands-7748ae87.js. The fixture sets no
  // categoryIcons, so no rendered row changes.
  // 2026-12-18 re-baseline (17.1.0 release, PR #4929): PR Checks run
  // 50371163471 attempt 1, artifact 17260196430, checkout dd6a61b1. Raw
  // lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build 6cc5ad385d47a312 -> e7b61e43079040ff (1/3/5); swapping it
  // back reproduces the previous reference hashes. Raw HTML moves
  // islands-7748ae87.js -> islands-e9838f4c.js; styles-cd577930.css is
  // unchanged. Evidence: docs/findings/release-17.1.0-a2-causal-review.md.
  // 2026-12-18 re-baseline (17.1.1 release, PR #4939): PR Checks run
  // 50409798195 attempt 1, artifact 17277171494, checkout 2474cba4. Raw
  // lengths stay 57252, 69019 and 80328. The sole normalized change is
  // data-zfb-build e7b61e43079040ff -> 6296e9a5f546e0c9 (1/3/5); swapping it
  // back reproduces the previous reference hashes. Raw HTML moves
  // islands-e9838f4c.js -> islands-95cddae8.js; styles-cd577930.css is
  // unchanged. Evidence: docs/findings/release-17.1.1-a2-causal-review.md.
  // 2026-12-19 re-baseline (starter nav/footer epic #4953, PR #4960): local
  // capture at bcf15d17 vs 3727076b. Raw lengths 57252/69019/80328 ->
  // 57799/69564/80878. Every normalized change is intended: body
  // `min-h-screen` -> `flex min-h-dvh flex-col`, content wrapper `+ flex grow
  // flex-col`, row `min-h-[calc(100vh_-_3.5rem)]` -> `grow` (#4955); 404
  // `min-h-[60vh]` -> `zd-not-found` (#4955); desktop TOC `h-[calc(100vh..)]`
  // -> `max-h-[calc(100dvh..)]` on coverage only (#4955); the inline
  // nav-overflow script gains withCategoryIcon and a chevron selector that
  // skips category icons (#4954); data-zfb-build -> c83b74913b90a833. The
  // fixture sets no categoryIcons, so no icon markup renders.
  // Evidence: docs/findings/4953-a2-causal-review.md.
  // 2026-12-19 re-baseline (18.0.0 release, PR #4962): PR Checks run
  // 50475514646 attempt 1, artifact 17305095755, checkout e03d625f. Raw
  // lengths stay 57799, 69564 and 80878. The sole normalized change is
  // data-zfb-build c83b74913b90a833 -> 6bc4aa88e89d6e3c (1/3/5); swapping it
  // back reproduces the previous reference hashes. Raw HTML moves
  // islands-4b549a80.js -> islands-75e82e86.js; styles-d1bd8948.css is
  // unchanged. Evidence: docs/findings/release-18.0.0-a2-causal-review.md.
  // 2026-12-19 re-baseline (ZFB 9.2.0 -> 10.0.0, PR #4964): PR Checks run
  // 50504419338 attempt 1, artifact 17315574299, checkout b2f55765. Raw
  // lengths stay 57799, 69564 and 80878. The sole normalized change is
  // data-zfb-build 6bc4aa88e89d6e3c -> 134edd71876766d7 (1/3/5); swapping it
  // back reproduces the previous reference hashes. Raw HTML moves
  // islands-75e82e86.js -> islands-aaf4a6d1.js (zfb-runtime 10.0.0);
  // styles-d1bd8948.css is unchanged. Evidence:
  // docs/findings/zfb-10.0.0-a2-causal-review.md.
  // 2026-12-19 re-baseline (19.0.0 release, PR #4967): PR Checks run
  // 50514123653 attempt 1, artifact 17320515564, checkout af80143a. Raw
  // lengths stay 57799, 69564 and 80878. The sole normalized change is
  // data-zfb-build 134edd71876766d7 -> 86ae715dfc7e3731 (1/3/5); swapping it
  // back reproduces the previous reference hashes. Raw HTML moves
  // islands-aaf4a6d1.js -> islands-47e78aad.js; styles-d1bd8948.css is
  // unchanged. Evidence: docs/findings/release-19.0.0-a2-causal-review.md.
  // 2026-12-20 re-baseline (19.0.1 release, PR #4970): PR Checks run
  // 50586286476 attempt 1, artifact 17349514109, checkout 7895a838. Raw
  // lengths stay 57799, 69564 and 80878. The sole normalized change is
  // data-zfb-build 86ae715dfc7e3731 -> 92c9b3d7a0ed3397 (1/3/5); swapping it
  // back reproduces the previous reference hashes. Raw HTML moves
  // islands-47e78aad.js -> islands-f5ee1a88.js; styles-52c1789f.css is
  // unchanged. Evidence: docs/findings/release-19.0.1-a2-causal-review.md.
  it("parity: /404.html normalized-HTML sha256 is stable (stub-defaults path)", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    expect(sha256Html(html)).toBe(a2Reference["404.html"]);
  });

  // 2026-12-07 re-baseline (desktop TOC reservation): getting-started/index.mdx
  // has no eligible headings, so the page now reserves an empty `.zd-toc-col`.
  // Raw length 68036 -> 68118, exactly the 82-byte spacer
  // `<div class="zd-toc-col hidden xl:flex" aria-hidden=true data-zd-toc-reserve></div>`.
  // 404.html and coverage/index.html hashes are unchanged (hideToc, and a real TOC).
  it("parity: /docs/getting-started/index.html normalized-HTML sha256 is stable (stub-defaults path)", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(sha256Html(html)).toBe(a2Reference["docs/getting-started/index.html"]);
  });

  it("parity: /docs/getting-started/coverage/index.html normalized-HTML sha256 is stable (new page, #3179)", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/coverage/index.html");
    expect(sha256Html(html)).toBe(a2Reference["docs/getting-started/coverage/index.html"]);
  });
});

// ---------------------------------------------------------------------------
// Renderer-warning proof (#3931/#3933): routes/sitemap.xml.tsx keeps its
// `!settings.sitemap` early return (unchanged empty-<urlset> output), but is
// now unreachable through the normal injected route on a `sitemap: false`
// host — deriveRoutes() no longer injects `/sitemap.xml` there at all. The
// disabled branch stays reachable only via a host-defined/manual route: a
// kept `pages/sitemap.xml.tsx` that re-exports the package entrypoint despite
// the feature being off. That is exactly the misconfiguration the branch's
// `console.warn` names.
// ---------------------------------------------------------------------------

describe("A2 sitemap disabled-branch warning: manual pages/sitemap.xml.tsx re-export on a sitemap:false host", () => {
  // Count live diagnostics once per line. The message names settings.sitemap
  // twice, and a prefixed ZFB summary would repeat the live warning.
  function sitemapWarnings(output: string): string[] {
    return output.split("\n").filter((line) =>
      line.trimStart().startsWith("[zudo-doc] routes/sitemap.xml was rendered"),
    );
  }

  const warning = "[zudo-doc] routes/sitemap.xml was rendered while settings.sitemap is false/unset";
  it.each([
    ["no output", "", 0],
    ["one live warning", warning, 1],
    ["duplicate live warnings", warning + "\n" + warning, 2],
    ["unrelated warning", "[zudo-doc] settings.sitemap is invalid", 0],
    ["live warning and summary", warning + "\n[warn] " + warning, 1],
  ] as const)("counts sitemap diagnostics with %s", (_, output, count) => {
    expect(sitemapWarnings(output)).toHaveLength(count);
  });

  it("warns exactly once, naming settings.sitemap, and still emits the empty <urlset>", { timeout: 180_000 }, () => {
    const dir = setupFixture({ emptyPages: true });
    writeFileSync(
      join(dir, "pages", "sitemap.xml.tsx"),
      'export { default, frontmatter, contentType } from "@takazudo/zudo-doc/routes/sitemap.xml";\n',
    );

    const output = runZfbBuild(dir);

    const warnings = sitemapWarnings(output);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("settings.sitemap");
    expect(existsSync(join(dir, "dist", "sitemap.xml"))).toBe(true);
    expect(readFileSync(join(dir, "dist", "sitemap.xml"), "utf-8")).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>',
    );
  });
});

// ---------------------------------------------------------------------------
// Case A2 — Package-island markers ON: flipping the serializable settings flags
//           emits the package-default BodyEndIslands island markers in the SSG
//           HTML of a package-owned route (#2406 / #2401(c)). imageEnlarge +
//           mermaid are enabled (NOT aiAssistant — that would inject the
//           /api/ai-chat route, irrelevant here); the focused unit test
//           (src/doc-body-end-islands/__tests__) covers the aiAssistant marker.
// ---------------------------------------------------------------------------

/** Flip the package-island flags ON in a fixture's settings.ts (it ships them
 *  OFF) so the route-context virtual module carries them true. */
function enablePackageIslands(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8")
    .replace(/imageEnlarge:\s*false/, "imageEnlarge: true")
    .replace(/mermaid:\s*false/, "mermaid: true");
  writeFileSync(settingsPath, src);
}

describe("A2 islands-on: package route HTML carries island markers when flags ON", () => {
  let fixtureDir: string;

  it("setup: fixture builds with imageEnlarge + mermaid enabled", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    enablePackageIslands(fixtureDir);
    runZfbBuild(fixtureDir);
  });

  it("islands: /404 HTML carries the ImageEnlarge skip-ssr marker + dialog shell", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    expectHtmlAttr(html, "data-zfb-island-skip-ssr", "ImageEnlarge");
    expect(html).toContain("zd-enlarge-dialog");
  });

  it("islands: /404 HTML carries the MermaidEnlarge skip-ssr marker + dialog shell", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    expectHtmlAttr(html, "data-zfb-island-skip-ssr", "MermaidEnlarge");
    expect(html).toContain("zd-mermaid-dialog");
  });
});

// ---------------------------------------------------------------------------
// Case DH — doc-history island registration under package-owned routes
//           (zudolab/zudo-doc#2480). With `docHistory: true`, the injected doc
//           route emits a `data-zfb-island-skip-ssr="DocHistory"` marker, but the
//           real DocHistory client island (`@takazudo/zudo-doc/doc-history`,
//           `"use client"`) must be reachable from the injected route's scan
//           graph so zfb REGISTERS a matching client binding — otherwise the
//           marker has "no matching registry entry" and the History button never
//           hydrates. `routes/_chrome.tsx` statically imports DocHistory and
//           threads it via `createChrome(routeCtx, { DocHistory })` to close that
//           gap. The showcase never caught this because it keeps a
//           `pages/docs/[[...slug]].tsx` stub (wins per Decision 6) whose host
//           chrome already imports DocHistory — so only the INJECTED path (empty
//           `pages/`) exercises the bug, which is exactly what this case builds.
// ---------------------------------------------------------------------------

/** Flip `docHistory` ON in a fixture's settings.ts (it ships OFF) so the
 *  route-context virtual module carries it true and the injected doc route
 *  renders the DocHistoryArea (emitting the island marker). */
function enableDocHistory(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /docHistory:\s*false/,
    "docHistory: true",
  );
  writeFileSync(settingsPath, src);
}

/** Concatenate every emitted islands JS bundle (main + chunks) so a client
 *  binding registration can be asserted regardless of chunk splitting. */
function readIslandsBundles(dir: string): string {
  const assetsDir = join(dir, "dist", "assets");
  return readdirSync(assetsDir)
    .filter((f) => /^islands.*\.js$/.test(f))
    .map((f) => readFileSync(join(assetsDir, f), "utf-8"))
    .join("\n");
}

// ---------------------------------------------------------------------------
// Islands STATIC-import-graph helpers (#3283) — used by the DTP laziness
// assertions below to prove the zdtp payload actually left the eager graph,
// not just that SOME emitted file happens to avoid a direct regex match. A
// single regex on the entry file alone would miss static reachability
// through an INTERMEDIATE chunk (entry statically imports chunk A, chunk A
// statically imports the marker chunk) — these helpers traverse the real
// import graph across every emitted `islands*.js` file instead.
// ---------------------------------------------------------------------------

/** Filenames of every emitted islands JS file (entry + chunks) — same filter
 *  `readIslandsBundles` uses, kept in sync so both see the same file set. */
function readIslandsFileNames(dir: string): string[] {
  const assetsDir = join(dir, "dist", "assets");
  return readdirSync(assetsDir).filter((f) => /^islands.*\.js$/.test(f));
}

/** Adjacency maps (bare filename -> Set<bare filename>) over the emitted
 *  islands*.js chunk graph, split by import SHAPE:
 *
 *  - `static`: `import{...}from"./islands-chunk-X.js"`, a bare side-effect
 *    `import"./islands-chunk-X.js"`, or `export{...}from"./islands-chunk-X.js"`
 *    — anything the module graph pulls in as soon as the referencing chunk
 *    itself loads.
 *  - `dynamic`: `import("./islands-chunk-X.js")` (any quote style, including
 *    a template literal) — a call expression,
 *    evaluated only when reached at runtime. This is the lazy-load boundary.
 *
 *  Regex-based (not an AST parse) and deliberately tolerant of exact
 *  minified shapes — it only cares about these two import forms, not any
 *  particular bundler's naming/hashing scheme. */
function buildIslandsImportGraph(dir: string): {
  static: Map<string, Set<string>>;
  dynamic: Map<string, Set<string>>;
} {
  const assetsDir = join(dir, "dist", "assets");
  const staticEdges = new Map<string, Set<string>>();
  const dynamicEdges = new Map<string, Set<string>>();
  for (const file of readIslandsFileNames(dir)) {
    const content = readFileSync(join(assetsDir, file), "utf-8");
    const dynamics = new Set<string>();
    // Rolldown (zfb 4.7.0+) spells dynamic chunk specifiers as template literals.
    for (const m of content.matchAll(/import\(\s*["'`](\.\/islands[^"'`]*\.js)["'`]\s*\)/g)) {
      if (m[1]) dynamics.add(m[1].replace(/^\.\//, ""));
    }
    const statics = new Set<string>();
    for (const m of content.matchAll(/\bimport\s*["'](\.\/islands[^"']*\.js)["']/g)) {
      if (m[1]) statics.add(m[1].replace(/^\.\//, ""));
    }
    for (const m of content.matchAll(/\bfrom\s*["'](\.\/islands[^"']*\.js)["']/g)) {
      if (m[1]) statics.add(m[1].replace(/^\.\//, ""));
    }
    staticEdges.set(file, statics);
    dynamicEdges.set(file, dynamics);
  }
  return { static: staticEdges, dynamic: dynamicEdges };
}

/** BFS closure over a single edge map, starting from (and including) `entry`. */
function closureOver(entry: string, edges: Map<string, Set<string>>): Set<string> {
  const seen = new Set<string>([entry]);
  const queue = [entry];
  while (queue.length > 0) {
    const cur = queue.shift() as string;
    for (const next of edges.get(cur) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

/** The islands*.js ENTRY filename — the one emitted file that is not itself
 *  a `-chunk-` split (zfb emits exactly one entry per build). */
function findIslandsEntry(dir: string): string {
  const entry = readIslandsFileNames(dir).find((f) => !/^islands-chunk-/.test(f));
  if (entry === undefined) {
    throw new Error(`No islands entry file found under ${join(dir, "dist/assets")}`);
  }
  return entry;
}

/** The filename of the first islands*.js file whose source contains `marker`
 *  as a literal substring (not an import-specifier match — this locates
 *  WHICH chunk carries the payload, independent of the graph helpers above). */
function findIslandsFileContaining(dir: string, marker: string): string | undefined {
  const assetsDir = join(dir, "dist", "assets");
  return readIslandsFileNames(dir).find((f) =>
    readFileSync(join(assetsDir, f), "utf-8").includes(marker),
  );
}

describe("DH doc-history: injected doc route registers the DocHistory island (packageOwnedRoutes + docHistory)", () => {
  let fixtureDir: string;
  let buildOutput: string;

  it("setup: fixture builds with docHistory enabled + empty pages/", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    enableDocHistory(fixtureDir);
    // Captures stdout+stderr — the registry-miss warning (asserted below) is
    // emitted on a SUCCESSFUL build.
    buildOutput = runZfbBuild(fixtureDir);
  });

  it("marker: injected /docs/getting-started/ HTML carries the DocHistory skip-ssr marker", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expectHtmlAttr(html, "data-zfb-island-skip-ssr", "DocHistory");
  });

  it("registry: build emits NO 'DocHistory … has no matching registry entry' warning", () => {
    // The #2480 symptom: the marker is emitted but the real client island is
    // never in the injected route's scan graph, so zfb warns and the button is
    // dead. Assert NARROWLY on the co-occurrence (DocHistory + the registry-miss
    // phrase), not on any warning, so unrelated warnings don't make this brittle.
    const hasDocHistoryRegistryMiss =
      buildOutput.includes("has no matching registry entry") &&
      buildOutput.includes("DocHistory");
    expect(hasDocHistoryRegistryMiss).toBe(false);
  });

  it("bundle: the emitted islands client bundle registers DocHistory (marker ↔ registry match ⇒ hydration)", () => {
    // Marker present (above) + DocHistory in the client bundle = the marker has a
    // matching registry entry, which is exactly what zfb's hydration requires.
    expect(readIslandsBundles(fixtureDir)).toContain("DocHistory");
  });
});

// ---------------------------------------------------------------------------
// Case CB — chromeBindingsModule host-callables channel (zudolab/zudo-doc#2501).
//
// `settings.chromeBindingsModule` points at a host module exporting a named
// `chromeBindings: ChromeHostBindings`. The routes plugin re-exports it
// through `virtual:zudo-doc-chrome-bindings`; `routes/_chrome.tsx` spreads it
// into `createChrome(routeCtx, { ...chromeBindings, DocHistory })`. This
// proves the un-stranding: `buildFrontmatterPreviewEntries` — a
// `ChromeHostBindings` slot that stays at its package-default `() => []` stub
// on every other injected-route fixture in this file (see the baseline
// assertion in Case A above) — reaches `DocContentHeader` and renders the
// FrontmatterPreview table once the host binding is wired in.
// ---------------------------------------------------------------------------

/** Point `chromeBindingsModule` at the fixture's committed
 *  `src/chrome-bindings.tsx` — flips ON the CB #2501 host-callables channel. */
function enableChromeBindingsModule(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8")
    .replace(
      /packageOwnedRoutes:\s*true,/,
      'packageOwnedRoutes: true,\n  chromeBindingsModule: "./src/chrome-bindings.tsx",',
    )
    .replace(
      /headerRightItems:\s*\[\],/,
      'headerRightItems: [{ type: "component", component: "injected-route-badge" }],',
    );
  writeFileSync(settingsPath, src);
}

/** Flip `docMetainfo` ON in a fixture's settings.ts (it ships false) so
 *  `DocMetainfoArea` has a chance to render — paired with the
 *  `chrome-bindings.tsx` `docHistoryMeta` override (CONFIRM #2505), this gives
 *  the injected doc route a REAL metainfo block to assert
 *  `docContentHeaderExtras` renders before. */
function enableDocMetainfoForCB(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /docMetainfo:\s*false/,
    "docMetainfo: true",
  );
  writeFileSync(settingsPath, src);
}

/** Point `chromeBindingsModule` at a path with no file on disk — used by the
 *  missing-file error case. */
function enableMissingChromeBindingsModule(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /packageOwnedRoutes:\s*true,/,
    'packageOwnedRoutes: true,\n  chromeBindingsModule: "./src/does-not-exist.tsx",',
  );
  writeFileSync(settingsPath, src);
}

/** Set `chromeBindingsModule` to an empty string — used by the empty-string
 *  error case (#2518). */
function enableEmptyChromeBindingsModule(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /packageOwnedRoutes:\s*true,/,
    'packageOwnedRoutes: true,\n  chromeBindingsModule: "",',
  );
  writeFileSync(settingsPath, src);
}

/** Point `chromeBindingsModule` at a directory (the project root) — used by
 *  the directory-path error case (#2520). */
function enableDirectoryChromeBindingsModule(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /packageOwnedRoutes:\s*true,/,
    'packageOwnedRoutes: true,\n  chromeBindingsModule: ".",',
  );
  writeFileSync(settingsPath, src);
}

describe("CB chrome-bindings: chromeBindingsModule wires host bindings into createChrome on injected routes", () => {
  let fixtureDir: string;

  it("setup: fixture builds with chromeBindingsModule set", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    enableChromeBindingsModule(fixtureDir);
    enableDocMetainfoForCB(fixtureDir);
    // Should not throw — the resolved file (src/chrome-bindings.tsx) exists.
    runZfbBuild(fixtureDir);
  });

  it("bindings: injected /docs/getting-started/ HTML renders the FrontmatterPreview table from the host binding", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // The table only renders when `entries` is non-empty (FrontmatterPreview
    // v2 short-circuits to `null` on an empty array) — its presence proves
    // buildFrontmatterPreviewEntries reached createChrome via the host
    // bindings spread, not the package-default `() => []` stub.
    expectHtmlAttr(html, "data-testid", "frontmatter-preview");
    expect(html).toContain("cb-demo-key");
    expect(html).toContain("CB-DEMO-VALUE-MARKER");
  });

  it("headerRightComponents: injected route resolves the serialized name through the callable host registry", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toMatch(
      /data-header-registry=(?:"injected:en:0"|injected:en:0)/,
    );
    expect(html).toContain("INJECTED-HEADER-REGISTRY-MARKER");
  });

  // CONFIRM #2505 — end-to-end proof that `ctx.hostBindings.docContentHeaderExtras`
  // reaches `DocContentHeader` on an injected doc route: renders a
  // frontmatter-keyed badge sourced from `entry.data.tier` (the fixture's MDX
  // sets `tier: gold`).
  it("docContentHeaderExtras: injected /docs/getting-started/ HTML renders the frontmatter-keyed badge", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("doc-content-header-extra-marker");
    expect(html).toContain("DOC-HEADER-EXTRA-MARKER: gold");
  });

  // Positional proof: the badge renders AFTER </h1> and BEFORE the metainfo
  // block (`DocMetainfoArea` → `DocMetainfo`, identified by its stable
  // `data-doc-metainfo` hook — see metainfo/doc-metainfo.tsx), matching the documented
  // placement in doc-content-header/index.tsx. The CB setup flips
  // `docMetainfo: true` + supplies a `docHistoryMeta` entry (via
  // chrome-bindings.tsx) so a REAL metainfo block renders here, rather than
  // relying on the slot's absence to vacuously satisfy the ordering.
  it("docContentHeaderExtras: badge renders BETWEEN </h1> and the metainfo block", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    const h1CloseIdx = html.indexOf("</h1>");
    const badgeIdx = html.indexOf("doc-content-header-extra-marker");
    const metainfoIdx = html.indexOf("data-doc-metainfo");
    expect(h1CloseIdx).toBeGreaterThan(-1);
    expect(badgeIdx).toBeGreaterThan(h1CloseIdx);
    expect(metainfoIdx).toBeGreaterThan(badgeIdx);
    // Confirm the metainfo block that renders is actually the one seeded by
    // chrome-bindings.tsx's docHistoryMeta override (not some other match).
    expect(html).toContain("CB-AUTHOR-MARKER");
  });

  // Case DH (DocHistory hydration pairing) regression guard: spreading
  // The scanner-reachable `DocHistory` default AFTER `...chromeBindings` must
  // not be disturbed by other host slots in the configured object.
  // #2480 island-scanner wiring when the host binding doesn't touch that slot.
  it("regression: DocHistory island registration (#2480) still works with chromeBindingsModule set", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // docHistory defaults to false in this fixture, so DocHistoryArea renders
    // nothing and emits no skip-ssr marker — assert that absence stays intact
    // (i.e. the chrome-bindings channel didn't accidentally flip it on).
    expect(html).not.toMatch(htmlAttrPattern("data-zfb-island-skip-ssr", "DocHistory"));
  });
});

describe("CB chrome-bindings missing: build fails loudly when chromeBindingsModule points at a nonexistent file", () => {
  it("setup: build throws an error naming the resolved absolute path (not a silent empty fallback)", { timeout: 180_000 }, () => {
    const fixtureDir = setupFixture({ emptyPages: true });
    enableMissingChromeBindingsModule(fixtureDir);
    const resolvedPath = join(fixtureDir, "src/does-not-exist.tsx").split("\\").join("/");

    let thrown: Error | undefined;
    try {
      runZfbBuild(fixtureDir);
    } catch (err) {
      thrown = err as Error;
    }

    expect(thrown).toBeDefined();
    expect(thrown!.message).toContain("chromeBindingsModule");
    expect(thrown!.message).toContain(resolvedPath);
  });
});

describe("CB chrome-bindings empty: build fails loudly when chromeBindingsModule is an empty string", () => {
  it("setup: build throws an error naming chromeBindingsModule and the empty-string condition", { timeout: 180_000 }, () => {
    const fixtureDir = setupFixture({ emptyPages: true });
    enableEmptyChromeBindingsModule(fixtureDir);

    let thrown: Error | undefined;
    try {
      runZfbBuild(fixtureDir);
    } catch (err) {
      thrown = err as Error;
    }

    expect(thrown).toBeDefined();
    expect(thrown!.message).toContain("chromeBindingsModule");
    expect(thrown!.message).toContain("empty string");
  });
});

describe("CB chrome-bindings directory: build fails loudly when chromeBindingsModule points at a directory", () => {
  it("setup: build throws an error naming chromeBindingsModule and the directory condition", { timeout: 180_000 }, () => {
    const fixtureDir = setupFixture({ emptyPages: true });
    enableDirectoryChromeBindingsModule(fixtureDir);

    let thrown: Error | undefined;
    try {
      runZfbBuild(fixtureDir);
    } catch (err) {
      thrown = err as Error;
    }

    expect(thrown).toBeDefined();
    expect(thrown!.message).toContain("chromeBindingsModule");
    expect(thrown!.message).toContain("directory, not a module file");
  });
});

// ---------------------------------------------------------------------------
// Case DTP — DesignTokenPanelBootstrap package-default island (#2658, epic
// Minimal Scaffold #2651). Mirrors the DH (DocHistory) island-registration
// proof + the CB missing-file-throws pattern, applied to the THIRD virtual
// module (`virtual:zudo-doc-design-token-panel-config`, mirrors
// `chromeBindingsModule` exactly).
//
// NOTE (#3396): on INJECTED routes the mounted component is the routes-only
// configured wrapper `ConfiguredDesignTokenPanelBootstrap`
// (`routes/_design-token-panel-bootstrap.tsx`), threaded through
// `hostBindings.DesignTokenPanelBootstrap` by `routes/_chrome.tsx` — that is
// the module that imports `virtual:zudo-doc-design-token-panel-config` now.
// The package default `DesignTokenPanelBootstrap` remains the derive-level slot
// default for bare `createChrome` callers (self-contained `pages/` stubs), and
// its name must stay DISTINCT from the wrapper's or zfb's island-marker
// collision diagnostic drops one of the two. Hence every marker assertion below
// names the WRAPPER; `INJECTED_DTP_ISLAND` is that name.
//
//   1. designTokenPanel: true, NO designTokenPanelConfigModule → the injected
//      doc route emits the `data-zfb-island="ConfiguredDesignTokenPanelBootstrap"`
//      marker AND the emitted islands client bundle registers the real
//      component (marker <-> registry match => hydration, the same
//      structural proof DH established for DocHistory) AND carries the
//      PACKAGE-DEFAULT builder's `storagePrefix: "zudo-doc-tweak"` (HARD GATE
//      #4: unchanged) all the way into the built bundle.
//   2. designTokenPanel: true + designTokenPanelConfigModule set → the host's
//      builder (not the package default) reaches the bundle: asserts a
//      host-only token label appears (HARD GATE #2).
//   3. designTokenPanel: true + designTokenPanelConfigModule pointing at a
//      missing file → the build throws, naming the resolved absolute path
//      (mirrors CB's missing-chromeBindingsModule case exactly, HARD GATE #2).
//   4. designTokenPanel: false → no island marker reaches the SSR HTML (HARD
//      GATE #3). NOTE: like the pre-existing aiAssistant/imageEnlarge gating
//      (see `doc-body-end-islands/index.tsx`'s "KNOWN CAVEAT" comment), the
//      island's SHELL CODE (the bootstrap component itself) may still be
//      present in the emitted JS bundle even when its marker/render is gated
//      off — zfb's scanner walks the STATIC "use client" import chain
//      (`_chrome.tsx` always imports the configured wrapper so it can
//      thread it into `createChrome`), and bundle-stripping a
//      statically-imported-but-conditionally-rendered island is explicitly
//      out of scope for that established pattern. This case therefore
//      asserts the SSR-HTML-page-level guarantee only (no marker, no
//      toggle-shim script), matching the existing OFF-case assertions in
//      `doc-body-end-islands/__tests__/body-end-islands.test.tsx`.
//
//      This caveat is narrower than it used to be: since the #3282 lazy-load
//      (epic #3261), `DesignTokenPanelBootstrap`'s SHELL always being present
//      no longer drags the zdtp PAYLOAD along with it — the shell carries no
//      top-level value import of `@takazudo/zdtp`, only a runtime
//      `import("@takazudo/zdtp")` reached on the first toggle or a
//      persisted-state probe hit. So the "still present" caveat above applies
//      only to the small shell, never to zdtp's own bytes, REGARDLESS of the
//      designTokenPanel flag. The "laziness" assertions in the
//      "DTP design-token-panel" describe block above prove this directly by
//      traversing the emitted islands*.js STATIC import graph: the chunk
//      carrying zdtp's `tokenpanel-shell` marker is unreachable from the
//      entry via static edges alone, and only reachable by crossing a
//      dynamic `import()` edge.
// ---------------------------------------------------------------------------

/** The island marker injected package routes emit for the design-token panel:
 *  the routes-only configured wrapper, NOT the package default (#3396). */
const INJECTED_DTP_ISLAND = "ConfiguredDesignTokenPanelBootstrap";

/** The package-default island name — the derive-level slot default that bare
 *  `createChrome` callers get. Never the marker on an injected route, and it
 *  must never collide with {@link INJECTED_DTP_ISLAND}. */
const DEFAULT_DTP_ISLAND = "DesignTokenPanelBootstrap";

/** Token label the target-manifest fixture's WRITTEN-AT-SETUP host builder
 *  carries (`setupTargetManifestFixture`'s `designTokenPanelConfigModule`
 *  option) — proves the host's builder, not the package default, reached the
 *  islands bundle. Distinct from the route-injection fixture's
 *  `DTP-HOST-CONFIG-MODULE-MARKER` so a cross-fixture mix-up cannot pass. */
const TM_DTP_HOST_MARKER = "TM-DTP-HOST-CONFIG-MARKER";

/** Flip `designTokenPanel` ON in a fixture's settings.ts (it ships OFF). */
function enableDesignTokenPanel(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /designTokenPanel:\s*false/,
    "designTokenPanel: true",
  );
  writeFileSync(settingsPath, src);
}

/** Point `designTokenPanelConfigModule` at the fixture's committed
 *  `src/design-token-panel-config.ts` — flips ON the #2658 host-callables
 *  channel (mirrors `enableChromeBindingsModule`). */
function enableDesignTokenPanelConfigModule(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /packageOwnedRoutes:\s*true,/,
    'packageOwnedRoutes: true,\n  designTokenPanelConfigModule: "./src/design-token-panel-config.ts",',
  );
  writeFileSync(settingsPath, src);
}

/** Point `designTokenPanelConfigModule` at a path with no file on disk —
 *  used by the missing-file error case (mirrors
 *  `enableMissingChromeBindingsModule`). */
function enableMissingDesignTokenPanelConfigModule(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /packageOwnedRoutes:\s*true,/,
    'packageOwnedRoutes: true,\n  designTokenPanelConfigModule: "./src/does-not-exist-dtp.ts",',
  );
  writeFileSync(settingsPath, src);
}

// ---------------------------------------------------------------------------
// Case DTP-HOST — host-mounted design-token panel with the package panel off
// (#4286, epic #4283 wave 3). Mirrors `enableChromeBindingsModule` (Case CB,
// `:1401-1414`) but points at the SECOND fixture bindings module
// (`src/chrome-bindings-host-panel.tsx`) whose `BodyEndIslands` mounts a
// "use client" island calling `bootstrapDesignTokenPanel` from the PUBLIC
// `@takazudo/zudo-doc/design-token-panel-bootstrap` subpath — the reported
// #4261 scenario. `designTokenPanel` stays at the fixture's default `false`
// (the package panel must stay off); only `bundleZdtp: true` is added.
// ---------------------------------------------------------------------------

/** Point `chromeBindingsModule` at the fixture's committed
 *  `src/chrome-bindings-host-panel.tsx` AND set `bundleZdtp: true`, leaving
 *  `designTokenPanel` at its fixture default (`false`). The red half of this
 *  mutation (same `chromeBindingsModule`, `bundleZdtp` stripped) was run by
 *  hand to demonstrate the describe block below fails without the fix — see
 *  the recorded output in the commit body — rather than kept as a second
 *  permanent case, to avoid doubling the packed-build cost of this already
 *  slow file. */
function enableHostPanelBindings(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /packageOwnedRoutes:\s*true,/,
    'packageOwnedRoutes: true,\n  chromeBindingsModule: "./src/chrome-bindings-host-panel.tsx",\n  bundleZdtp: true,',
  );
  writeFileSync(settingsPath, src);
}

describe("DTP design-token-panel: injected doc route registers the configured design-token-panel island (packageOwnedRoutes + designTokenPanel)", () => {
  let fixtureDir: string;
  let buildOutput: string;

  it("setup: fixture builds with designTokenPanel enabled + empty pages/", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    enableDesignTokenPanel(fixtureDir);
    buildOutput = runZfbBuild(fixtureDir);
  });

  it("marker: injected /docs/getting-started/ HTML carries the configured island marker (non-skip-ssr)", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expectHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND);
    expect(countHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND)).toBe(1);
    // Exactly one panel island: the derive-level package default must NOT also
    // mount alongside the routes wrapper (#3396 — the wrapper REPLACES it in
    // the slot rather than composing with it).
    expect(countHtmlAttr(html, "data-zfb-island", DEFAULT_DTP_ISLAND)).toBe(0);
  });

  it("no name collision: the package default and the routes wrapper both register (#3396)", () => {
    // Both components are statically reachable from the injected route (the
    // wrapper via `_chrome.tsx`, the package default via `chrome/derive.tsx`'s
    // slot default). If they ever shared a marker name, zfb would drop one and
    // say so — which would silently un-hydrate the panel.
    expect(buildOutput).not.toMatch(/island marker name collision/i);
    expect(buildOutput).not.toMatch(/has no matching registry entry/i);
  });

  it("shim: injected /docs/getting-started/ HTML carries the pre-hydration toggle-shim script", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("__zdtpToggleShimInstalled");
    expect(html).toContain("toggle-design-token-panel");
  });

  it("bundle: the emitted islands client bundle registers the configured island (marker <-> registry match => hydration)", () => {
    // Marker present (above) + the same name in the client bundle = the marker
    // has a matching registry entry, which is exactly what zfb's hydration
    // requires (same structural proof as Case DH).
    expect(readIslandsBundles(fixtureDir)).toContain(INJECTED_DTP_ISLAND);
  });

  it("package-default builder: the bundle carries the unchanged storagePrefix 'zudo-doc-tweak' (HARD GATE #4)", () => {
    expect(readIslandsBundles(fixtureDir)).toContain("zudo-doc-tweak");
  });

  // ---------------------------------------------------------------------------
  // Laziness proof (#3283, verification half of the zdtp lazy-load epic
  // #3261/#3282). The bundle-registration test above proves
  // DesignTokenPanelBootstrap's marker/registry survive chunk splitting —
  // this pair proves the zdtp PAYLOAD ITSELF is not in the eagerly-loaded
  // static graph, while still being reachable once a dynamic import() edge
  // is crossed (i.e. it is genuinely deferred, not simply absent).
  // ---------------------------------------------------------------------------

  it("laziness: the zdtp payload chunk is absent from the entry's STATIC import closure", () => {
    const markerFile = findIslandsFileContaining(fixtureDir, "tokenpanel-shell");
    // Sanity: the marker string must actually be emitted somewhere, or the
    // two assertions below would vacuously pass on a typo'd marker.
    expect(markerFile).toBeDefined();

    const graph = buildIslandsImportGraph(fixtureDir);
    const entry = findIslandsEntry(fixtureDir);
    const staticClosure = closureOver(entry, graph.static);
    // A direct regex on the entry file alone would miss reachability through
    // an intermediate chunk — traverse the whole static closure instead.
    expect(staticClosure.has(markerFile as string)).toBe(false);
  });

  it("laziness: a DYNAMIC import() edge reaches the zdtp payload chunk (the lazy-load path is real, not just absent)", () => {
    const markerFile = findIslandsFileContaining(fixtureDir, "tokenpanel-shell");
    expect(markerFile).toBeDefined();

    const graph = buildIslandsImportGraph(fixtureDir);
    const entry = findIslandsEntry(fixtureDir);
    const staticClosure = closureOver(entry, graph.static);
    // Every chunk dynamically import()ed from anywhere in the eagerly-loaded
    // graph is a lazy-load boundary candidate. From each candidate, follow
    // its OWN static closure — the chunks IT pulls in once it loads — to
    // confirm the marker chunk sits behind one of these boundaries.
    const dynamicTargets = new Set<string>();
    for (const file of staticClosure) {
      for (const target of graph.dynamic.get(file) ?? []) dynamicTargets.add(target);
    }
    expect(dynamicTargets.size).toBeGreaterThan(0);
    const reachableViaDynamicHop = [...dynamicTargets].some((target) =>
      closureOver(target, graph.static).has(markerFile as string),
    );
    expect(reachableViaDynamicHop).toBe(true);
  });

  // #4201 counterpart of the A2 "zdtp-off" case: with the panel ON the
  // zdtp-loader virtual module is not registered, so zdtp's lazy chunk is still emitted
  // (and the laziness pair above proves it stays behind a dynamic import()).
  it("zdtp-on: the zdtp singleton chunk is still emitted when designTokenPanel is on", () => {
    expect(findDistFilesContaining(fixtureDir, ["@takazudo/zdtp:singleton"]).length).toBeGreaterThan(0);
  });
});

describe("DTP host body-end override: package derive seam retains exactly one design-token-panel island", () => {
  let fixtureDir: string;
  let buildOutput: string;

  it("setup: fixture builds with designTokenPanel + chromeBindingsModule", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    enableDesignTokenPanel(fixtureDir);
    enableChromeBindingsModule(fixtureDir);
    buildOutput = runZfbBuild(fixtureDir);
  });

  it("composes the host body-end content with exactly one package-owned marker", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("HOST-BODY-END-MARKER");
    expect(countHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND)).toBe(1);
    expect(countHtmlAttr(html, "data-zfb-island", DEFAULT_DTP_ISLAND)).toBe(0);
    expect(html).toContain("__zdtpToggleShimInstalled");
  });

  it("keeps a matching client registry entry without the duplicate-component warning", () => {
    expect(readIslandsBundles(fixtureDir)).toContain(INJECTED_DTP_ISLAND);
    expect(buildOutput).not.toMatch(/cannot hydrate both components/i);
    expect(buildOutput).not.toMatch(/island marker name collision/i);
  });
});

describe("DTP host override: designTokenPanelConfigModule wires the host's builder into the bundle", () => {
  let fixtureDir: string;
  let buildOutput: string;

  it("setup: fixture builds with designTokenPanel + designTokenPanelConfigModule set", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    enableDesignTokenPanel(fixtureDir);
    enableDesignTokenPanelConfigModule(fixtureDir);
    // Should not throw — the resolved file (src/design-token-panel-config.ts) exists.
    buildOutput = runZfbBuild(fixtureDir);
  });

  it("bindings: the emitted islands client bundle carries the host-only token label (not the package default)", () => {
    const bundle = readIslandsBundles(fixtureDir);
    expect(bundle).toContain("DTP-HOST-CONFIG-MODULE-MARKER");
  });

  it("marker: injected /docs/getting-started/ HTML still carries the configured island marker", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expectHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND);
  });

  // -------------------------------------------------------------------------
  // #3396 end-to-end proof. The two assertions above are each necessary but
  // individually weak: the host label could sit in a dead chunk, and the marker
  // could point at a component that never registers. Together with the two
  // below they close the loop — the SAME island that carries the host builder
  // is the one the marker names AND the one the client registry exposes, so the
  // override genuinely reaches the panel that hydrates.
  //
  // This is the empirical answer to the #2480 question the issue raises: that
  // lesson was about COMPONENT imports going dynamic and silently killing
  // registration. Moving only the CONFIG import into the routes graph is
  // exempt — registration is unaffected, as these assertions show.
  // -------------------------------------------------------------------------

  it("registration: the configured island is in the client registry alongside the host's builder", () => {
    const bundle = readIslandsBundles(fixtureDir);
    expect(bundle).toContain(INJECTED_DTP_ISLAND);
    expect(bundle).toContain("DTP-HOST-CONFIG-MODULE-MARKER");
    // The package default must NOT be what the page mounted — otherwise the
    // host builder would be in the bundle but unreachable from the live panel.
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(countHtmlAttr(html, "data-zfb-island", DEFAULT_DTP_ISLAND)).toBe(0);
    expect(countHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND)).toBe(1);
  });

  it("scanner: the build reports no marker collision and no unmatched marker", () => {
    expect(buildOutput).not.toMatch(/island marker name collision/i);
    expect(buildOutput).not.toMatch(/has no matching registry entry/i);
    expect(buildOutput).not.toMatch(/cannot hydrate both components/i);
  });
});

describe("DTP host override missing: build fails loudly when designTokenPanelConfigModule points at a nonexistent file", () => {
  it("setup: build throws an error naming the resolved absolute path (not a silent fallback to the package default)", { timeout: 180_000 }, () => {
    const fixtureDir = setupFixture({ emptyPages: true });
    enableDesignTokenPanel(fixtureDir);
    enableMissingDesignTokenPanelConfigModule(fixtureDir);
    const resolvedPath = join(fixtureDir, "src/does-not-exist-dtp.ts").split("\\").join("/");

    let thrown: Error | undefined;
    try {
      runZfbBuild(fixtureDir);
    } catch (err) {
      thrown = err as Error;
    }

    expect(thrown).toBeDefined();
    expect(thrown!.message).toContain("designTokenPanelConfigModule");
    expect(thrown!.message).toContain(resolvedPath);
  });
});

describe("DTP off: designTokenPanel false emits no island marker on the page (HARD GATE #3)", () => {
  let fixtureDir: string;

  it("setup: fixture builds with designTokenPanel left at its default (false) + empty pages/", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    // designTokenPanel already ships `false` in the fixture — no mutation needed.
    runZfbBuild(fixtureDir);
  });

  it("no marker: injected /docs/getting-started/ HTML carries neither design-token-panel marker", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).not.toMatch(htmlAttrPattern("data-zfb-island", INJECTED_DTP_ISLAND));
    expect(html).not.toMatch(htmlAttrPattern("data-zfb-island", DEFAULT_DTP_ISLAND));
  });

  it("no shim: injected /docs/getting-started/ HTML carries no toggle-shim script", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).not.toContain("__zdtpToggleShimInstalled");
    expect(html).not.toContain("toggle-design-token-panel");
  });
});

// ---------------------------------------------------------------------------
// DTP host-owned — #4286 (epic #4283 wave 3), closing the coverage gap #4261
// reported: no test exercised a HOST mounting its OWN design-token panel
// through `@takazudo/zudo-doc/design-token-panel-bootstrap` while the package
// panel stayed off. Every OFF-case test above (the #4201 "zdtp-off" gate,
// "DTP off" just above) asserts the ABSENCE of zdtp bytes; none proved a
// host-mounted panel still works. `designTokenPanel: false` + `bundleZdtp:
// true` (#4285) is the fix — this proves it holds for the actual reported
// shape, not just the config-resolution unit tests in `preset.test.ts` /
// `config.test.ts`.
//
// SCOPE, STATED HONESTLY: this is a packed-build, MODULE-GRAPH proof that the
// emitted host chunk resolves the real zdtp loader and never the throwing
// stub — it does not click the panel open in a browser. The runtime
// "toggle → panel appears" half (a resolving loader actually mounting zdtp)
// is covered by the mocked harness in `design-token-panel-bootstrap.test.ts`
// (see that file's `:29-40` for why the mock stands in for the real
// `@takazudo/zdtp` import there). The live-browser probe (#4295) landed as
// the `hostpanel` fixture + `e2e/hostpanel-design-token-panel.spec.ts` —
// see that spec for the click-to-open assertion this file's module-graph
// proof does not make.
// ---------------------------------------------------------------------------

describe("DTP host-owned: designTokenPanel false + bundleZdtp true keeps the real loader for a host-mounted panel", () => {
  let fixtureDir: string;

  it("setup: fixture builds with designTokenPanel left off + chromeBindingsModule host panel + bundleZdtp true", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    enableHostPanelBindings(fixtureDir);
    runZfbBuild(fixtureDir);
  });

  // Assertion 1 (#4201 counterpart, inverted): with the package panel off but
  // `bundleZdtp: true`, zdtp's lazy chunk IS emitted — the real loader, not
  // shadowed. Without `bundleZdtp` this is `[]` (see the "zdtp-off" gate
  // above and the red-proof recorded in the commit body for this file).
  it("bundled: at least one emitted file carries a zdtp chunk marker (the real loader, not the stub)", () => {
    expect(findDistFilesContaining(fixtureDir, ZDTP_CHUNK_MARKERS)).not.toEqual([]);
  });

  // Assertion 2: no emitted file carries the zdtp throwing stub's own message
  // (`plugins/zdtp-loader.ts`'s `DISABLED_LOADER_SOURCE`, the literal #4261
  // symptom — a green build shipping a chunk that throws the moment it's
  // opened). Searches the zdtp-specific prefix, not the generic "is not
  // bundled": the katex and diff stubs legitimately emit that phrase too.
  it("not shadowed: no emitted file contains the zdtp throwing stub's \"@takazudo/zdtp is not bundled\" text", () => {
    expect(findDistFilesContaining(fixtureDir, [ZDTP_DISABLED_MESSAGE_PREFIX])).toEqual([]);
  });

  // Assertion 3: module-graph laziness proof, same technique as the existing
  // DTP laziness pair (`:1757-1790`) — but started from the HOST's own island
  // chunk (found by its marker) rather than the package's entry, since the
  // component under test here is the host's, not the package's.
  it("reachable: a dynamic import() edge from the host panel's own chunk reaches the zdtp payload chunk", () => {
    const hostChunk = findIslandsFileContaining(fixtureDir, "HostPanelBootstrap");
    expect(hostChunk).toBeDefined();

    const zdtpMarkerFile = findIslandsFileContaining(fixtureDir, "tokenpanel-shell");
    expect(zdtpMarkerFile).toBeDefined();

    const graph = buildIslandsImportGraph(fixtureDir);
    const staticClosure = closureOver(hostChunk as string, graph.static);
    // Same "not statically reachable, but one dynamic hop away" shape the
    // package laziness pair proves — the host's own `loadZdtp()` call
    // (`design-token-panel-bootstrap.tsx`'s `import("@takazudo/zudo-doc/zdtp-loader")`)
    // is what creates this edge; it must resolve the real loader, which is
    // only possible when the chunk it points at is truly present (assertion 1).
    expect(staticClosure.has(zdtpMarkerFile as string)).toBe(false);
    const dynamicTargets = new Set<string>();
    for (const file of staticClosure) {
      for (const target of graph.dynamic.get(file) ?? []) dynamicTargets.add(target);
    }
    expect(dynamicTargets.size).toBeGreaterThan(0);
    const reachableViaDynamicHop = [...dynamicTargets].some((target) =>
      closureOver(target, graph.static).has(zdtpMarkerFile as string),
    );
    expect(reachableViaDynamicHop).toBe(true);
  });

  // Assertion 4: the package panel did not mount (neither island name, no
  // shim script — same absence the "DTP off" describe above proves), while
  // the HOST's own island marker IS present, and its client bundle registers
  // it (marker <-> registry match, same structural proof Case DH/DTP use).
  it("host-only: the package panel does not mount, but the host island does — marker present, no shim, registered", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).not.toMatch(htmlAttrPattern("data-zfb-island", INJECTED_DTP_ISLAND));
    expect(html).not.toMatch(htmlAttrPattern("data-zfb-island", DEFAULT_DTP_ISLAND));
    expect(html).not.toContain("__zdtpToggleShimInstalled");
    expect(html).not.toContain("toggle-design-token-panel");

    expectHtmlAttr(html, "data-zfb-island", "HostPanelBootstrap");
    expect(readIslandsBundles(fixtureDir)).toContain("HostPanelBootstrap");
  });
});

// ---------------------------------------------------------------------------
// Case FIP-RETIRED — the Tauri-only FindInPageInit island was removed (#4758).
// A default build must neither emit the old island marker nor ship the
// component in the islands client bundle (proves no stale compiled module is
// still reachable from the package-owned body-end slot).
// ---------------------------------------------------------------------------

describe("FIP retired: injected doc route carries no FindInPageInit island", () => {
  let fixtureDir: string;

  it("setup: fixture builds with empty pages/", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true });
    runZfbBuild(fixtureDir);
  });

  it("no marker: injected /docs/getting-started/ HTML carries no FindInPageInit marker", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).not.toMatch(htmlAttrPattern("data-zfb-island", "FindInPageInit"));
  });

  it("bundle: the emitted islands client bundle does not register FindInPageInit", () => {
    expect(readIslandsBundles(fixtureDir)).not.toContain("FindInPageInit");
  });
});

// ---------------------------------------------------------------------------
// Case HOME — `createHomePageView` adoption on the injected `/[locale]` home
// (S3 #2502, epic #2499). Uses the i18n fixture (symlink method, cheap — NOT
// `npm pack`) because the `/[locale]` home route only exists when a locale is
// configured; the plain `route-injection` fixture has `locales: {}`.
//
// Proves:
//   1. Two intentional output diffs from the pre-#2502 `locale-index.tsx`:
//      the richer GitHub link (inline SVG icon instead of plain text), and
//      (added 2026-07-22, #3074) the `logo:"auto"` default (commit
//      a2ba5188a) rendering the generated `AutoLogo` SVG instead of the
//      masked `bg-fg` div the pre-#2502 markup used. Every other element
//      (hero copy, overview link, SiteTreeNav grid) is unchanged. Reasoning:
//      `locale-index.tsx` before this extraction never rendered a trailing
//      separator after the GitHub link (unlike the default-locale
//      `routes/index.tsx`, which had a stray dangling `<span>/</span>` — an
//      inconsistency this extraction incidentally fixed on the `/` route,
//      which is never injected/tested), so the shared `HomePageView` body
//      reproduces the `/[locale]` markup exactly aside from the SVG and the
//      logo branch.
//   2. `ctx.hostBindings.homeExtras` (wired via `chromeBindingsModule`, same
//      channel as CB #2501) renders inside the hero text column, after the
//      links row.
//   3. The `SiteTreeNav` island wrapper is untouched — `data-zfb-island=
//      "SiteTreeNav"` still appears in the injected locale-home HTML.
// ---------------------------------------------------------------------------

/** Flip `githubUrl` from `false` to a real URL in the i18n fixture's
 *  settings.ts (it ships `false`) so the home hero renders the GitHub link. */
function enableGithubUrl(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    "githubUrl: false,",
    'githubUrl: "https://github.com/example/example",',
  );
  writeFileSync(settingsPath, src);
}

/** Point `chromeBindingsModule` at the i18n fixture's committed
 *  `src/chrome-bindings.tsx` (extended for S3 #2502 with a `homeExtras`
 *  binding) — flips ON the CB #2501 host-callables channel. */
function enableI18nChromeBindingsModule(dir: string): void {
  const settingsPath = join(dir, "src/config/settings.ts");
  const src = readFileSync(settingsPath, "utf-8").replace(
    /packageOwnedRoutes:\s*true,/,
    'packageOwnedRoutes: true,\n  chromeBindingsModule: "./src/chrome-bindings.tsx",',
  );
  writeFileSync(settingsPath, src);
}

describe("HOME home-page: createHomePageView adoption on the injected /[locale] home (S3 #2502)", () => {
  let fixtureDir: string;

  it("setup: i18n fixture builds with githubUrl + chromeBindingsModule (homeExtras) enabled", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: true, fixtureSrc: FIXTURE_I18N_SRC });
    enableGithubUrl(fixtureDir);
    enableI18nChromeBindingsModule(fixtureDir);
    runZfbBuild(fixtureDir);
  });

  it("diff-only-SVG: injected /ja/ home renders the GitHub link with the inline SVG icon", () => {
    const html = readBuiltHtml(fixtureDir, "ja/index.html");
    expectHtmlAttr(html, "href", "https://github.com/example/example");
    // The exact showcase path data (pages/index.tsx) — the reviewed,
    // intentional diff this extraction introduces on the package routes.
    expect(html).toContain("M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59");
    expect(html).toContain(">GitHub</a>");
  });

  it("hero <h1>/description unchanged; hero logo renders the logo:\"auto\" AutoLogo default (#3074)", () => {
    const html = readBuiltHtml(fixtureDir, "ja/index.html");
    // Mirrors the hero <h1> assertion in home-page.test.tsx:106 — keep both in sync.
    // The built HTML is minified, so the quotes around a space-free value like
    // data-zd-site-name=true are dropped; the SSR unit test keeps them.
    expect(html).toMatch(
      /<h1 class="text-heading font-bold mb-vsp-2xs zd-wrap-anywhere" data-zd-site-name=(?:"true"|true)>Route Injection i18n Proof<\/h1>/,
    );
    // logo:"auto" (default, commit a2ba5188a) renders the generated AutoLogo
    // SVG branch, not the masked bg-fg div — mirrors the assertion
    // convention in home-page.test.tsx:69 (semantic data-auto-logo= marker
    // + the sizing class, since `text-fg` alone is too broad — it appears
    // elsewhere in this HTML).
    expect(html).toContain("data-auto-logo=");
    expect(html).toContain("aspect-[1200/630] text-fg");
  });

  it("island: SiteTreeNav still hydrates via the real Island(when: idle) wrapper", () => {
    const html = readBuiltHtml(fixtureDir, "ja/index.html");
    expectHtmlAttr(html, "data-zfb-island", "SiteTreeNav");
  });

  it("homeExtras: hostBindings.homeExtras renders inside the hero, after the links row", () => {
    const html = readBuiltHtml(fixtureDir, "ja/index.html");
    expect(html).toContain("home-extra-marker");
    expect(html).toContain("HOME-EXTRA-MARKER: ja");
    const linksIdx = html.indexOf(">GitHub</a>");
    const extraIdx = html.indexOf("HOME-EXTRA-MARKER: ja");
    expect(linksIdx).toBeGreaterThan(-1);
    expect(extraIdx).toBeGreaterThan(linksIdx);
  });
});

// ---------------------------------------------------------------------------
// Case B — Precedence: stub wins when pages/404.tsx collides (Decision 6).
// ---------------------------------------------------------------------------

describe("A2 precedence: pages/ stub wins over injected route when both claim the same URL", () => {
  let fixtureDir: string;

  it("setup: fixture builds successfully with pages/404.tsx stub present", { timeout: 180_000 }, () => {
    fixtureDir = setupFixture({ emptyPages: false });
    // Should not throw.
    runZfbBuild(fixtureDir);
  });

  it("precedence: dist/404.html contains the stub's unique marker, not the package default", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    // The stub pages/404.tsx outputs this unique marker in the <title> and <h1>.
    expect(html).toContain("STUB-WINS-UNIQUE-MARKER");
    // The package's injected 404 text must NOT appear — stub overrides it.
    expect(html).not.toContain("Page Not Found");
  });

  it("precedence: non-colliding injected route (/docs/getting-started/) still renders", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // No pages/docs/[[...slug]].tsx stub was added → injected route still runs.
    expect(html).toContain("Getting Started");
  });
});

// ---------------------------------------------------------------------------
// Published-package checks exercise the formal prepack tarball without source
// routes. Dependencies are linked separately; runtime routes come from dist.
// ---------------------------------------------------------------------------

/** Pack through the real prepack guards into an owned temporary directory. */
function packPackage(): string {
  const packDir = mkdtempSync(join(tmpdir(), "zudo-doc-pack-"));
  tempDirs.push(packDir);
  // Do NOT parse `--json` stdout — the prepack guards print to stdout and
  // pollute it. Pack to a known dir and find the produced .tgz instead.
  execSync(`npm pack --pack-destination "${packDir}"`, {
    cwd: PKG_ROOT,
    stdio: "pipe",
    encoding: "utf-8",
  });
  const tgz = readdirSync(packDir).find((f) => f.endsWith(".tgz"));
  if (!tgz) throw new Error(`npm pack produced no .tgz in ${packDir}`);
  return join(packDir, tgz);
}

/** Set up a no-`src/` fixture from `fixtureSrc`: extract the packed tarball into
 *  a REAL `node_modules/@takazudo/zudo-doc` dir, symlink every other workspace
 *  dep, empty `pages/`, seed `.zfb/`. Returns the temp fixture dir.
 *
 *  `omitScopedPackages` lists `@takazudo/*` names (unscoped, e.g. `"zdtp"`) to
 *  leave OUT of the fixture. `linkFixtureNodeModules` skips the `@takazudo`
 *  scope entirely, so `linkFixtureScopedPackages` is the single point where
 *  those packages enter the fixture — omitting one there makes it genuinely
 *  unresolvable, which is what the optional-peer build case needs (#4009).
 *  `omitPackages` does the same for unscoped names (e.g. `"katex"`, `"diff"`)
 *  in the `linkFixtureNodeModules` loops (#4209). */
function setupNoSrcFixture(
  fixtureSrc: string,
  tarballPath: string,
  omitScopedPackages: string[] = [],
  omitPackages: string[] = [],
): string {
  const dir = mkdtempSync(join(tmpdir(), "zudo-doc-nosrc-"));
  tempDirs.push(dir);
  cpSync(fixtureSrc, dir, { recursive: true });

  const nm = join(dir, "node_modules");
  mkdirSync(nm);
  // `.bin`, `.pnpm`, preact, zod, yaml, … all needed at build time.
  // yaml comes from the PACKAGE's node_modules under pnpm, not the
  // root — see linkFixtureNodeModules (#3189).
  linkFixtureNodeModules(nm, omitPackages);
  // @takazudo: real dir.
  const scopeDir = join(nm, "@takazudo");
  mkdirSync(scopeDir);
  // @takazudo/zudo-doc: REAL directory extracted from the tarball (npm tars
  // carry a `package/` root → --strip-components=1). This is the published file
  // set: no `src/` or `routes-src/`.
  const pkgDest = join(scopeDir, "zudo-doc");
  mkdirSync(pkgDest);
  execSync(`tar -xzf "${tarballPath}" -C "${pkgDest}" --strip-components=1`, {
    stdio: "pipe",
  });
  // Every other @takazudo/* (root first, then the published manifest's own
  // dependencies) except anything the caller asked to omit.
  linkFixtureScopedPackages(scopeDir, omitScopedPackages);

  // Empty pages/ → injected routes own the URLs.
  mkdirSync(join(dir, "pages"));
  // .zfb seed for the #doc-history-meta import.
  mkdirSync(join(dir, ".zfb"), { recursive: true });
  writeFileSync(join(dir, ".zfb/doc-history-meta.json"), "{}");

  return dir;
}

/** Add a page-backed Wind → Utility reference → Surfaces & borders hierarchy
 *  (EN + JA), a `wind` header section and a `chromeBindingsModule` whose
 *  node-mode definition is typed against the public `sidebar-utils` API (#4551). */
function addNodeBaselineSection(dir: string): void {
  const pages: Array<[string, string, string, string]> = [
    ["wind/index.mdx", "Wind", "風", "description: WIND-DESCRIPTION-SENTINEL\n"],
    ["wind/utility/index.mdx", "Utility reference", "ユーティリティ", ""],
    ["wind/utility/surfaces/index.mdx", "Surfaces & borders", "面と境界線", "description: SURFACES-DESCRIPTION-SENTINEL\n"],
    ["wind/utility/surfaces/background.mdx", "Background color", "背景色", ""],
    ["wind/utility/surfaces/border.mdx", "Border color", "境界線の色", ""],
  ];
  for (const [path, en, ja, extra] of pages) {
    for (const [root, title] of [["src/content/docs", en], ["src/content/docs-ja", ja]] as const) {
      mkdirSync(dirname(join(dir, root, path)), { recursive: true });
      writeFileSync(join(dir, root, path), `---\ntitle: ${JSON.stringify(title)}\nsidebar_position: 1\n${extra}---\n\n${title}\n`);
    }
  }
  writeFileSync(join(dir, "src/sidebar-bindings.tsx"), [
    'import { defineChromeBindings } from "@takazudo/zudo-doc/chrome-bindings";',
    'import type { SidebarDefinition, SidebarsConfig } from "@takazudo/zudo-doc/sidebar-utils";',
    'const childrenMode: SidebarDefinition = { items: [{ type: "autogenerated", dirName: "wind" }], initialPath: [0, 0], initialPathMode: "children" };',
    'const wind: SidebarDefinition = { items: [{ type: "autogenerated", dirName: "wind" }], initialPath: [0, 0], initialPathMode: "node" };',
    "// @ts-expect-error only children/node modes are public",
    'const invalid: SidebarDefinition = { items: [], initialPathMode: "self" };',
    "void childrenMode;",
    "void invalid;",
    "export const chromeBindings = defineChromeBindings({ sidebarsConfig: { wind } satisfies SidebarsConfig });",
    "",
  ].join("\n"));
  const settingsPath = join(dir, "src/config/settings.ts");
  writeFileSync(settingsPath, readFileSync(settingsPath, "utf-8")
    .replace(/headerNav:\s*\[\],/, 'headerNav: [{ label: "Wind", path: "/docs/wind", categoryMatch: "wind" }],')
    .replace(/packageOwnedRoutes:\s*true,/, 'packageOwnedRoutes: true,\n  chromeBindingsModule: "./src/sidebar-bindings.tsx",'));
}

type SerializedSidebarNode = { slug: string; href?: string; occurrenceId: string; children: SerializedSidebarNode[] };
type SerializedSidebar = {
  nodes: SerializedSidebarNode[];
  navigation: { id: string; roots: SerializedSidebarNode[]; parents: Record<string, string | null>; localParentId?: string };
};
/** Decode the native sidebar islands' `data-props` from built (minified) HTML. */
function sidebarIslandProps(html: string): Record<string, SerializedSidebar> {
  const result: Record<string, SerializedSidebar> = {};
  const walk = (node: DefaultTreeAdapterMap["node"]): void => {
    if ("attrs" in node) {
      const attrs = Object.fromEntries(node.attrs.map(({ name, value }) => [name, value]));
      const component = attrs["data-zfb-island"];
      if (component === "SidebarTree" || component === "SidebarToggle") result[component] = JSON.parse(attrs["data-props"]!);
    }
    if ("childNodes" in node) node.childNodes.forEach(walk);
  };
  walk(parse(html));
  return result;
}

describe("S1 no-src: published package (no src/) renders injected routes from compiled dist/routes", () => {
  let tarballPath: string;
  let pkgDest: string;
  let fixtureDir: string;

  it("setup: pack the package and confirm the published shape (compiled routes present, source routes absent)", { timeout: 180_000 }, () => {
    tarballPath = packPackage();
    fixtureDir = setupNoSrcFixture(FIXTURE_I18N_SRC, tarballPath);
    addNodeBaselineSection(fixtureDir);
    pkgDest = join(fixtureDir, "node_modules/@takazudo/zudo-doc");
    expect(existsSync(join(pkgDest, "src"))).toBe(false);
    expect(existsSync(join(pkgDest, "routes-src"))).toBe(false);
    expect(existsSync(join(pkgDest, "dist/routes/docs-slug.js"))).toBe(true);
    expect(existsSync(join(pkgDest, "dist/routes/locale-docs-slug.js"))).toBe(true);
  });

  it("registration: packed compiled chrome imports the canonical DocHistory boundary", () => {
    const chrome = readFileSync(join(pkgDest, "dist/routes/_chrome.js"), "utf-8");
    expect(chrome).toContain('from "../doc-history-area/index.js"');
    expect(chrome).toContain("DocHistoryBoundary");
    expect(chrome).toContain("defineChromeBindings({ DocHistory");
  });

  it("setup: build succeeds from the published package (no src/)", { timeout: 180_000 }, () => {
    runZfbBuild(fixtureDir);
  });

  it("stages no route sources inside the project (compiled dist/routes injected directly, #4838)", () => {
    expect(existsSync(join(fixtureDir, ".zudo-doc"))).toBe(false);
  });

  it("rejects former concrete source subpaths through package exports (#4837)", () => {
    execFileSync(process.execPath, ["--input-type=module", "-e", `
      import assert from 'node:assert/strict';
      for (const path of ['docs-slug.tsx', 'locale-docs-slug.tsx', '_chrome.tsx']) {
        assert.throws(() => import.meta.resolve('@takazudo/zudo-doc/routes-src/' + path),
          { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
      }
      assert.ok(import.meta.resolve('@takazudo/zudo-doc/routes/docs-slug').endsWith('/dist/routes/docs-slug.js'));
    `], { cwd: fixtureDir, stdio: "pipe" });
  });

  it("dynamic: plain /docs/getting-started/ renders from dist/routes/docs-slug.js", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("Getting Started");
    expect(html).toContain("injected-route-render-proof");
  });

  // #2390 (supersedes #2377) — the package chrome's createMdxComponentsBound
  // must wire the host-only MDX components (Details / HtmlPreview / Island) so
  // an INJECTED docs route renders them without the
  // "MDX requires '<X>' to be passed via the 'components' prop" error. This is
  // exercised through the PUBLISHED (no-`src/`, npm-packed) package, so it
  // proves a real consumer gets the compiled route wiring.
  it("mdx-components: <Details> renders a real <details>/<summary> via the injected route", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("<details");
    expect(html).toContain("<summary");
    // The summary label and collapsed body both come from the package Details.
    expect(html).toContain("DETAILS-SUMMARY-MARKER");
    expect(html).toContain("DETAILS-BODY-MARKER: details-render-proof");
  });

  it("mdx-components: <Island> SSR pass-through renders its children", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // The package Island binding is an SSR pass-through, so the child text is
    // present in the rendered HTML.
    expect(html).toContain("ISLAND-PASSTHROUGH-MARKER: island-render-proof");
  });

  it("mdx-components: <HtmlPreview> SSR-renders (title bar + island marker)", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // Title bar text from PreviewBase.
    expect(html).toContain("HTMLPREVIEW-TITLE-MARKER");
    // HtmlPreviewWrapper wraps the bare preview in <Island when="visible">, so
    // the SSR output carries the island marker for the inner hydration target.
    expectHtmlAttr(html, "data-zfb-island", "HtmlPreviewWrapperInner");
  });

  it("dynamic: locale /ja/docs/getting-started/ renders from dist/routes/locale-docs-slug.js", () => {
    // The /[locale]/docs/[[...slug]] injected route — only emitted because the
    // i18n fixture configures a `ja` locale. Proves the compiled locale route
    // resolves its `virtual:*` imports from the packed dist/ tree.
    const html = readBuiltHtml(fixtureDir, "ja/docs/getting-started/index.html");
    expect(html).toContain("はじめに");
    expect(html).toContain("locale-injected-route-render-proof");
  });
  // #4549/#4551: initialPathMode through the packed public surface.
  // #4736: pass the probe file on the CLI and TypeScript 7 exits 1 with
  // TS5112 before typechecking (stdout is the diagnostic; stderr is empty).
  // The fixture directory already contains tsconfig.json, which that error
  // refuses to load. Select a dedicated config with -p instead.
  it("sidebar API: packed declarations expose initialPathMode and reject other modes", { timeout: 120_000 }, () => {
    const declarations = readFileSync(join(pkgDest, "dist/sidebar-utils/index.d.ts"), "utf-8");
    expect(declarations).toMatch(/initialPathMode\?: "children" \| "node"/);
    expect(declarations).toMatch(/scopeRoot\?: "configured" \| "editorial"/);
    const probeConfig = join(fixtureDir, "sidebar-probe.tsconfig.json");
    writeFileSync(
      probeConfig,
      `${JSON.stringify({
        compilerOptions: {
          strict: true,
          skipLibCheck: true,
          module: "esnext",
          moduleResolution: "bundler",
          target: "esnext",
          jsx: "react-jsx",
          jsxImportSource: "@takazudo/zfb/zudo-react",
          noEmit: true,
          // TS7's default. Keeps the probe from adopting ambient @types the
          // original CLI flags did not select, and adds no path aliases.
          types: [],
        },
        files: ["src/sidebar-bindings.tsx"],
      }, null, 2)}\n`,
    );
    const tsc = join(WORKSPACE_ROOT, "node_modules/.bin/tsc");
    const command = `"${tsc}" --noEmit -p "${probeConfig}"`;
    try {
      execSync(command, { cwd: fixtureDir, stdio: "pipe", encoding: "utf-8" });
    } catch (err) {
      const failed = err as { status?: number | null; stdout?: string; stderr?: string };
      throw new Error(
        [
          "packed sidebar declaration probe failed",
          `command: ${command}`,
          `cwd: ${fixtureDir}`,
          `exit: ${String(failed.status)}`,
          "--- stdout ---",
          failed.stdout ?? "",
          "--- stderr ---",
          failed.stderr ?? "",
        ].join("\n"),
      );
    }
  });

  it("sidebar API: the packed builder keeps children mode and adds the node baseline", () => {
    const script = `
      import { buildSidebarNavigation, broaderSidebarScope, sidebarScopeNodes } from "@takazudo/zudo-doc/sidebar-utils";
      const page = (slug, children = []) => ({ slug, label: slug, href: "/docs/" + slug + "/", position: 0, hasPage: true, children });
      const tree = [
        page("guides", [page("guides/intro")]),
        page("wind", [page("wind/utility", [page("wind/utility/surfaces", [page("wind/utility/surfaces/background")])])]),
      ];
      const view = (mode) => buildSidebarNavigation([], "en", "wind", undefined, { wind: { items: [{ type: "autogenerated", dirName: "wind" }], initialPath: [0, 0], ...(mode ? { initialPathMode: mode } : {}) } }, () => tree, ["wind"]);
      const node = view("node");
      const parent = broaderSidebarScope(node.navigation, node.nodes, null);
      const configured = buildSidebarNavigation([], "en", "wind", undefined, { wind: { items: [{ type: "autogenerated", dirName: "wind" }], initialPath: [0, 0], initialPathMode: "node", scopeRoot: "configured" } }, () => tree, ["wind"]);
      const steps = (navigation, nodes) => {
        const result = [];
        let selected = null;
        for (let i = 0; i < 6; i++) {
          const next = broaderSidebarScope(navigation, nodes, selected);
          if (next === null) break;
          result.push(next === "@forest" ? "@forest" : sidebarScopeNodes(navigation, nodes, next).map((n) => n.slug).join(","));
          selected = next;
        }
        return result;
      };
      console.log(JSON.stringify({
        children: view().nodes.map((n) => n.slug),
        node: node.nodes.map((n) => [n.slug, n.href]),
        broader: sidebarScopeNodes(node.navigation, node.nodes, parent).map((n) => n.slug),
        sameContext: node.navigation.id === view().navigation.id,
        configuredNodes: configured.nodes.map((n) => n.slug),
        configuredSteps: steps(configured.navigation, configured.nodes),
        editorialSteps: steps(node.navigation, node.nodes),
        configuredDistinct: configured.navigation.id !== node.navigation.id,
      }));`;
    writeFileSync(join(fixtureDir, "sidebar-api-probe.mjs"), script);
    const out = execSync("node sidebar-api-probe.mjs", { cwd: fixtureDir, encoding: "utf-8" });
    expect(JSON.parse(out)).toEqual({
      children: ["wind/utility/surfaces/background"],
      node: [["wind/utility/surfaces", "/docs/wind/utility/surfaces/"]],
      broader: ["wind/utility"],
      sameContext: true,
      configuredNodes: ["wind/utility/surfaces"],
      configuredSteps: ["wind/utility", "wind"],
      editorialSteps: ["wind/utility", "wind", "@forest"],
      configuredDistinct: true,
    });
  });

  for (const [locale, prefix] of [["en", ""], ["ja", "ja/"]] as const) {
    it(`sidebar data: built ${locale} islands serialize the linked node baseline and full ancestry`, () => {
      const html = readBuiltHtml(fixtureDir, `${prefix}docs/wind/utility/surfaces/background/index.html`);
      const islands = sidebarIslandProps(html);
      expect(Object.keys(islands).sort()).toEqual(["SidebarToggle", "SidebarTree"]);
      const desktop = islands.SidebarTree!;
      expect({ nodes: islands.SidebarToggle!.nodes, navigation: islands.SidebarToggle!.navigation }).toEqual({ nodes: desktop.nodes, navigation: desktop.navigation });
      expect(desktop.nodes.map((node) => node.slug)).toEqual(["wind/utility/surfaces"]);
      expect(desktop.nodes[0]!.href).toBe(`/${prefix}docs/wind/utility/surfaces/`);
      expect(desktop.nodes[0]!.children.map((node) => node.slug)).toEqual(["wind/utility/surfaces/background", "wind/utility/surfaces/border"]);
      const utility = desktop.navigation.parents[desktop.nodes[0]!.occurrenceId]!;
      expect(desktop.navigation.localParentId).toBe(utility);
      const wind = desktop.navigation.roots.find((root) => root.slug === "wind")!;
      expect(wind.href).toBe(`/${prefix}docs/wind/`);
      expect(desktop.navigation.parents[utility]).toBe(wind.occurrenceId);
      expect(desktop.navigation.id.startsWith(`current:${locale}:`)).toBe(true);
      expect(JSON.stringify(islands)).not.toMatch(/DESCRIPTION-SENTINEL|"description"/);
    });
  }
});

it("builds injected routes from a nested workspace package with pnpm-style package symlink (#4267)", { timeout: 180_000 }, () => {
  const tarballPath = packPackage();
  const root = setupNoSrcFixture(FIXTURE_I18N_SRC, tarballPath);
  const rootNm = join(root, "node_modules");
  const packageLink = join(rootNm, "@takazudo/zudo-doc");
  const storePackage = join(rootNm, ".fixture-pnpm/zudo-doc/node_modules/@takazudo/zudo-doc");
  mkdirSync(join(rootNm, ".fixture-pnpm/zudo-doc/node_modules/@takazudo"), { recursive: true });
  renameSync(packageLink, storePackage);
  symlinkSync(storePackage, packageLink);

  const project = join(root, "packages/catalog");
  mkdirSync(project, { recursive: true });
  for (const entry of readdirSync(root)) {
    if (entry === "node_modules" || entry === "packages") continue;
    renameSync(join(root, entry), join(project, entry));
  }
  // A real pnpm workspace consumer declares zudo-doc itself and receives a
  // package-local symlink into the workspace store (#4267). Keep that link:
  // ancestor-only lookup is a different topology and failed in CI when the
  // then-staged route sources imported public @takazudo/zudo-doc subpaths.
  const projectNm = join(project, "node_modules");
  mkdirSync(projectNm, { recursive: true });
  linkFixtureNodeModules(projectNm);
  mkdirSync(join(projectNm, "@takazudo"), { recursive: true });
  for (const entry of readdirSync(join(rootNm, "@takazudo"))) {
    if (entry === "zudo-doc") continue;
    symlinkSync(join(rootNm, "@takazudo", entry), join(projectNm, "@takazudo", entry));
  }
  const projectPackageLink = join(projectNm, "@takazudo/zudo-doc");
  const expectedLinkTarget = relative(dirname(projectPackageLink), storePackage);
  symlinkSync(expectedLinkTarget, projectPackageLink);
  writeFileSync(join(project, "package.json"), JSON.stringify({
    name: "@fixture/catalog",
    private: true,
    dependencies: { "@takazudo/zudo-doc": `file:${tarballPath}` },
  }));
  mkdirSync(join(projectNm, "@workspace/design-system"), { recursive: true });
  writeFileSync(join(project, "node_modules/@workspace/design-system/package.json"), '{"name":"@workspace/design-system","version":"1.0.0"}');

  expect(lstatSync(projectPackageLink).isSymbolicLink()).toBe(true);
  expect(readlinkSync(projectPackageLink)).toBe(expectedLinkTarget);
  expect(realpathSync(projectPackageLink)).toBe(realpathSync(storePackage));
  expect(existsSync(join(projectPackageLink, "routes-src"))).toBe(false);
  expect(existsSync(join(projectPackageLink, "src"))).toBe(false);
  runZfbBuild(project, "dist", join(rootNm, "@takazudo/zfb/bin/zfb.mjs"), true);
  expect(readBuiltHtml(project, "404.html")).toContain("Page Not Found");
  expect(readBuiltHtml(project, "docs/getting-started/index.html")).toContain("Getting Started");
  expect(readBuiltHtml(project, "ja/docs/getting-started/index.html")).toContain("はじめに");
  // #4838: the compiled store-linked dist/routes modules are injected directly.
  expect(existsSync(join(project, ".zudo-doc"))).toBe(false);
});

// ---------------------------------------------------------------------------
// Case COMPILED-ONLY (#4838) — the packed package with BOTH `src/` and
// `routes-src/` absent in the formal tarball after #4837.
// Proves the routes plugin needs nothing but the compiled `dist/routes/*.js`
// graph and never writes a consumer staging directory, both as an extracted
// real directory and behind a pnpm-style store symlink in a nested workspace.
// The fixture turns on the sitemap (and indexing) so the XML and robots text
// endpoints are exercised with real content too.
// ---------------------------------------------------------------------------

function removeRouteSources(pkgDir: string): void {
  expect(existsSync(join(pkgDir, "routes-src"))).toBe(false);
  expect(existsSync(join(pkgDir, "src"))).toBe(false);
  expect(existsSync(join(pkgDir, "dist/routes/docs-slug.js"))).toBe(true);
}

function enableSitemap(projectDir: string): void {
  const settingsPath = join(projectDir, "src/config/settings.ts");
  const source = readFileSync(settingsPath, "utf-8");
  const next = source
    .replace(/sitemap:\s*false,/, "sitemap: true,")
    .replace(/siteUrl:\s*"",/, 'siteUrl: "https://example.com",')
    .replace(/noindex:\s*true,/, "noindex: false,");
  expect(next).not.toBe(source);
  writeFileSync(settingsPath, next);
}

function expectCompiledOnlyOutput(project: string): void {
  expect(readBuiltHtml(project, "404.html")).toContain("Page Not Found");
  const docs = readBuiltHtml(project, "docs/getting-started/index.html");
  expect(docs).toContain("Getting Started");
  expect(docs).toContain("injected-route-render-proof");
  expect(docs).toContain("DETAILS-BODY-MARKER: details-render-proof");
  expectHtmlAttr(docs, "data-zfb-island", "HtmlPreviewWrapperInner");
  const ja = readBuiltHtml(project, "ja/docs/getting-started/index.html");
  expect(ja).toContain("はじめに");
  expect(ja).toContain("locale-injected-route-render-proof");
  const sitemap = readFileSync(join(project, "dist/sitemap.xml"), "utf-8");
  expect(sitemap).toMatch(/^<\?xml/);
  expect(sitemap).toContain("<loc>https://example.com/docs/getting-started/</loc>");
  expect(sitemap).toContain("<loc>https://example.com/ja/docs/getting-started/</loc>");
  const robots = readFileSync(join(project, "dist/robots.txt"), "utf-8");
  expect(robots).toMatch(/^User-agent: \*/m);
  expect(robots).not.toMatch(/^Disallow: \/$/m);
  expect(robots).toContain("Sitemap: https://example.com/sitemap.xml");
  expect(existsSync(join(project, ".zudo-doc"))).toBe(false);
}

describe("COMPILED-ONLY: packed package without src/ or routes-src/ (#4838)", () => {
  it("builds from an extracted real directory with no consumer staging", { timeout: 180_000 }, () => {
    const tarballPath = packPackage();
    const fixtureDir = setupNoSrcFixture(FIXTURE_I18N_SRC, tarballPath);
    removeRouteSources(join(fixtureDir, "node_modules/@takazudo/zudo-doc"));
    enableSitemap(fixtureDir);
    runZfbBuild(fixtureDir);
    expectCompiledOnlyOutput(fixtureDir);
  });

  it("builds from a nested workspace behind a pnpm-style store symlink with no consumer staging", { timeout: 180_000 }, () => {
    const tarballPath = packPackage();
    const root = setupNoSrcFixture(FIXTURE_I18N_SRC, tarballPath);
    const rootNm = join(root, "node_modules");
    const packageLink = join(rootNm, "@takazudo/zudo-doc");
    const storePackage = join(rootNm, ".fixture-pnpm/zudo-doc/node_modules/@takazudo/zudo-doc");
    mkdirSync(dirname(storePackage), { recursive: true });
    renameSync(packageLink, storePackage);
    removeRouteSources(storePackage);
    symlinkSync(storePackage, packageLink);

    const project = join(root, "packages/catalog");
    mkdirSync(project, { recursive: true });
    for (const entry of readdirSync(root)) {
      if (entry === "node_modules" || entry === "packages") continue;
      renameSync(join(root, entry), join(project, entry));
    }
    const projectNm = join(project, "node_modules");
    mkdirSync(join(projectNm, "@takazudo"), { recursive: true });
    linkFixtureNodeModules(projectNm);
    for (const entry of readdirSync(join(rootNm, "@takazudo"))) {
      if (entry === "zudo-doc") continue;
      symlinkSync(join(rootNm, "@takazudo", entry), join(projectNm, "@takazudo", entry));
    }
    const projectPackageLink = join(projectNm, "@takazudo/zudo-doc");
    symlinkSync(relative(dirname(projectPackageLink), storePackage), projectPackageLink);
    writeFileSync(join(project, "package.json"), JSON.stringify({
      name: "@fixture/catalog",
      private: true,
      dependencies: { "@takazudo/zudo-doc": `file:${tarballPath}` },
    }));
    expect(lstatSync(projectPackageLink).isSymbolicLink()).toBe(true);
    expect(realpathSync(projectPackageLink)).toBe(realpathSync(storePackage));
    enableSitemap(project);
    runZfbBuild(project, "dist", join(rootNm, "@takazudo/zfb/bin/zfb.mjs"), true);
    expectCompiledOnlyOutput(project);
  });
});

// ---------------------------------------------------------------------------
// Case OPT-ZDTP — the optional peer `@takazudo/zdtp` must be genuinely optional
// (zudolab/zudo-doc#4009, fixed by #4018).
//
// `@takazudo/zudo-doc` declares `@takazudo/zdtp` as an OPTIONAL peerDependency,
// but from #2660 to #4018 the always-bundled chrome graph statically imported
// `@takazudo/zdtp/constants` — so a consumer that honored `optional: true` and
// never installed it died at esbuild with
// `Could not resolve "@takazudo/zdtp/constants"`, even with
// `designTokenPanel: false`. 5.18.1 shipped that way.
//
// The existing optional-peer reachability guard (a unit test over the import
// GRAPH) did not catch it and could not: it reports which specifiers the graph
// references, not which of them are build-fatal when absent. Only a real build
// against a real install without the package measures that — hence this case.
//
// Fixture: FIXTURE_I18N_SRC as-is; its settings already set
// `designTokenPanel: false`, which is the configuration a consumer who skipped
// the optional peer would run.
// ---------------------------------------------------------------------------

describe("OPT-ZDTP no-zdtp: the published package builds with the optional @takazudo/zdtp peer absent", () => {
  let tarballPath: string;
  let fixtureDir: string;
  let pkgDest: string;

  it("setup: pack + install WITHOUT zdtp, and confirm the preconditions", { timeout: 180_000 }, () => {
    tarballPath = packPackage();
    fixtureDir = setupNoSrcFixture(FIXTURE_I18N_SRC, tarballPath, ["zdtp"]);
    pkgDest = join(fixtureDir, "node_modules/@takazudo/zudo-doc");

    // Precondition 1 — zdtp is genuinely unresolvable from the fixture. Node
    // resolution walks up from the REAL (tarball-extracted) package dir, and
    // `setupNoSrcFixture`'s @takazudo loop is the only thing that would have
    // put it there, so skipping it there is enough. Without this assertion the
    // whole case could pass simply because zdtp was still installed.
    expect(existsSync(join(fixtureDir, "node_modules/@takazudo/zdtp"))).toBe(false);

    // Precondition 2 — the PACKED artifact carries the fix, and only the fix:
    // no static `/constants` edge (#4018 vendored those constants), but the
    // lazy zdtp import is still there — since #4201 routed through the
    // package-owned `@takazudo/zudo-doc/zdtp-loader` re-export. Without the
    // second half a green build would also be satisfied by deleting the panel
    // outright.
    const bootstrap = readFileSync(
      join(pkgDest, "dist/design-token-panel-bootstrap.js"),
      "utf-8",
    );
    expect(bootstrap).toContain('./design-token-panel-bootstrap-controller.js');
    expect(bootstrap).toContain('./design-token-panel-bootstrap-island.js');
    const controller = readFileSync(join(pkgDest, "dist/design-token-panel-bootstrap-controller.js"), "utf-8");
    expect(bootstrap + controller).not.toContain("@takazudo/zdtp/constants");
    expect(controller).toContain('import("@takazudo/zudo-doc/zdtp-loader-gate")');
    const gate = readFileSync(join(pkgDest, "dist/zdtp-loader-gate.js"), "utf-8");
    expect(gate).not.toContain("@takazudo/zdtp");
    const realLoader = readFileSync(join(pkgDest, "dist/zdtp-loader.js"), "utf-8");
    expect(realLoader).toContain('from "@takazudo/zdtp"');
  });

  it("build: `zfb build` succeeds with zdtp absent from node_modules", { timeout: 180_000 }, () => {
    runZfbBuild(fixtureDir);
  });

  it("non-vacuous: the zdtp-less build actually rendered a doc page", () => {
    // Guards against a "build succeeded" that emitted nothing.
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("Getting Started");
    expect(html).toContain("injected-route-render-proof");
  });
});

// ---------------------------------------------------------------------------
// Case OPT-KATEX-DIFF — the optional peers `katex` and `diff` must be genuinely
// optional when `math` and `docHistory` are off (zudolab/zudo-doc#4209, from
// #4206). Both are reachable from the always-bundled route graph
// (`mdx-components → math-block`, `_chrome → doc-history`); until #4209 math-block
// imported katex statically and doc-history used a bare `await import("diff")`,
// so a consumer without them died with `Could not resolve "katex"/"diff"`.
// Both now use a rejection-handled `import(...).then(onFulfilled, onRejected)`,
// which esbuild tolerates when the package is absent (#4015 precedent).
//
// Fixture: FIXTURE_I18N_SRC as-is — its settings already set `math: false` and
// `docHistory: false`. One combined case (each packed build costs ~a minute);
// the per-peer precondition assertions name which peer regressed.
// ---------------------------------------------------------------------------

describe("OPT-KATEX-DIFF no-katex-diff: the published package builds with the optional katex + diff peers absent", () => {
  let tarballPath: string;
  let fixtureDir: string;
  let pkgDest: string;
  let buildLog = "";

  it("setup: pack + install WITHOUT katex and diff, and confirm the preconditions", { timeout: 180_000 }, () => {
    tarballPath = packPackage();
    fixtureDir = setupNoSrcFixture(FIXTURE_I18N_SRC, tarballPath, [], ["katex", "diff"]);
    pkgDest = join(fixtureDir, "node_modules/@takazudo/zudo-doc");

    // Precondition 1 — both peers genuinely unresolvable from the fixture.
    expect(existsSync(join(fixtureDir, "node_modules/katex")), "katex must be absent").toBe(false);
    expect(existsSync(join(fixtureDir, "node_modules/diff")), "diff must be absent").toBe(false);
    expect(existsSync(join(pkgDest, "node_modules/katex")), "katex must be absent (package-local)").toBe(false);
    expect(existsSync(join(pkgDest, "node_modules/diff")), "diff must be absent (package-local)").toBe(false);

    // Precondition 2 — the PACKED artifacts carry the rejection-handled shape
    // (and no static edge), so a green build is attributable to the fix.
    // Since #4651 math-block reaches katex only through the package-owned
    // `@takazudo/zudo-doc/katex-loader` (which the preset shadows with a
    // throwing virtual module when `math` is off); the loader itself keeps the
    // rejection-handled `import("katex")` for `math: true` without katex.
    // MDX binds `math-block/bundled.js` (the gate). The public
    // `math-block/index.js` loads the real loader so a direct Node render
    // still uses an installed katex peer (#4572) without putting that edge
    // on the chrome graph.
    const mathBundled = readFileSync(join(pkgDest, "dist/math-block/bundled.js"), "utf-8");
    expect(mathBundled, "MDX math-block must not import katex statically").not.toMatch(/from\s*["']katex["']/);
    expect(mathBundled, "MDX math-block must not import bare katex at all").not.toMatch(/import\(\s*["']katex["']/);
    expect(mathBundled, "MDX math-block must load the katex gate via import(...).then(ok, onRejected)").toMatch(
      /import\("@takazudo\/zudo-doc\/katex-loader-gate"\)\.then\([^;]*?,\s*\(\)\s*=>/,
    );
    const mathPublic = readFileSync(join(pkgDest, "dist/math-block/index.js"), "utf-8");
    expect(mathPublic, "public math-block must not import bare katex").not.toMatch(/import\(\s*["']katex["']/);
    expect(mathPublic, "public math-block must load the real loader").toMatch(/katex-loader/);
    const katexGate = readFileSync(join(pkgDest, "dist/katex-loader-gate.js"), "utf-8");
    expect(katexGate, "the default gate must not mention katex").not.toMatch(/["']katex["']/);
    const katexLoader = readFileSync(join(pkgDest, "dist/katex-loader.js"), "utf-8");
    expect(katexLoader, "katex-loader must not import katex statically").not.toMatch(/from\s*["']katex["']/);
    expect(katexLoader, "katex-loader must load katex via import(\"katex\").then(ok, onRejected)").toMatch(
      /import\("katex"\)\.then\([^;]*?,\s*\(\)\s*=>/,
    );
    // Since #4652 doc-history reaches diff the same way, through the
    // package-owned `@takazudo/zudo-doc/diff-loader` (shadowed when
    // `docHistory` is off); the loader keeps the rejection-handled
    // `import("diff")` for `docHistory: true` without diff.
    const docHistory = readFileSync(join(pkgDest, "dist/doc-history/index.js"), "utf-8");
    expect(docHistory, "doc-history must not import diff statically").not.toMatch(/from\s*["']diff["']/);
    expect(docHistory, "doc-history must not import bare diff at all").not.toMatch(/import\(\s*["']diff["']/);
    expect(docHistory, "doc-history must load the diff gate via import(...).then(ok, onRejected)").toMatch(
      /import\("@takazudo\/zudo-doc\/diff-loader-gate"\)\.then\([^;]*?,\s*\(\)\s*=>/,
    );
    const diffGate = readFileSync(join(pkgDest, "dist/diff-loader-gate.js"), "utf-8");
    expect(diffGate, "the default gate must not mention diff").not.toMatch(/["']diff["']/);
    const diffLoader = readFileSync(join(pkgDest, "dist/diff-loader.js"), "utf-8");
    expect(diffLoader, "diff-loader must not import diff statically").not.toMatch(/from\s*["']diff["']/);
    expect(diffLoader, "diff-loader must load diff via import(\"diff\").then(ok, onRejected)").toMatch(
      /import\("diff"\)\.then\([^;]*?,\s*\(\)\s*=>/,
    );
  });

  it("build: `zfb build` succeeds with katex and diff absent from node_modules", { timeout: 180_000 }, () => {
    buildLog = runZfbBuild(fixtureDir);
  });

  // #4651 (from #4648): with `math` off the preset's katex-loader plugin shadows
  // `@takazudo/zudo-doc/katex-loader`, so the bundler never tries to resolve
  // the absent `katex` — the importer sits under node_modules here, which is
  // exactly the shape an `addAlias` (tsconfig paths) shadow would miss.
  it("no UNRESOLVED_IMPORT / Could not resolve warning mentions katex", () => {
    const katexLines = buildLog
      .split("\n")
      .filter((line) => /UNRESOLVED_IMPORT|Could not resolve/.test(line) && /katex/.test(line));
    expect(katexLines, buildLog).toEqual([]);
  });

  // #4652: same for diff — with `docHistory` off the preset's diff-loader
  // plugin shadows `@takazudo/zudo-doc/diff-loader`, so the absent `diff` is
  // never resolved. Matching the quoted specifier avoids unrelated "diff" text.
  it("no UNRESOLVED_IMPORT / Could not resolve warning mentions diff", () => {
    const diffLines = buildLog
      .split("\n")
      .filter((line) => /UNRESOLVED_IMPORT|Could not resolve/.test(line) && /["'`]diff["'`]|diff-loader/.test(line));
    expect(diffLines, buildLog).toEqual([]);
  });

  it("non-vacuous: the katex/diff-less build actually rendered a doc page", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("Getting Started");
    expect(html).toContain("injected-route-render-proof");
  });
});

// ---------------------------------------------------------------------------
// Case OPT-KATEX-MATH — `math: true` with the optional `katex` peer absent
// (#4651). The preset does NOT shadow the katex-loader when math is on, so the
// loader's rejection-handled `import("katex")` is what the bundler sees: the
// build must still succeed for ordinary pages (no static edge makes the absent
// peer fatal), and a page that actually renders `<MathBlock>` must fail with
// math-block's clear missing-katex message rather than an opaque crash.
// ---------------------------------------------------------------------------

describe("OPT-KATEX-MATH math-on-no-katex: math: true with the optional katex peer absent", () => {
  let tarballPath: string;
  let fixtureDir: string;
  let buildLog = "";

  it("setup: pack + install WITHOUT katex, with math: true", { timeout: 180_000 }, () => {
    tarballPath = packPackage();
    fixtureDir = setupNoSrcFixture(FIXTURE_I18N_SRC, tarballPath, [], ["katex"]);
    const pkgDest = join(fixtureDir, "node_modules/@takazudo/zudo-doc");
    expect(existsSync(join(fixtureDir, "node_modules/katex")), "katex must be absent").toBe(false);
    expect(existsSync(join(pkgDest, "node_modules/katex")), "katex must be absent (package-local)").toBe(false);

    const settingsPath = join(fixtureDir, "src/config/settings.ts");
    const settings = readFileSync(settingsPath, "utf-8");
    expect(settings).toMatch(/math:\s*false,/);
    writeFileSync(settingsPath, settings.replace(/math:\s*false,/, "math: true,"));
  });

  it("build: ordinary pages build with math: true and katex absent", { timeout: 180_000 }, () => {
    buildLog = runZfbBuild(fixtureDir);
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("injected-route-render-proof");
    // Observed (#4651): with math on, Rolldown DOES warn
    // `[UNRESOLVED_IMPORT] Could not resolve 'katex' in …/dist/katex-loader.js`
    // — a true signal here, since the site asked for math without the peer.
    // The only bare katex edge it may name is the loader's, never math-block's.
    const katexLines = buildLog
      .split("\n")
      .filter((line) => /UNRESOLVED_IMPORT|Could not resolve/.test(line) && /katex/.test(line));
    for (const line of katexLines) expect(line).toContain("dist/katex-loader.js");
  });

  // Observed (#4651, unchanged from #4209): zfb treats a render throw as a
  // failed page, so the build fails — but at the renderer step, naming the
  // page and math-block's own message, not as a bundler resolution error.
  it("render: a <MathBlock> page fails the build with the missing-katex message", { timeout: 180_000 }, () => {
    writeFileSync(
      join(fixtureDir, "src/content/docs/getting-started/math.mdx"),
      "---\ntitle: Math\n---\n\n<MathBlock latex=\"x^2\" block />\n",
    );
    let failure = "";
    try {
      runZfbBuild(fixtureDir, "dist-math");
    } catch (err) {
      failure = (err as Error).message;
    }
    expect(failure, "the build must fail on the <MathBlock> page").not.toBe("");
    expect(failure).toContain('MathBlock requires the optional peer "katex": install it and set math: true');
    expect(failure).toContain("/docs/getting-started/math");
  });
});

// ---------------------------------------------------------------------------
// Case TM — target-manifest confirm (epic zudolab/zudo-doc#2651 Wave 5, #2659).
//
// The locked 17-file minimal-scaffold manifest (#2653 decision wave; grew
// 13 → 17 when the default favicon set shipped, epic #3184 / #3186):
//
//   zfb.config.ts  package.json  tsconfig.json  CLAUDE.md  .gitignore  .npmrc
//   pnpm-workspace.yaml
//   pages/index.tsx                       — 1-line re-export
//   pages/docs/[[...slug]].tsx            — self-contained doc stub (REQUIRED)
//   src/content/docs/getting-started/{index,introduction,installation}.mdx
//   src/styles/global.css                 — ~22 ln
//   public/{favicon.svg,favicon.ico,favicon-16x16.png,favicon-32x32.png}
//
// committed verbatim at fixtures/target-manifest/ (17 files, guarded by the
// "group 6" file-count test below). Built from the NPM-PACKED package (mirrors
// Case S1's `packPackage()`/tarball-extraction flow, not the cheap workspace
// symlink `setupFixture()` used by Cases A–DTP/HOME/B) so the confirm proof
// exercises the PUBLISHED shape a real `create-zudo-doc` consumer gets —
// including the #2656 consumer-level regression proof this section owns per
// packages/zudo-doc/CLAUDE.md ("Shipped ambient type shims" section): the
// self-referencing `import("@takazudo/zudo-doc/factory-context")` specifier in
// the generated `virtual-modules.d.ts`, resolved from inside a consumer's
// node_modules.
//
// Six assertion groups (see #2659):
//   1. `zfb build` succeeds; real HTML for /, /docs/getting-started/, /404,
//      /sitemap.xml.
//   2. Island-set diff: the self-contained doc stub vs. the SAME fixture with
//      the stub removed (injected route owns the URL) — isolates exactly one
//      variable (stub vs. no-stub) under IDENTICAL settings, unlike diffing
//      against the unrelated route-injection fixture (which ships different
//      feature flags, e.g. mermaid:false vs. zudoDoc()'s mermaid:true default).
//   3. `zfb check` (tsc) passes with the 5-line tsconfig + pages/ included.
//   4. `zfb dev` renders / and /docs/getting-started/ (200 + content marker).
//   5. Computed-token smoke on built CSS (theme.css contract).
//   6. Fixture file count == 17 (guards floor creep).
//
// *** RESOLVED as of zfb 2.7.1 — the collision warning is now ASSERTED ABSENT ***
// Until zfb 2.7.1, every build of this fixture logged `island marker name
// collision: "ConfiguredDesignTokenPanelBootstrap"`. Cause: this fixture's
// `pages/index.tsx` re-exports `@takazudo/zudo-doc/routes/index`, so the
// compiled `dist/routes/_chrome.js` → `dist/routes/_design-token-panel-bootstrap.js`
// graph is scanned alongside the published `node_modules/@takazudo/zudo-doc/
// routes-src/` file the injected route resolves to — the same component
// reached zfb's island scanner from two files, and the scanner keyed islands by
// marker name rather than resolved component identity. It was benign (zfb kept
// the published `routes-src/` file and the surviving registry entry matched
// every emitted marker) but unconditional, which is why this fixture could not
// assert a collision-free build. See "TM group 2b" below for the fuller
// explanation.
// Decision (tolerate + file upstream) recorded on zudolab/zudo-doc#3418;
// upstream issue Takazudo/zudo-front-builder#2441, fixed by PR #2442,
// released in zfb 2.7.1 and adopted here (zudolab/zudo-doc#3433).
// The setup test of "TM build+check+css" now asserts the warning is absent.
//
// The fix dedupes by resolved component identity. Since #4838 the injected
// route IS the compiled `node_modules/@takazudo/zudo-doc/dist/routes/*.js`
// module, so the re-export stub and the injected route reach the same `dist/`
// files and there is no second (routes-src) copy of the component to dedupe.
// The collision-free assertion below still guards that single identity.
//
// Accepted upstream trade-off: two GENUINELY DIFFERENT components shipped by
// the SAME package under one marker name are now silently deduped too. Only a
// cross-package name collision still warns. So zfb can no longer tell us if
// this package ever collides two real components — our own tests are the only
// guard for that.
// Flipping this fixture to assert a collision-free build, once the upstream
// fix ships and zfb is bumped here: zudolab/zudo-doc#3433.
// ---------------------------------------------------------------------------

/** Set up a target-manifest fixture instance: copy the locked-manifest fixture
 *  source verbatim, extract the packed tarball into a REAL
 *  `node_modules/@takazudo/zudo-doc` (published shape — no `src/`, WITH
 *  `routes-src/`), and symlink every other workspace dep (mirrors
 *  `setupNoSrcFixture` above, but preserves the fixture's own `pages/`
 *  content instead of forcing it empty — the locked manifest's `pages/` IS
 *  the thing under test). `options.removeDocStub` strips
 *  `pages/docs/[[...slug]].tsx` — the negative-guard / apples-to-apples
 *  island-diff baseline variant, proving the stub (not just
 *  `packageOwnedRoutes`) is what's under test.
 *
 *  `options.designTokenPanelConfigModule` writes a host PanelConfig builder
 *  into the temp copy and points the setting at it — the #3414 variant. It is
 *  written HERE rather than committed to the fixture source because group 6
 *  pins that source at exactly 17 files. Returns the temp fixture dir. */
function setupTargetManifestFixture(
  tarballPath: string,
  options: { removeDocStub?: boolean; designTokenPanelConfigModule?: boolean } = {},
): string {
  const dir = mkdtempSync(join(tmpdir(), "zudo-doc-target-manifest-"));
  tempDirs.push(dir);
  cpSync(TARGET_MANIFEST_FIXTURE_SRC, dir, { recursive: true });

  const nm = join(dir, "node_modules");
  mkdirSync(nm);
  linkFixtureNodeModules(nm);
  const scopeDir = join(nm, "@takazudo");
  mkdirSync(scopeDir);
  // @takazudo/zudo-doc: REAL directory extracted from the tarball — the
  // published file set (no `src/` or `routes-src/`), same as Case S1.
  const pkgDest = join(scopeDir, "zudo-doc");
  mkdirSync(pkgDest);
  execSync(`tar -xzf "${tarballPath}" -C "${pkgDest}" --strip-components=1`, {
    stdio: "pipe",
  });
  linkFixtureScopedPackages(scopeDir);

  if (options.removeDocStub) {
    rmSync(join(dir, "pages/docs"), { recursive: true, force: true });
  }

  if (options.designTokenPanelConfigModule) {
    writeFileSync(
      join(dir, "src/design-token-panel-config.ts"),
      `export function buildDesignTokenPanelConfig(mode: "light" | "dark") {
  return {
    storagePrefix: "tm-host-tweak",
    consoleNamespace: "tmHost",
    modalClassPrefix: "tm-host-panel-modal",
    schemaId: "tm-host-tokens/v1",
    exportFilenameBase: "tm-host-tokens",
    tabs: [
      {
        id: "tm-host-tab",
        label: "${TM_DTP_HOST_MARKER}",
        tiers: [
          {
            id: "tm-host-tier",
            label: \`Host Tier (\${mode})\`,
            items: [
              {
                id: "tm-host-token",
                cssVar: "--tm-host-token",
                label: "Host Token",
                default: "1rem",
                type: { kind: "length", step: 0.1, unit: "rem" },
              },
            ],
          },
        ],
      },
    ],
  };
}
`,
    );
    const configPath = join(dir, "zfb.config.ts");
    writeFileSync(
      configPath,
      readFileSync(configPath, "utf-8").replace(
        /designTokenPanel:\s*true,/,
        'designTokenPanel: true,\n    designTokenPanelConfigModule: "./src/design-token-panel-config.ts",',
      ),
    );
  }

  return dir;
}

/** Run `zfb check` in `dir`, throwing (with the combined output) on non-zero
 *  exit — assertion group 3's `tsc --noEmit` + content-schema gate. */
function runZfbCheck(dir: string): string {
  const opts: ExecSyncOptions = {
    cwd: dir,
    env: { ...process.env, SKIP_DOC_HISTORY: "1" },
    stdio: "pipe",
    encoding: "utf-8",
  };
  try {
    return execSync(`./node_modules/.bin/zfb check 2>&1`, opts) as string;
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    throw new Error(
      `zfb check failed in ${dir}:\n${e.stdout ?? ""}\n${e.stderr ?? ""}\n${e.message ?? ""}`,
    );
  }
}

/** Boot `zfb dev` in `dir` on `port`, polling combined stdout/stderr for the
 *  "ready on" banner (or the process exiting early) before resolving. Removes
 *  any stale `dist/` first — `zfb dev` serves a stale `dist/` statically
 *  instead of live-rendering (spike #2652 finding; load-bearing for every dev
 *  probe in this section). Ports 4615–4625 per the confirm-gate brief. Returns
 *  a `{ port, kill }` controller; callers call `kill()` explicitly, with
 *  `afterAll`'s sweep as a safety net. */
async function startZfbDev(dir: string, port: number): Promise<{ port: number; kill: () => void }> {
  rmSync(join(dir, "dist"), { recursive: true, force: true });

  let output = "";
  const child = spawn("./node_modules/.bin/zfb", ["dev", "--port", String(port)], {
    cwd: dir,
    env: { ...process.env, SKIP_DOC_HISTORY: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  devServers.push(child);
  child.stdout?.on("data", (d: Buffer) => {
    output += d.toString();
  });
  child.stderr?.on("data", (d: Buffer) => {
    output += d.toString();
  });

  const deadline = Date.now() + 30_000;
  while (!/ready on/.test(output)) {
    if (child.exitCode !== null) {
      throw new Error(`zfb dev exited early (code ${child.exitCode}) in ${dir}:\n${output}`);
    }
    if (Date.now() > deadline) {
      child.kill();
      throw new Error(`zfb dev did not report ready within 30s in ${dir}:\n${output}`);
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  return {
    port,
    kill: () => {
      if (child.exitCode === null && child.signalCode === null) child.kill();
    },
  };
}

/** curl a dev-server path, returning the HTTP status code. Per the
 *  confirm-gate brief ("Dev probes via curl only"), not `fetch`. */
function curlStatus(port: number, path: string): number {
  const out = execSync(
    `curl -s -o /dev/null -w "%{http_code}" "http://localhost:${port}${path}"`,
    { encoding: "utf-8" },
  );
  return Number(out.trim());
}

/** Poll `path` on a freshly-booted dev server until it returns `wantStatus`
 *  (or the attempt budget is exhausted, in which case it just returns
 *  whatever the last attempt saw). `zfb dev`'s lazy renderer compiles each
 *  route on its FIRST request — the server's "ready on" banner fires before
 *  that per-route compile necessarily settles, so a probe issued immediately
 *  after boot can transiently see a stale/000/wrong status under heavy system
 *  load (observed empirically: reliable in isolation, occasionally flaky when
 *  this file's ~85 other tests already saturated the machine beforehand).
 *  This is a warm-up for the dev PROCESS, not a retry-until-pass on the
 *  assertion under test — callers still assert the final returned status
 *  explicitly. */
function waitForDevStatus(port: number, path: string, wantStatus: number, attempts = 10): number {
  let status = -1;
  for (let i = 0; i < attempts; i++) {
    status = curlStatus(port, path);
    if (status === wantStatus) return status;
    execSync("sleep 0.5");
  }
  return status;
}

/** curl a dev-server path, returning the response body. */
function curlBody(port: number, path: string): string {
  return execSync(`curl -s "http://localhost:${port}${path}"`, { encoding: "utf-8" });
}

/** Extract every `data-zfb-island`/`data-zfb-island-skip-ssr` marker from HTML
 *  as a normalized, quote-insensitive `"data-zfb-island[-skip-ssr]=NAME"`
 *  string — minifyHtml strips attribute quotes in build output
 *  (`data-zfb-island=SiteTreeNav`), so a plain `toContain('="X"')` check would
 *  miss minified matches; this regex accepts quoted, single-quoted, and bare
 *  attribute values uniformly. */
function extractIslandMarkers(html: string): string[] {
  const re = /data-zfb-island(-skip-ssr)?=(?:"([^"]*)"|'([^']*)'|([^\s>]*))/g;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const suffix = m[1] ?? "";
    const value = m[2] ?? m[3] ?? m[4] ?? "";
    out.push(`data-zfb-island${suffix}=${value}`);
  }
  return out;
}

/** Recursively count files under `dir` (fixture file-count guard, group 6). */
function countFilesRecursive(dir: string): number {
  let count = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      count += countFilesRecursive(full);
    } else {
      count += 1;
    }
  }
  return count;
}

// ---------------------------------------------------------------------------
// Group 6 — fixture file count == the locked 17-file manifest.
// ---------------------------------------------------------------------------

describe("TM group 6: fixture file count matches the locked 17-file manifest exactly", () => {
  it("fixtures/target-manifest/ contains exactly 17 files (guards floor creep)", () => {
    expect(countFilesRecursive(TARGET_MANIFEST_FIXTURE_SRC)).toBe(17);
  });
});

// ---------------------------------------------------------------------------
// Groups 1, 3, 5 — build, typecheck, computed-CSS-token smoke.
// ---------------------------------------------------------------------------

describe("TM build+check+css: the locked manifest builds, typechecks, and ships the theme.css token contract", () => {
  let fixtureDir: string;

  it("setup: pack the package and build the target-manifest fixture (with the doc stub)", { timeout: 180_000 }, () => {
    const tarballPath = packPackage();
    fixtureDir = setupTargetManifestFixture(tarballPath);
    const buildOutput = runZfbBuild(fixtureDir);
    // Non-vacuity guard, and it must come FIRST: every assertion below is a
    // NEGATIVE one, so an empty capture would pass them all while proving
    // nothing. runZfbBuild merges stdout+stderr, so a successful build is
    // never silent.
    expect(buildOutput.length).toBeGreaterThan(0);
    // Before #4838 this fixture double-scanned the same components (dist graph
    // + the routes-src/ source the injected route then resolved to), which zfb
    // ≤2.7.0 reported as a marker-name collision on every build. Both paths
    // now reach the same compiled dist/ module, and zfb 2.7.1+ dedupes by
    // resolved component identity, so a collision-free build is asserted —
    // the only end-to-end proof of that identity anywhere: zfb's own coverage
    // stops at the classifier and never runs a real build. If it fails, report upstream
    // (zudolab/zudo-doc#3433, Takazudo/zudo-front-builder#2441) rather than
    // relaxing it — a genuine collision between two DIFFERENT components must
    // still warn.
    expect(buildOutput).not.toMatch(/island marker name collision/i);
    expect(existsSync(join(fixtureDir, ".zudo-doc"))).toBe(false);
  });

  // ---- Group 1 ----

  it("group 1: / (home) renders real HTML via the 1-line re-export of routes/index", () => {
    const html = readBuiltHtml(fixtureDir, "index.html");
    expect(html).toContain("<title>Target Manifest Confirm</title>");
  });

  it("group 1: /docs/getting-started/ renders real HTML via the self-contained doc stub", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).toContain("Getting Started");
    expect(html).toContain("TM-INDEX-MARKER: target-manifest-render-proof");
  });

  it("group 1: the two other starter pages (introduction/installation) also render", () => {
    const introHtml = readBuiltHtml(fixtureDir, "docs/getting-started/introduction/index.html");
    expect(introHtml).toContain("TM-INTRODUCTION-MARKER: target-manifest-render-proof");
    const installHtml = readBuiltHtml(fixtureDir, "docs/getting-started/installation/index.html");
    expect(installHtml).toContain("TM-INSTALLATION-MARKER: target-manifest-render-proof");
  });

  it("group 1: /404 renders the package-default 404 (injected static route)", () => {
    const html = readBuiltHtml(fixtureDir, "404.html");
    expect(html).toContain("Page Not Found");
  });

  it("group 1: /sitemap.xml is emitted and lists the doc routes (injected static route, sitemap:true)", () => {
    const xml = readBuiltHtml(fixtureDir, "sitemap.xml");
    expect(xml).toContain("<loc>/</loc>");
    expect(xml).toContain("<loc>/docs/getting-started</loc>");
  });

  // ---- Group 3 ----

  it("group 3: zfb check passes cleanly — 5-line tsconfig extending tsconfig.base.json, pages/ included, no local shim (#2656 consumer proof)", { timeout: 60_000 }, () => {
    const output = runZfbCheck(fixtureDir);
    expect(output).toContain("no errors");
    // Incidental bug flagged on #2653's decision comment: today's OLD
    // generator output fails `zfb check` with a `changelogs` TS2322 — assert
    // zudoDoc()'s DEFAULT_SETTINGS.changelogs (typed `false`, not `boolean`)
    // does NOT resurface it now that `pages/` is actually typechecked.
    expect(output).not.toContain("TS2322");
    expect(output).not.toContain("changelogs");
  });

  // ---- Group 5 ----

  function readBuiltCss(dir: string): string {
    const assetsDir = join(dir, "dist", "assets");
    const cssFile = readdirSync(assetsDir).find((f) => f.endsWith(".css"));
    if (!cssFile) throw new Error(`No built CSS asset found in ${assetsDir}`);
    return readFileSync(join(assetsDir, cssFile), "utf-8");
  }

  it("group 5: built CSS resolves --color-bg / --text-body / --z-index-modal to theme.css's default values", () => {
    const css = readBuiltCss(fixtureDir);
    // theme.css: --color-bg: var(--zd-bg); --text-body: var(--text-scale-md);
    // --z-index-modal: 60; (packages/zudo-doc/src/theme.css).
    expect(css).toContain("--color-bg: var(--zd-bg)");
    expect(css).toContain("--text-body: var(--text-scale-md)");
    expect(css).toContain("--z-index-modal: 60");
    expect(css).toContain("--text-scale-md: 1.2rem");
  });

  it("group 5: the semantic token palette stays closed (no default color utilities leak in)", () => {
    const css = readBuiltCss(fixtureDir);
    // zudo-wind uses the package's explicit semantic color token map. The
    // former framework's built-in red-500 swatch must NOT leak into output —
    // neither as a --color-red-500 custom property nor a .bg-red-500 utility.
    expect(css).not.toContain("--color-red-500");
    expect(css).not.toContain(".bg-red-500");
  });
});

// ---------------------------------------------------------------------------
// Group 2 — island-set diff: self-contained doc stub vs. the SAME fixture
// with the stub removed (injected route owns /docs/getting-started/). Both
// variants share IDENTICAL zfb.config.ts / settings (zudoDoc() defaults +
// designTokenPanel: true) — isolating exactly one variable (stub present vs.
// absent) for a fair diff, unlike comparing against the unrelated
// route-injection fixture (different feature-flag profile, e.g.
// mermaid:false there vs. zudoDoc()'s mermaid:true default here).
//
// *** GATE-2 FINDING — FIXED (#2658 blocking comment → gate-2 fix) ***
// The locked-spec (#2653) self-contained doc stub imports ONLY
// `virtual:zudo-doc-route-context` + `@takazudo/zudo-doc/route-context` +
// `@takazudo/zudo-doc/chrome` — it calls `createChrome(routeCtx)` with NO
// `hostBindings`. Originally, an omitted
// `hostBindings.DesignTokenPanelBootstrap` was a safe no-op in
// `chrome/derive.tsx`'s `deriveBodyEndIslands`, so `designTokenPanel: true`
// produced NO marker at all on stub-rendered pages (the silent-missing-island
// failure mode). FIXED at the package seam: `deriveBodyEndIslands` now
// defaults the slot to the statically-imported package
// `DesignTokenPanelBootstrap`, so EVERY `createChrome` consumer — the stub
// included — mounts the settings-gated island with no explicit wiring. The
// cases below are the regression guard: the stub's island-marker set must
// stay IDENTICAL to the injected-route baseline.
//
// *** #3396 AMENDMENT — the panel island now has TWO shapes ***
// The gate-2 invariant above (both variants mount the settings-gated panel) is
// intact, but the two variants no longer mount the SAME COMPONENT, so their raw
// marker strings differ:
//   - injected route → `ConfiguredDesignTokenPanelBootstrap`, the routes-only
//     wrapper that reads `virtual:zudo-doc-design-token-panel-config` and so
//     honors a host's `designTokenPanelConfigModule`;
//   - self-contained stub → `DesignTokenPanelBootstrap`, the package default
//     bound to the package-default builder.
// This divergence is FORCED, not incidental: importing the virtual specifier
// directly from `chrome/derive.tsx` would make the whole chrome graph
// un-bundleable without the routes plugin active (see ADR #3396), which is
// why the config override lives only in the routes-only wrapper
// (`routes/_design-token-panel-bootstrap.tsx`, published under
// `routes-src/`) and cannot be a public package subpath the stub could
// import. The two components must also carry distinct names or zfb's
// island-marker collision diagnostic drops one.
// The builder cannot be handed across as a prop either — it is a function, so
// it cannot survive the SSR → hydration boundary.
// The diff below therefore NORMALIZES the panel marker (strict everywhere else)
// and asserts each variant's own shape explicitly.
//
// *** #3414 AMENDMENT — the gate-2 invariant is now CONDITIONAL ***
// "The stub's island-marker set equals the injected baseline's" holds only
// while the host sets NO `designTokenPanelConfigModule` — which this fixture
// does not, so every case below is unchanged and still pins the gate-2 fix.
// When the setting IS present, the stub deliberately mounts NO panel island at
// all: both islands share one per-SESSION zdtp latch, so a stub page winning it
// with the package-default builder made the host's builder apply or not
// depending on which page the browser hard-loaded first (#3406).
// `chrome/derive.tsx` therefore drops the slot default under exactly that
// combination. The "TM group 2b" block below is that case — it is a SEPARATE
// fixture build rather than an extra assertion here precisely because the two
// configurations have genuinely different correct answers.
// ---------------------------------------------------------------------------

describe("TM group 2: island-set diff — self-contained doc stub vs. injected-route baseline (designTokenPanel: true)", () => {
  let stubDir: string;
  let baselineDir: string;

  it("setup: build BOTH variants from the same packed tarball (with-stub, no-stub baseline)", { timeout: 180_000 }, () => {
    const tarballPath = packPackage();
    stubDir = setupTargetManifestFixture(tarballPath);
    runZfbBuild(stubDir);
    baselineDir = setupTargetManifestFixture(tarballPath, { removeDocStub: true });
    runZfbBuild(baselineDir);
  });

  it("baseline sanity: no-stub /docs/getting-started/ is rendered by the injected route (not a 404 page)", () => {
    const html = readBuiltHtml(baselineDir, "docs/getting-started/index.html");
    expect(html).toContain("Getting Started");
    expect(html).toContain("TM-INDEX-MARKER: target-manifest-render-proof");
  });

  it("baseline: injected /docs/getting-started/ carries the configured panel marker + a matching client-bundle registry entry", () => {
    const html = readBuiltHtml(baselineDir, "docs/getting-started/index.html");
    expectHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND);
    expect(readIslandsBundles(baselineDir)).toContain(INJECTED_DTP_ISLAND);
  });

  it("home route (both variants): / carries the configured panel marker via the re-export — unaffected by the doc-stub gap", () => {
    // `pages/index.tsx` is a 1-line re-export of `routes/index` in BOTH
    // variants, so both reach the panel island through `routes/_chrome.tsx` —
    // i.e. the configured wrapper, even in the with-stub fixture.
    for (const dir of [stubDir, baselineDir]) {
      const html = readBuiltHtml(dir, "index.html");
      expectHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND);
    }
    expect(readIslandsBundles(stubDir)).toContain(INJECTED_DTP_ISLAND);
  });

  it("island-set diff: the self-contained stub's marker set matches the injected baseline (gate-2 fix; panel marker normalized per #3396)", () => {
    // Fold the two panel shapes onto one token so the set diff stays STRICT
    // for every other island while tolerating the one divergence #3396 forces
    // (see the block header). A stub page that mounted NO panel at all — the
    // original #2658 gate-2 gap — still fails here, because normalization maps
    // a name onto another name, it never invents one.
    const normalize = (markers: string[]): Set<string> =>
      new Set(markers.map((m) => m.split(INJECTED_DTP_ISLAND).join(DEFAULT_DTP_ISLAND)));

    const baselineMarkers = normalize(
      extractIslandMarkers(readBuiltHtml(baselineDir, "docs/getting-started/index.html")),
    );
    const stubMarkers = normalize(
      extractIslandMarkers(readBuiltHtml(stubDir, "docs/getting-started/index.html")),
    );
    const missingFromStub = [...baselineMarkers].filter((m) => !stubMarkers.has(m)).sort();
    const extraInStub = [...stubMarkers].filter((m) => !baselineMarkers.has(m)).sort();
    // Assertion group 2's literal requirement: the stub's distinct marker set
    // equals the baseline's — any drift in EITHER direction fails loudly.
    // (Pre-fix, missingFromStub was exactly
    // ["data-zfb-island=DesignTokenPanelBootstrap"] — the #2658 gate-2 gap.)
    expect(extraInStub).toEqual([]);
    expect(missingFromStub).toEqual([]);
    // The normalization must not be silently doing nothing: the panel island
    // has to be in the set at all, or both sides could be vacuously equal.
    expect(baselineMarkers).toContain(`data-zfb-island=${DEFAULT_DTP_ISLAND}`);
  });

  // Was `it.fails` while the gate-2 gap was open (see the module-header note
  // above); flipped to a plain `it` by the #2658 gate-2 fix, per the marker's
  // own instruction. The registry pairing lives in the "home route" case above
  // (shared islands bundle) — this asserts the stub page's own marker.
  it("doc route carries the PACKAGE-DEFAULT panel marker + a matching registry entry (#2658 gate-2 fix, #3396 shape, #3414 no-config-module case)", () => {
    const html = readBuiltHtml(stubDir, "docs/getting-started/index.html");
    expectHtmlAttr(html, "data-zfb-island", DEFAULT_DTP_ISLAND);
    // The stub reaches the package default, NOT the routes wrapper —
    // `designTokenPanelConfigModule` does not apply to pages rendered by a
    // self-contained stub. This fixture sets NO such module, which is what
    // makes the package default the right thing to mount here: it carries the
    // same builder the wrapper would have, so there is nothing to defer to.
    // With the setting present the correct answer flips to "no island at all" —
    // see "TM group 2b".
    expect(countHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND)).toBe(0);
    // No bundle-substring assertion here: `ConfiguredDesignTokenPanelBootstrap`
    // CONTAINS `DesignTokenPanelBootstrap`, so a `toContain` on the default's
    // name cannot distinguish the two registry entries and would pass even if
    // only the wrapper registered. The collision/unmatched-marker guards in the
    // DTP blocks above are what prove both entries exist.
  });
});

// ---------------------------------------------------------------------------
// Group 2b — the locked manifest WITH `designTokenPanelConfigModule` set: the
// derive-level skip (#3414, fix for #3406).
//
// Same fixture and same stub as group 2, plus a host PanelConfig builder the
// setting points at. The panel is configured once per browser SESSION and both
// islands share that latch, so before #3414 a hard load on the stub page won it
// with the PACKAGE-DEFAULT builder and the host's builder then applied to no
// page in the session — silently, and only on some entry points.
//
// The fix makes `chrome/derive.tsx` skip the package-default slot value when
// this setting is set and the host supplied no explicit
// `chromeBindings.DesignTokenPanelBootstrap`. So the stub page mounts NOTHING
// (a deliberate absence — a host wanting a panel there threads its own
// bootstrap through chromeBindings), and the configured island on the injected
// routes is the genuine first caller from every entry page.
// ---------------------------------------------------------------------------

describe("TM group 2b: designTokenPanelConfigModule — the stub mounts no panel, the injected route carries the host's builder (#3414)", () => {
  let fixtureDir: string;
  let buildOutput: string;

  it("setup: build the locked manifest with the doc stub AND a host designTokenPanelConfigModule", { timeout: 180_000 }, () => {
    const tarballPath = packPackage();
    fixtureDir = setupTargetManifestFixture(tarballPath, {
      designTokenPanelConfigModule: true,
    });
    buildOutput = runZfbBuild(fixtureDir);
  });

  it("the stub-rendered doc route mounts NEITHER panel island (the derive-level skip)", () => {
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    // Sanity: a real doc render, not a 404 — otherwise the absences below
    // would be vacuous.
    expect(html).toContain("TM-INDEX-MARKER: target-manifest-render-proof");
    expect(countHtmlAttr(html, "data-zfb-island", DEFAULT_DTP_ISLAND)).toBe(0);
    // Absent for a second reason: `/` DOES carry this marker (the case below),
    // so its absence here is also what proves the page came from the stub
    // rather than from the injected route quietly taking the URL over.
    expect(countHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND)).toBe(0);
  });

  it("the stub-rendered doc route also carries no pre-hydration toggle shim", () => {
    // The shim queues clicks for a bootstrap to drain. With no panel island on
    // the page there is no drainer, so emitting it would strand every click.
    const html = readBuiltHtml(fixtureDir, "docs/getting-started/index.html");
    expect(html).not.toContain("__zdtpToggleShimInstalled");
  });

  it("the injected route (/) still carries the configured island + the toggle shim", () => {
    const html = readBuiltHtml(fixtureDir, "index.html");
    expectHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND);
    expect(countHtmlAttr(html, "data-zfb-island", DEFAULT_DTP_ISLAND)).toBe(0);
    expect(html).toContain("__zdtpToggleShimInstalled");
  });

  it("the islands bundle carries the HOST's builder, registered against the configured island", () => {
    // The two together are the end-to-end claim: the host's builder is in the
    // bundle AND the island the page mounts is the one that registers — so
    // whichever page the session hard-loads, the builder that reaches the live
    // panel is the host's.
    const bundle = readIslandsBundles(fixtureDir);
    expect(bundle).toContain(TM_DTP_HOST_MARKER);
    expect(bundle).toContain(INJECTED_DTP_ISLAND);
  });

  it("the skip leaves no unmatched marker behind", () => {
    // Dropping a component out of a slot is exactly the shape of mistake that
    // produces an island marker with no registry entry (#2480), so assert zfb
    // saw neither that nor a double-hydration.
    expect(buildOutput).not.toMatch(/has no matching registry entry/i);
    expect(buildOutput).not.toMatch(/cannot hydrate both components/i);
    // Deliberately NOT asserted here: `island marker name collision`. Before
    // #4838 the fixture's `pages/index.tsx` re-export of
    // `@takazudo/zudo-doc/routes/index` reached the COMPILED
    // `dist/routes/_chrome.js` graph while the injected route resolved to the
    // published `routes-src/` source, so the same component reached the
    // scanner from two files (deduped by resolved identity, same name, so the
    // surviving registry entry still matched every emitted marker). Injected
    // routes now use the compiled dist/ module too. Unrelated to #3414 — the emptyPages
    // route-injection fixture, which has no such re-export stub, is where that
    // assertion belongs (and it is asserted there).
  });
});

// ---------------------------------------------------------------------------
// Group 4 — `zfb dev` renders / and /docs/getting-started/ via the locked
// manifest, plus the negative guard the locked spec (#2653) mandates.
// ---------------------------------------------------------------------------

describe("TM group 4: zfb dev renders / and /docs/getting-started/ via the locked manifest", () => {
  let fixtureDir: string;
  let dev: { port: number; kill: () => void } | undefined;

  it("setup: pack + fixture with the doc stub present", { timeout: 180_000 }, () => {
    const tarballPath = packPackage();
    fixtureDir = setupTargetManifestFixture(tarballPath);
  });

  it("dev: boots and / returns 200 via the 1-line re-export stub", { timeout: 60_000 }, async () => {
    dev = await startZfbDev(fixtureDir, 4615);
    // First-hit warm-up (see waitForDevStatus) — the lazy dev renderer
    // compiles each route on its first request, so a probe issued the
    // instant "ready on" appears can transiently race it under load.
    expect(waitForDevStatus(dev.port, "/", 200)).toBe(200);
  });

  it("dev: /docs/getting-started/ returns 200 + content marker via the self-contained doc stub (the load-bearing case)", () => {
    expect(dev).toBeDefined();
    expect(waitForDevStatus(dev!.port, "/docs/getting-started/", 200)).toBe(200);
    expect(curlBody(dev!.port, "/docs/getting-started/")).toContain(
      "TM-INDEX-MARKER: target-manifest-render-proof",
    );
  });

  it("dev: an injected STATIC route (/404) also returns 200 (sanity — static injection was never in question)", () => {
    expect(dev).toBeDefined();
    expect(waitForDevStatus(dev!.port, "/404", 200)).toBe(200);
  });

  it("teardown: kill the dev server", () => {
    dev?.kill();
  });
});

describe("TM group 4: package-injected dev route works without the doc stub", () => {
  let fixtureDir: string;
  let dev: { port: number; kill: () => void } | undefined;

  it("setup: pack + fixture WITHOUT the doc stub (pages/docs/ removed)", { timeout: 180_000 }, () => {
    const tarballPath = packPackage();
    fixtureDir = setupTargetManifestFixture(tarballPath, { removeDocStub: true });
  });

  it("dev: boots and / still returns 200 (only the doc stub was removed)", { timeout: 60_000 }, async () => {
    dev = await startZfbDev(fixtureDir, 4616);
    expect(waitForDevStatus(dev.port, "/", 200)).toBe(200);
  });

  // The package-injected dynamic route is now the current runtime contract.
  // The scaffold stub remains an authoring convenience, but is not required
  // for the package route to render in dev mode.
  it("dev: /docs/getting-started/ renders through the package-injected route without the doc stub", () => {
    expect(dev).toBeDefined();
    expect(waitForDevStatus(dev!.port, "/docs/getting-started/", 200)).toBe(200);
    expect(curlBody(dev!.port, "/docs/getting-started/")).toContain(
      "TM-INDEX-MARKER: target-manifest-render-proof",
    );
  });

  it("teardown: kill the dev server", () => {
    dev?.kill();
  });
});

// v4.2 composition contract: host boundaries win over configured-route defaults
// and suppressed package defaults, but never bypass the package settings gate.
describe.each([true, false])("fixed host panel boundary (enabled=%s)", (enabled) => {
  it("preserves host selection on injected and self-contained routes", { timeout: 180_000 }, () => {
    const dir = setupFixture({ emptyPages: true });
    if (enabled) enableDesignTokenPanel(dir);
    enableDesignTokenPanelConfigModule(dir);
    const settingsPath = join(dir, "src/config/settings.ts");
    writeFileSync(settingsPath, readFileSync(settingsPath, "utf-8").replace(
      /packageOwnedRoutes:\s*true,/,
      'packageOwnedRoutes: true, chromeBindingsModule: "./src/fixed-host-bindings.tsx",',
    ));
    writeFileSync(join(dir, "src/fixed-host-client.tsx"), `"use client";
export function FixedHostPanel() { return <button>fixed host panel</button>; }
`);
    writeFileSync(join(dir, "src/fixed-host-bindings.tsx"), `
import { Island } from "@takazudo/zfb";
import { FixedHostPanel } from "./fixed-host-client";
function HostBoundary() { return <><Island when="load"><FixedHostPanel /></Island></>; }
export const chromeBindings = { DesignTokenPanelBootstrap: HostBoundary };
`);
    writeFileSync(join(dir, "pages/host-stub.tsx"), `
import { routeContext } from "virtual:zudo-doc-route-context";
import { createChromeLoader } from "@takazudo/zudo-doc/chrome";
import { chromeBindings } from "../src/fixed-host-bindings";
const loadPage = createChromeLoader(routeContext, chromeBindings);
export default async function Page(_props, { content }) {
  const { chrome: { BodyEndIslands } } = await loadPage(content);
  return <html><body><BodyEndIslands basePath="/" /></body></html>;
}
`);
    runZfbBuild(dir);
    for (const path of ["docs/getting-started/index.html", "host-stub/index.html"]) {
      const html = readBuiltHtml(dir, path);
      expect(countHtmlAttr(html, "data-zfb-island", "FixedHostPanel")).toBe(enabled ? 1 : 0);
      expect(countHtmlAttr(html, "data-zfb-island", INJECTED_DTP_ISLAND)).toBe(0);
      expect(countHtmlAttr(html, "data-zfb-island", DEFAULT_DTP_ISLAND)).toBe(0);
      expect(html.includes("__zdtpToggleShimInstalled")).toBe(enabled);
      expect(html.includes("fixed host panel")).toBe(enabled);
    }
  });
});
