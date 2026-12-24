import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findContentDirProblems, hasContentFile } from "../index.js";
import searchIndex from "../../../search-index.js";

const dirs: string[] = [];
function project(files: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), "content-dir-check-"));
  dirs.push(root);
  for (const [rel, body] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(join(abs, ".."), { recursive: true });
    writeFileSync(abs, body);
  }
  return root;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("findContentDirProblems (#4988)", () => {
  it("warns when docsDir does not exist", () => {
    const root = project();
    expect(findContentDirProblems({ projectRoot: root, docsDir: "src/content/docs" })).toEqual([
      'zudo-doc: docsDir "src/content/docs" does not exist — no pages will be built from it. Check the path in zfb.config.ts.',
    ]);
  });

  it("warns when a directory has no .md/.mdx files", () => {
    const root = project({ "src/content/docs/readme.txt": "x", "src/content/docs-ja/a/b.mdx": "x" });
    expect(
      findContentDirProblems({
        projectRoot: root,
        docsDir: "src/content/docs",
        locales: { ja: { dir: "src/content/docs-ja" }, de: { dir: "src/content/docs-de" } },
      }),
    ).toEqual([
      'zudo-doc: docsDir "src/content/docs" contains no .md or .mdx files — no pages will be built from it.',
      'zudo-doc: locales.de.dir "src/content/docs-de" does not exist — no pages will be built from it. Check the path in zfb.config.ts.',
    ]);
  });

  it("is silent for populated directories and an empty docsDir", () => {
    const root = project({ "docs/nested/deep/page.md": "x" });
    expect(findContentDirProblems({ projectRoot: root, docsDir: "docs" })).toEqual([]);
    expect(findContentDirProblems({ projectRoot: root, docsDir: "" })).toEqual([]);
  });

  it("ignores content under dot-directories and node_modules", () => {
    const root = project({ "docs/.cache/a.md": "x", "docs/node_modules/b.mdx": "x" });
    expect(hasContentFile(join(root, "docs"))).toBe(false);
  });

  it("the search-index plugin's preBuild logs each problem as a warning", async () => {
    const root = project();
    const warn = vi.fn();
    await searchIndex.preBuild?.({
      projectRoot: root,
      scratchDir: join(root, ".zfb-build"),
      outDir: join(root, "dist"),
      config: {} as never,
      options: { docsDir: "missing-docs", locales: {} },
      logger: { info: vi.fn(), warn, error: vi.fn() } as never,
    } as never);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('docsDir "missing-docs" does not exist');
  });
});
