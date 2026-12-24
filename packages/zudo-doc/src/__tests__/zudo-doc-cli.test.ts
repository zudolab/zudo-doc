// Subprocess coverage for the published `zudo-doc check images` command.
//
// The bin is intentionally copied together with dist/ into an immutable
// snapshot: the command runs on plain Node and must resolve the compiled
// scanner, not the package's TypeScript source.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { CHECK_IMAGES_CLI_SNAPSHOT_PREFIX } from "./in-package-snapshot-prefixes.js";

const PACKAGE_ROOT = resolve(__dirname, "../..");
const SNAPSHOT_PREFIX = join(PACKAGE_ROOT, CHECK_IMAGES_CLI_SNAPSHOT_PREFIX);
const TEMP_PREFIX = "zudo-doc-check-images-cli-";
const tempDirs: string[] = [];

// The exact set of compiled dist/ files reachable from bin/zudo-doc.mjs's four
// static top-level imports (eject, eject-logo, theme-cli, img-src-check),
// traced by hand file-by-file (issue #4246: copying the whole dist/ — 9+MB,
// dominated by 5+MB of bundled theme-pack fonts nothing here touches — blew
// past vitest's 10s default hook timeout on a loaded machine). Anything the
// four barrels import only as `import type` was left out: tsup elides those
// at compile time, so no runtime `import` for them exists in the emitted JS.
// If bin/zudo-doc.mjs's imports change, this list must be re-traced by hand.
const DIST_FILES_FOR_CLI = [
  "eject/index.js",
  "eject-logo/index.js",
  "eject-logo/eject.js",
  "eject-logo/config-rewriter.js",
  "eject-logo/site-name.js",
  "eject-logo/config-parse.js",
  "theme-cli/index.js",
  "theme-cli/list.js",
  "theme-cli/apply.js",
  "theme-cli/registry.js",
  "theme-cli/config-io.js",
  "theme-cli/config-rewriter.js",
  "theme-cli/config-scanner.js",
  "theme-cli/provenance.js",
  "theme-packs-registry/index.js",
  "theme-packs-registry/meta-schema.js",
  "theme-packs-registry/token-manifest.js",
  "theme-packs-registry/validator.js",
  "theme-packs-registry/resolve-enabled-packs.js",
  "theme-packs-registry/build-registry.js",
  "theme-packs-registry/load-registry.js",
  "theme-packs-registry/configured-theme-pack.js",
  "color-scheme-utils.js",
  "config/component-tokens.js",
  "auto-logo/standalone.js",
  "auto-logo/shapes.js",
  "auto-logo/glyphs.js",
  "auto-logo/glyph-geometry.js",
  "auto-logo/render-shape.js",
  "plugins/internal/img-src-check/index.js",
];

let snapshotDir: string;
let binPath: string;

function makeFixture(html: string, files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
  tempDirs.push(dir);
  const dist = join(dir, "dist");
  for (const [relativePath, contents] of Object.entries(files)) {
    const filePath = join(dist, relativePath);
    const parent = resolve(filePath, "..");
    // `mkdirSync` with recursive=true is intentionally used here rather than
    // shelling out, so fixture paths remain confined to this fresh directory.
    mkdirSync(parent, { recursive: true });
    writeFileSync(filePath, contents);
  }
  const pagePath = join(dist, "docs", "index.html");
  mkdirSync(resolve(pagePath, ".."), { recursive: true });
  writeFileSync(pagePath, html);
  return dir;
}

function runCli(args: string[], cwd: string) {
  return spawnSync(process.execPath, [binPath, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, FORCE_COLOR: "0" },
    timeout: 10_000,
  });
}

beforeAll(() => {
  snapshotDir = mkdtempSync(SNAPSHOT_PREFIX);
  cpSync(join(PACKAGE_ROOT, "bin"), join(snapshotDir, "bin"), { recursive: true });
  for (const relativePath of DIST_FILES_FOR_CLI) {
    const destPath = join(snapshotDir, "dist", relativePath);
    mkdirSync(resolve(destPath, ".."), { recursive: true });
    cpSync(join(PACKAGE_ROOT, "dist", relativePath), destPath);
  }
  // `--version` reads the package.json that ships beside bin/.
  cpSync(join(PACKAGE_ROOT, "package.json"), join(snapshotDir, "package.json"));
  binPath = join(snapshotDir, "bin", "zudo-doc.mjs");
  if (!existsSync(join(snapshotDir, "dist", "plugins/internal/img-src-check/index.js"))) {
    throw new Error("CLI snapshot is missing the compiled image scanner");
  }
});

