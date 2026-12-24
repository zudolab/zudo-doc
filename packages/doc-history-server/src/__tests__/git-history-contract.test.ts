import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

describe("./git-history public contract", () => {
  it("keeps the current async and parser exports", async () => {
    const gitHistory = await import("../git-history.js");

    expect(gitHistory).toHaveProperty("getDocHistoryAsync");
    expect(gitHistory).toHaveProperty("getAllFilesFirstLastMetaAsync");
    expect(gitHistory).toHaveProperty("parseHashToPathMap");
    expect(gitHistory).toHaveProperty("parseFirstLastMeta");
    expect(gitHistory).toHaveProperty("collectContentFiles");
    expect(gitHistory).toHaveProperty("isGitRepo");
  });

  it("does not export removed compatibility and sync orchestration APIs", async () => {
    const gitHistory = await import("../git-history.js");

    for (const removed of [
      "getDocHistory",
      "getFileCommitsMetaAsync",
      "getFileCommits",
      "getFirstCommit",
      "getCommitInfo",
      "getFileCommitsMeta",
      "MAX_BUFFER_BYTES",
    ]) {
      expect(gitHistory).not.toHaveProperty(removed);
    }
  });
});

// #4988 — "git not installed" and "not a repository" used to share one hint,
// and git's raw "fatal: not a git repository" line leaked to the terminal.
describe("repo probe hints", () => {
  const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "doc-history-no-repo-"));
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function probe(env: NodeJS.ProcessEnv) {
    const script =
      `process.chdir(${JSON.stringify(dir)});` +
      `const m = await import(${JSON.stringify(join(PKG_ROOT, "src/git-history.ts"))});` +
      "console.log(String(m.isGitRepo()));";
    return spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "-e", script], {
      cwd: PKG_ROOT,
      encoding: "utf-8",
      env: { ...process.env, GIT_CEILING_DIRECTORIES: tmpdir(), ...env },
    });
  }

  it("outside a repository: the git init hint, without git's fatal line", () => {
    const result = probe({});
    expect(result.stdout.trim()).toBe("false");
    expect(result.stderr).toContain("not inside a git repository");
    expect(result.stderr).toContain("git init");
    expect(result.stderr).not.toMatch(/fatal:/);
  });

  it("without git on PATH: an install hint instead of the git init hint", () => {
    const result = probe({ PATH: join(dir, "no-such-bin") });
    expect(result.stdout.trim()).toBe("false");
    expect(result.stderr).toContain("git is not installed");
    expect(result.stderr).not.toContain("git init");
  });
});
