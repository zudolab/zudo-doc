import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import pluralize from "pluralize";

import {
  audit,
  compareTwoStrings,
  findNearDuplicates,
  hasHardIssues,
} from "@takazudo/zudo-doc/tags-audit";
import { settings } from "@/config/settings";
import { tagVocabulary } from "@/config/tag-vocabulary";
import type { TagVocabularyEntry } from "@takazudo/zudo-doc/settings";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = resolve(__dirname, "..", "..");
const CLI = join(REPO_ROOT, "packages", "zudo-doc", "bin", "tags-audit.mjs");
const CONFIG = "src/config/tag-vocabulary.ts";
const NEAR_DUP_HELPERS = {
  singular: pluralize.singular,
  compareTwoStrings,
};

const FIXTURE_VOCAB: readonly TagVocabularyEntry[] = [
  { id: "ai", label: "AI", group: "topic" },
  { id: "type-tutorial", label: "Type: Tutorial", group: "type" },
  { id: "content", label: "Content", group: "topic" },
];

describe("tags-audit — string similarity", () => {
  it("preserves the prior whitespace-insensitive bigram scores", () => {
    expect(compareTwoStrings("", "")).toBe(1);
    expect(compareTwoStrings("foo bar", "foobar")).toBe(1);
    expect(compareTwoStrings("a", "b")).toBe(0);
    expect(compareTwoStrings("healed", "sealed")).toBe(0.8);
    expect(compareTwoStrings("aaaa", "aa")).toBe(0.5);
  });
});

describe("tags-audit — detection", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "tags-audit-"));
  });

  afterEach(() => {
    rmSync(tmpDir, { recursive: true });
  });

  function writeDoc(relPath: string, frontmatter: string, body = "Body.") {
    const full = join(tmpDir, relPath);
    mkdirSync(full.slice(0, full.lastIndexOf("/")), { recursive: true });
    writeFileSync(full, `---\n${frontmatter}\n---\n\n${body}\n`, "utf-8");
  }

  it("flags unknown tags", async () => {
    writeDoc("docs/a.mdx", "title: A\ntags:\n  - totally-made-up");
    const report = await audit({
      rootDir: tmpDir,
      contentDirs: [join(tmpDir, "docs")],
      vocabulary: FIXTURE_VOCAB,
      governance: "warn",
      vocabularyActive: true,
    });
    expect(report.unknowns).toHaveLength(1);
    expect(report.unknowns[0]?.raw).toBe("totally-made-up");
    expect(hasHardIssues(report)).toBe(true);
  });

  it("reports a retired id as unknown without rewriting its frequency", async () => {
    writeDoc("docs/a.mdx", "title: A\ntags:\n  - tutorials");
    const report = await audit({
      rootDir: tmpDir,
      contentDirs: [join(tmpDir, "docs")],
      vocabulary: FIXTURE_VOCAB,
      governance: "warn",
      vocabularyActive: true,
    });
    expect(report.unknowns).toEqual([
      expect.objectContaining({ raw: "tutorials" }),
    ]);
    expect(report.frequency).toMatchObject({ tutorials: 1 });
    expect(report.frequency["type-tutorial"]).toBeUndefined();
  });

  it("reports orphan vocabulary entries", async () => {
    writeDoc("docs/a.mdx", "title: A\ntags:\n  - ai");
    const report = await audit({
      rootDir: tmpDir,
      contentDirs: [join(tmpDir, "docs")],
      vocabulary: FIXTURE_VOCAB,
      governance: "warn",
      vocabularyActive: true,
    });
    expect(report.orphans.sort()).toEqual(["content", "type-tutorial"]);
  });

  it.each(["off", "warn", "strict"] as const)(
    "reports invalid and empty tag IDs as hard issues under governance %s",
    async (governance) => {
      writeDoc("docs/a.mdx", 'title: A\ntags:\n  - "type:tutorial"\n  - ""\n  - Guide\n  - ai');
      const report = await audit({
        rootDir: tmpDir,
        contentDirs: [join(tmpDir, "docs")],
        vocabulary: FIXTURE_VOCAB,
        governance,
        vocabularyActive: true,
      });
      expect(report.invalid.map((issue) => issue.raw)).toEqual(["type:tutorial", "", "Guide"]);
      expect(report.frequency).toEqual({ ai: 1 });
      expect(hasHardIssues(report)).toBe(true);
    },
  );

  it("reports a scalar tags value as invalid instead of wrapping it", async () => {
    writeDoc("docs/a.mdx", "title: A\ntags: type-guide");
    const report = await audit({
      rootDir: tmpDir,
      contentDirs: [join(tmpDir, "docs")],
      vocabulary: FIXTURE_VOCAB,
      governance: "off",
      vocabularyActive: true,
    });
    expect(report.invalid).toEqual([{ file: "docs/a.mdx", raw: "type-guide", reason: "not-a-list" }]);
    expect(report.frequency).toEqual({});
    expect(hasHardIssues(report)).toBe(true);
  });

  it("reports no membership findings for valid unknown IDs under governance off", async () => {
    writeDoc("docs/a.mdx", "title: A\ntags:\n  - totally-made-up");
    const report = await audit({
      rootDir: tmpDir,
      contentDirs: [join(tmpDir, "docs")],
      vocabulary: FIXTURE_VOCAB,
      governance: "off",
      vocabularyActive: true,
    });
    expect(report.unknowns).toEqual([]);
    expect(report.invalid).toEqual([]);
    expect(hasHardIssues(report)).toBe(false);
  });

  it("reports every tag as unknown for an active empty strict vocabulary", async () => {
    writeDoc("docs/a.mdx", "title: A\ntags:\n  - ai");
    writeDoc("docs/b.mdx", "title: B");
    const report = await audit({
      rootDir: tmpDir,
      contentDirs: [join(tmpDir, "docs")],
      vocabulary: [],
      governance: "strict",
      vocabularyActive: true,
    });
    expect(report.unknowns).toEqual([expect.objectContaining({ raw: "ai" })]);
  });

  it("rejects a vocabulary with duplicate IDs", async () => {
    await expect(
      audit({
        rootDir: tmpDir,
        contentDirs: [join(tmpDir, "docs")],
        vocabulary: [
          { id: "ai", label: "AI" },
          { id: "ai", label: "Artificial intelligence" },
        ],
        governance: "warn",
        vocabularyActive: true,
      }),
    ).rejects.toThrow(/Duplicate tag ID "ai"/);
  });

  it("detects plural-vs-singular near-duplicate pairs", () => {
    const pairs = findNearDuplicates(
      ["tutorial", "tutorials", "ai"],
      NEAR_DUP_HELPERS,
    );
    expect(pairs).toHaveLength(1);
    expect(pairs[0]?.reason).toBe("plural");
    expect(new Set([pairs[0]?.a, pairs[0]?.b])).toEqual(
      new Set(["tutorial", "tutorials"]),
    );
  });

  it("detects high-similarity near-duplicates", () => {
    const pairs = findNearDuplicates(
      ["deployment", "deployement"],
      NEAR_DUP_HELPERS,
    );
    expect(pairs).toEqual([
      {
        a: "deployement",
        b: "deployment",
        reason: "similarity",
        score: 16 / 19,
      },
    ]);
  });
});

