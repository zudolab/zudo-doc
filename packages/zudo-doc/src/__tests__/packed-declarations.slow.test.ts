// Published-declaration proof for strict consumers (#4934).
//
// A consumer with `skipLibCheck: false` that lists
// node_modules/@takazudo/zudo-doc declarations by their symlink path makes
// TypeScript resolve their imports from that path. Under pnpm's isolated
// layout only the consumer's own direct dependencies and peers are reachable
// there, so a declaration that imports one of zudo-doc's regular
// `dependencies` (17.1.0: `@takazudo/zudo-icons/validate`) fails with TS2307.
//
// The fixture recreates that layout offline from the real packed tarball: the
// package lives in a store directory beside its dependencies, the consumer's
// node_modules holds a symlink to it plus the peers a consumer installs, and
// both TypeScript majors the workspace carries type-check it.

import { afterAll, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { tmpdir } from "node:os";

const PACKAGE_ROOT = resolve(__dirname, "../..");
const WORKSPACE_ROOT = resolve(PACKAGE_ROOT, "../..");
const tempDirs: string[] = [];

/** The documented consumer `files` entries, plus the declarations that reach
 *  the category-icon types directly. */
const STRICT_FILES = [
  "zfb-config-shim.d.ts",
  "virtual-modules.d.ts",
  "dist/config.d.ts",
  "dist/category-icons/index.d.ts",
];

function run(command: string, args: string[], cwd: string, timeout: number) {
  return spawnSync(command, args, { cwd, encoding: "utf8", env: { ...process.env, FORCE_COLOR: "0" }, timeout });
}

function packPackage(): string {
  const packDir = mkdtempSync(join(tmpdir(), "zudo-doc-decl-pack-"));
  tempDirs.push(packDir);
  const result = run("npm", ["pack", "--pack-destination", packDir], PACKAGE_ROOT, 180_000);
  expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
  const tarball = readdirSync(packDir).find((entry) => entry.endsWith(".tgz"));
  if (!tarball) throw new Error(`npm pack produced no tarball in ${packDir}`);
  return join(packDir, tarball);
}

/** First existing install of `name`: the workspace root, then this package. */
function installed(name: string): string {
  for (const nm of [join(WORKSPACE_ROOT, "node_modules"), join(PACKAGE_ROOT, "node_modules")]) {
    try {
      statSync(join(nm, name));
      return join(nm, name);
    } catch {}
  }
  throw new Error(`${name} is not installed in the workspace`);
}

function link(target: string, path: string): void {
  mkdirSync(dirname(path), { recursive: true });
  symlinkSync(relative(dirname(path), target), path);
}

function declarationFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((entry) => entry.endsWith(".d.ts"))
    .map((entry) => join(dir, entry));
}

/** Bare package names a declaration imports or references, comments stripped. */
function importedPackages(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/(?!\/\s*<reference).*$/gm, "");
  const specifiers = [
    ...code.matchAll(/\bfrom\s+["']([^"']+)["']/g),
    ...code.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g),
    ...code.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
    ...code.matchAll(/\/\/\/\s*<reference\s+types=["']([^"']+)["']/g),
  ].map((match) => match[1]!);
  return specifiers
    .filter((specifier) => !specifier.startsWith(".") && !specifier.startsWith("node:"))
    .map((specifier) => specifier.split("/").slice(0, specifier.startsWith("@") ? 2 : 1).join("/"));
}

describe("STRICT-TYPES: packed declarations in an isolated pnpm consumer (#4934)", () => {
  let consumer: string;
  let packageDir: string;

  it("setup: extract the tarball into a pnpm-style store beside its dependencies", { timeout: 240_000 }, () => {
    const tarball = packPackage();
    consumer = mkdtempSync(join(tmpdir(), "zudo-doc-strict-consumer-"));
    tempDirs.push(consumer);
    const store = join(consumer, "node_modules/.pnpm/zudo-doc/node_modules");
    packageDir = join(store, "@takazudo/zudo-doc");
    mkdirSync(packageDir, { recursive: true });
    const extract = run("tar", ["-xzf", tarball, "-C", packageDir, "--strip-components=1"], consumer, 60_000);
    expect(extract.status, extract.stderr).toBe(0);

    const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    // The package's own dependencies are reachable only from the store path.
    for (const name of Object.keys(manifest.dependencies ?? {})) link(installed(name), join(store, name));
    // The consumer declares the package plus the peers these declarations need.
    // `virtual-modules.d.ts` types the design-token-panel module through the
    // optional `@takazudo/zdtp` peer, so this consumer installs it too.
    link(packageDir, join(consumer, "node_modules/@takazudo/zudo-doc"));
    for (const name of ["@takazudo/zfb", "@takazudo/zdtp", "zod"]) {
      link(installed(name), join(store, name));
      link(installed(name), join(consumer, "node_modules", name));
    }
    writeFileSync(join(consumer, "package.json"), JSON.stringify({
      name: "strict-consumer",
      private: true,
      type: "module",
      dependencies: { "@takazudo/zudo-doc": `file:${tarball}`, "@takazudo/zfb": "*", "@takazudo/zdtp": "*", zod: "*" },
    }));
    writeFileSync(join(consumer, "tsconfig.json"), JSON.stringify({
      compilerOptions: {
        strict: true,
        skipLibCheck: false,
        noEmit: true,
        module: "nodenext",
        moduleResolution: "nodenext",
        target: "es2022",
        types: [],
      },
      files: STRICT_FILES.map((file) => `node_modules/@takazudo/zudo-doc/${file}`),
    }));
    for (const file of STRICT_FILES) statSync(join(consumer, "node_modules/@takazudo/zudo-doc", file));
  });

  it("no published declaration imports one of the package's own dependencies", () => {
    const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
    };
    const dependencies = new Set(Object.keys(manifest.dependencies ?? {}));
    const published = [
      ...readdirSync(packageDir).filter((entry) => entry.endsWith(".d.ts")).map((entry) => join(packageDir, entry)),
      ...declarationFiles(join(packageDir, "dist")),
    ];
    expect(published.map((file) => relative(packageDir, file))).toEqual(expect.arrayContaining(STRICT_FILES));
    const offenders = published.flatMap((file) =>
      importedPackages(readFileSync(file, "utf8"))
        .filter((name) => dependencies.has(name))
        .map((name) => `${relative(packageDir, file)} -> ${name}`),
    );
    expect(offenders).toEqual([]);
  });

  for (const bin of ["tsc6", "tsc"]) {
    it(`${bin}: strict type-check of the symlinked declarations passes`, { timeout: 120_000 }, () => {
      const version = run(join(WORKSPACE_ROOT, "node_modules/.bin", bin), ["-v"], consumer, 30_000);
      expect(version.status, version.stderr).toBe(0);
      const result = run(join(WORKSPACE_ROOT, "node_modules/.bin", bin), ["-p", "."], consumer, 120_000);
      expect(result.status, `${version.stdout}${result.stdout}\n${result.stderr}`).toBe(0);
    });
  }
});

afterAll(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