afterAll(() => {
  if (snapshotDir) rmSync(snapshotDir, { recursive: true, force: true });
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("zudo-doc check images", () => {
  it("fails for a broken relative image and names its page, element, and URL", () => {
    const dir = makeFixture('<img src="../assets/missing.png">');
    const result = runCli(["check", "images"], dir);

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      "docs/index.html: img[src] ../assets/missing.png (file does not exist)",
    );
    expect(result.stdout).toContain("Found 1 broken image reference in 1 HTML file after allowlist.");
  });

  it("fails for a broken srcset candidate", () => {
    const dir = makeFixture(
      '<img srcset="/ok.png 1x, /assets/missing.png 2x">',
      { "ok.png": "image" },
    );
    const result = runCli(["check", "images"], dir);

    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      "docs/index.html: img[srcset] /assets/missing.png (file does not exist)",
    );
  });

  it("returns zero with a one-line summary for clean output", () => {
    const dir = makeFixture('<img src="/assets/ok.png">', { "assets/ok.png": "image" });
    const result = runCli(["check", "images"], dir);

    expect(result.status).toBe(0);
    expect(result.stdout.trim().split("\n")).toEqual([
      "No broken image references found (1 HTML file, 1 local reference).",
    ]);
  });

  it("ignores blank and comment lines in an allowlist", () => {
    const dir = makeFixture('<img src="../assets/missing.png">');
    const allowlist = join(dir, "allowlist.txt");
    writeFileSync(
      allowlist,
      "\n# known generated fixture\r\ndocs/index.html:../assets/missing.png\n",
    );
    const result = runCli(["check", "images", "--allowlist", allowlist], dir);

    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(
      "No broken image references found (1 HTML file, 1 local reference; 1 allowlisted).",
    );
    expect(result.stdout).not.toContain("missing.png (file does not exist)");
  });

  it("resolves the configured non-root base", () => {
    const dir = makeFixture('<img src="/docs/assets/ok.png">', { "assets/ok.png": "image" });
    const result = runCli(["check", "images", "--base", "/docs/"], dir);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("No broken image references found");
  });

  it("rejects a missing dist directory with a build-first message", () => {
    const dir = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
    tempDirs.push(dir);
    const result = runCli(["check", "images"], dir);

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}\n${result.stderr}`).toMatch(/run the build first/i);
  });

  it("rejects options outside the check-images contract", () => {
    const dir = makeFixture("");
    const result = runCli(["check", "images", "--unknown"], dir);

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}\n${result.stderr}`).toContain('Unknown option "--unknown".');
  });

  it("documents the check command in top-level and command help", () => {
    const dir = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
    tempDirs.push(dir);

    const top = runCli(["--help"], dir);
    expect(top.status).toBe(0);
    expect(top.stdout).toContain("check images");

    const nested = runCli(["check", "images", "--help"], dir);
    expect(nested.status).toBe(0);
    expect(nested.stdout).toContain("Usage: zudo-doc check images [options]");
  });

  it("accepts the pnpm argument separator before command options", () => {
    const dir = makeFixture('<img src="/assets/ok.png">', { "assets/ok.png": "image" });
    const result = runCli(["check", "images", "--", "--dist", "dist", "--base", "/"], dir);

    expect(result.status).toBe(0);
    expect(result.stdout).toContain("No broken image references found");
  });
});

// #4988 — `help`, the bare groups and `--version` used to report
// "Unknown subcommand" / `action "undefined"` or fall through to help.
describe("zudo-doc top-level dispatch", () => {
  function emptyDir(): string {
    const dir = mkdtempSync(join(tmpdir(), TEMP_PREFIX));
    tempDirs.push(dir);
    return dir;
  }

  it.each([[["help"]], [["--help"]], [["-h"]], [[]]])("%j prints top-level usage and exits 0", (args) => {
    const result = runCli(args, emptyDir());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("zudo-doc <subcommand> [options]");
  });

  it.each([["--version"], ["-v"]])("%s prints the package version and exits 0", (flag) => {
    const pkg = JSON.parse(readFileSync(join(PACKAGE_ROOT, "package.json"), "utf8")) as {
      version: string;
    };
    const result = runCli([flag], emptyDir());
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(pkg.version);
  });

  it.each([
    ["theme", "zudo-doc theme apply <slug>"],
    ["check", "Usage: zudo-doc check images [options]"],
    ["sources", "Usage: zudo-doc sources watch"],
    ["eject", "Usage: zudo-doc eject <component>"],
  ])("bare %s prints that group's usage and exits 1", (group, usage) => {
    const result = runCli([group], emptyDir());
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(usage);
    expect(result.stderr).not.toContain("Unknown subcommand");
    expect(result.stderr).not.toContain("undefined");
  });

  it.each([["theme"], ["check"], ["sources"], ["eject"]])("%s --help prints the group usage and exits 0", (group) => {
    const result = runCli([group, "--help"], emptyDir());
    expect(result.status).toBe(0);
    expect(result.stdout).toContain(`zudo-doc ${group}`);
  });

  it.each([
    [["theme", "bogus"], 'Unknown "theme" action "bogus".'],
    [["check", "bogus"], 'Unknown "check" action "bogus".'],
    [["sources", "bogus"], 'Unknown "sources" action "bogus".'],
    [["bogus"], 'Unknown subcommand "bogus".'],
  ])("%j names the unknown action and exits 1", (args, message) => {
    const result = runCli(args, emptyDir());
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
  });
});