describe("tags-audit — CLI exit codes", () => {
  // Live-repo content dirs, mirroring the CLI runner in ../tags-audit.ts
  // (docsDir + every configured locale dir).
  const docsDir = join(REPO_ROOT, settings.docsDir);
  const localeDirs = Object.values(settings.locales ?? {}).map((l) =>
    join(REPO_ROOT, l.dir),
  );
  const contentDirs = [docsDir, ...localeDirs];
  const vocabularyActive = Boolean(settings.tagVocabulary);

  it("finds no hard issues auditing the live repo content in-process", async () => {
    const report = await audit({
      rootDir: REPO_ROOT,
      contentDirs,
      vocabulary: tagVocabulary,
      governance: settings.tagGovernance,
      vocabularyActive,
    });
    expect(report.unknowns).toEqual([]);
    expect(report.invalid).toEqual([]);
    expect(hasHardIssues(report)).toBe(false);
  });

  it("smoke: explicit config and forwarded flags audit the live repo", () => {
    const result = spawnSync(
      process.execPath,
      [CLI, "--config", CONFIG, "--", "--ci", "--json"],
      {
        cwd: REPO_ROOT,
        encoding: "utf-8",
        env: { ...process.env },
        timeout: 30_000,
      },
    );
    if (result.error) throw result.error;
    expect(result.status).toBe(0);
    const report = JSON.parse(result.stdout);
    expect(report.unknowns).toEqual([]);
    expect(report.invalid).toEqual([]);
  });

  it("fails clearly when the config vocabulary carries an invalid tag ID", () => {
    const invalidConfig = join(tmpdir(), `colon-tag-config-${process.pid}.ts`);
    writeFileSync(
      invalidConfig,
      'export default { contentDirs: ["src/content/docs"], vocabulary: [{ id: "type:guide", label: "Guide" }], governance: "warn", vocabularyActive: true };\n',
      "utf-8",
    );
    try {
      const result = spawnSync(process.execPath, [CLI, "--config", invalidConfig, "--json"], {
        cwd: REPO_ROOT,
        encoding: "utf-8",
        env: { ...process.env, NO_COLOR: "1" },
        timeout: 30_000,
      });
      if (result.error) throw result.error;
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('Invalid tag ID "type:guide"');
    } finally {
      rmSync(invalidConfig, { force: true });
    }
  });

  it("fails clearly when the explicit config input is missing", () => {
    const result = spawnSync(process.execPath, [CLI, "--ci"], {
      cwd: REPO_ROOT,
      encoding: "utf-8",
      env: { ...process.env, NO_COLOR: "1" },
      timeout: 30_000,
    });
    if (result.error) throw result.error;
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Missing required tag CLI config");
    expect(result.stderr).toContain("--config <path>");
    expect(result.stderr).not.toMatch(/\n\s+at /);
  });

  it("fails clearly when the explicit config module has an invalid shape", () => {
    const invalidConfig = join(tmpdir(), `invalid-tag-config-${process.pid}.ts`);
    writeFileSync(invalidConfig, "export default { vocabulary: [] };\n", "utf-8");
    try {
      const result = spawnSync(
        process.execPath,
        [CLI, "--config", invalidConfig, "--json"],
        {
          cwd: REPO_ROOT,
          encoding: "utf-8",
          env: { ...process.env, NO_COLOR: "1" },
          timeout: 30_000,
        },
      );
      if (result.error) throw result.error;
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`Invalid tag CLI config "${invalidConfig}"`);
      expect(result.stderr).toContain("`contentDirs`");
      expect(result.stderr).not.toMatch(/\n\s+at /);
    } finally {
      rmSync(invalidConfig, { force: true });
    }
  });
});
