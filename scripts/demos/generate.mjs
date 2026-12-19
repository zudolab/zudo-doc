#!/usr/bin/env node
// Generate starter-template demo projects through the real, PACKED
// initializer (#4943).
//
// Usage: node scripts/demos/generate.mjs [all|minimal|standard|icon-navs]
//
//   1. builds and packs the candidate packages (history-server, zudo-doc,
//      create-zudo-doc) into <out>/packs/
//   2. installs the packed create-zudo-doc into <out>/runner/ and runs that
//      bin (not the workspace source) in a clean <out>/<template>/ dir
//   3. points the generated project's @takazudo/zudo-doc and history-server
//      dependencies at the tarballs and installs it with pnpm
//   4. commits the project to a fresh git repo with a fixed identity and the
//      source commit's date, so doc-history output is reproducible per revision
//   5. writes <out>/<template>/demo-manifest.json with the actual versions
//
// <out> defaults to $RUNNER_TEMP/zudo-doc-demos or <os tmpdir>/zudo-doc-demos
// and can be set with ZUDO_DOC_DEMOS_DIR; it must be outside this repository.

import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  PACKAGES,
  PROJECT_NAME,
  REPO_ROOT,
  demoPaths,
  isInside,
  packsDir,
  resolveOutRoot,
} from "./config.mjs";
import { demosFromArgv, log, readJson, run, sha256File, writeJson } from "./lib.mjs";

const RESOLVED_PACKAGES = [
  "@takazudo/zudo-doc",
  "@takazudo/zudo-doc-history-server",
  "@takazudo/zfb",
  "@takazudo/zfb-runtime",
  "@takazudo/zfb-md-wasm",
  "typescript",
];

const DEMO_GIT_IDENTITY = {
  GIT_AUTHOR_NAME: "zudo-doc demo",
  GIT_AUTHOR_EMAIL: "demo@zudo-doc.invalid",
  GIT_COMMITTER_NAME: "zudo-doc demo",
  GIT_COMMITTER_EMAIL: "demo@zudo-doc.invalid",
};

function removeInside(outRoot, target) {
  if (!isInside(outRoot, target) || target === outRoot) {
    throw new Error(`refusing to remove ${target}: not inside ${outRoot}`);
  }
  rmSync(target, { recursive: true, force: true });
}

function packCandidates(outRoot) {
  const dest = packsDir(outRoot);
  removeInside(outRoot, dest);
  mkdirSync(dest, { recursive: true });

  run("pnpm", ["build:workspace"]);
  run("pnpm", ["--filter", "create-zudo-doc", "build"]);

  const tarballs = {};
  for (const pkg of PACKAGES) {
    const before = new Set(readdirSync(dest));
    run("pnpm", ["pack", "--pack-destination", dest], { cwd: resolve(REPO_ROOT, pkg.dir) });
    const created = readdirSync(dest).filter((file) => !before.has(file) && file.endsWith(".tgz"));
    if (created.length !== 1) {
      throw new Error(`expected one new tarball for ${pkg.name}, found: ${created.join(", ") || "none"}`);
    }
    const file = resolve(dest, created[0]);
    const { version } = readJson(resolve(REPO_ROOT, pkg.dir, "package.json"));
    tarballs[pkg.name] = { version, file, sha256: sha256File(file) };
  }
  return tarballs;
}

function installRunner(outRoot, createTarball) {
  const runnerDir = resolve(outRoot, "runner");
  removeInside(outRoot, runnerDir);
  mkdirSync(runnerDir, { recursive: true });
  writeJson(resolve(runnerDir, "package.json"), { name: "zudo-doc-demo-runner", private: true });
  run("pnpm", ["add", "--no-frozen-lockfile", `file:${createTarball}`], { cwd: runnerDir });
  const bin = resolve(runnerDir, "node_modules", ".bin", "create-zudo-doc");
  if (!existsSync(bin)) throw new Error(`packed create-zudo-doc bin missing at ${bin}`);
  return bin;
}

function sourceRevision() {
  const commit = run("git", ["rev-parse", "HEAD"], { capture: true });
  const date = run("git", ["log", "-1", "--format=%cI", "HEAD"], { capture: true });
  return { commit, date };
}

function pointDepsAtTarballs(projectDir, tarballs) {
  const pkgPath = resolve(projectDir, "package.json");
  const pkg = readJson(pkgPath);
  const rewritten = [];
  for (const name of ["@takazudo/zudo-doc", "@takazudo/zudo-doc-history-server"]) {
    for (const field of ["dependencies", "devDependencies"]) {
      if (pkg[field]?.[name]) {
        pkg[field][name] = `file:${tarballs[name].file}`;
        rewritten.push(name);
      }
    }
  }
  if (!rewritten.includes("@takazudo/zudo-doc")) {
    throw new Error(`${pkgPath} does not depend on @takazudo/zudo-doc`);
  }
  writeJson(pkgPath, pkg);
  return rewritten;
}

function resolvedVersions(projectDir) {
  const versions = {};
  for (const name of RESOLVED_PACKAGES) {
    const manifest = resolve(projectDir, "node_modules", name, "package.json");
    versions[name] = existsSync(manifest) ? readJson(manifest).version : null;
  }
  return versions;
}

function generateDemo(entry, { outRoot, bin, tarballs, revision }) {
  const paths = demoPaths(outRoot, entry.id);
  removeInside(outRoot, paths.demoDir);
  mkdirSync(paths.demoDir, { recursive: true });

  run(
    bin,
    [PROJECT_NAME, "--template", entry.id, "--yes", "--no-install", "--no-git", "--pm", "pnpm", "--lang", "en"],
    { cwd: paths.demoDir },
  );
  const rewritten = pointDepsAtTarballs(paths.projectDir, tarballs);
  // No lockfile exists yet; CI=true would otherwise default to --frozen-lockfile.
  run("pnpm", ["install", "--no-frozen-lockfile"], { cwd: paths.projectDir });

  const gitEnv = { ...DEMO_GIT_IDENTITY, GIT_AUTHOR_DATE: revision.date, GIT_COMMITTER_DATE: revision.date };
  run("git", ["init", "--quiet", "--initial-branch=main"], { cwd: paths.projectDir });
  run("git", ["add", "--all"], { cwd: paths.projectDir });
  run(
    "git",
    ["-c", "commit.gpgsign=false", "commit", "--quiet", "--message", `Generate ${entry.id} demo`],
    { cwd: paths.projectDir, env: gitEnv },
  );

  const manifest = {
    template: entry.id,
    workerName: entry.workerName,
    url: entry.url,
    projectName: PROJECT_NAME,
    generatedAt: new Date().toISOString(),
    source: revision,
    initializer: { name: "create-zudo-doc", ...tarballs["create-zudo-doc"] },
    tarballs,
    rewrittenDependencies: rewritten,
    resolved: resolvedVersions(paths.projectDir),
    tools: {
      node: process.version,
      pnpm: run("pnpm", ["--version"], { cwd: paths.projectDir, capture: true }),
    },
  };
  writeJson(paths.manifest, manifest);
  log(`${entry.id}: generated ${paths.projectDir}`);
  log(`${entry.id}: resolved ${JSON.stringify(manifest.resolved)}`);
}

function main() {
  const demos = demosFromArgv();
  const outRoot = resolveOutRoot();
  mkdirSync(outRoot, { recursive: true });
  writeFileSync(resolve(outRoot, "README.txt"), "Generated by scripts/demos/generate.mjs in zudolab/zudo-doc. Safe to delete.\n");
  log(`output root: ${outRoot}`);

  const tarballs = packCandidates(outRoot);
  const bin = installRunner(outRoot, tarballs["create-zudo-doc"].file);
  const revision = sourceRevision();
  for (const entry of demos) generateDemo(entry, { outRoot, bin, tarballs, revision });
}

main();
