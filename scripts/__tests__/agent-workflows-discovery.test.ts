// Regression for scripts/agent-workflows/check.mjs against the REAL docSources discovery
// (#5018 review): every untracked file the engine would publish must be a privacy finding,
// except the exact generated zudo-doc-wisdom files.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { discover } from "../../packages/zudo-doc/src/plugins/internal/doc-sources/discover.js";
import { resolveRunOptions } from "../../packages/zudo-doc/src/plugins/internal/doc-sources/run.js";
import { gitTrackedSet, privacyFindings } from "../agent-workflows/lib.mjs";

// Independent of lib.mjs on purpose: only these generated files may be exempt.
const GENERATED = new Set([
  ".claude/skills/zudo-doc-wisdom/SKILL.md",
  ".claude/skills/zudo-doc-wisdom/skill-writing-rules.md",
  ".claude/skills/zudo-doc-wisdom/skill-design-system.md",
  ".claude/skills/zudo-doc-wisdom/skill-navigation-design.md",
  ".codex/skills/zudo-doc-wisdom/SKILL.md",
]);

const REPO = path.resolve(import.meta.dirname, "../..");
// Mirrors src/config/settings.ts docSources (asserted by contract.test.mjs).
const SOURCES = [
  { id: "claude", preset: "claude-code", root: ".claude" },
  { id: "codex", preset: "codex", root: ".codex" },
];

/** Repo-relative real paths of everything docSources would read and publish. */
function discovered(root: string): string[] {
  const options = resolveRunOptions(
    { docsDir: "src/content/docs", defaultLocale: "en", sources: SOURCES, locales: { ja: { dir: "src/content/docs-ja" } } },
    { projectRoot: root, homeDir: () => path.join(root, ".no-home") },
  );
  const result = discover(options.sources, options.excludedRoots);
  const real = fs.realpathSync(root);
  const out = new Set<string>();
  for (const file of result.files) out.add(path.relative(real, file.real).split(path.sep).join("/"));
  for (const [dir, files] of result.skillTrees) {
    for (const f of files) out.add(path.relative(real, path.resolve(dir, f)).split(path.sep).join("/"));
  }
  return [...out].filter((p) => !p.startsWith("..")).sort();
}

function write(root: string, rel: string, text: string) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
}

describe("privacy check covers real docSources discovery", () => {
  it("flags every untracked discovered file in a synthetic checkout", () => {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "aw-discovery-")));
    execFileSync("git", ["init", "-q"], { cwd: root });
    write(root, "AGENTS.md", "# root\n");
    write(root, "CLAUDE.md", "@AGENTS.md\n");
    write(root, ".codex/config.toml", 'model = "x"\n');
    write(root, ".claude/skills/demo/SKILL.md", "---\nname: demo\ndescription: d\n---\n");
    write(root, "src/content/docs/index.mdx", "# x\n");
    execFileSync("git", ["add", "-A"], { cwd: root });
    // Untracked, machine-local content next to generated and tracked files.
    write(root, ".claude/skills/zudo-doc-wisdom/SKILL.md", "---\nname: zudo-doc-wisdom\ndescription: g\n---\n");
    write(root, ".claude/skills/zudo-doc-wisdom/notes.local.md", "private\n");
    write(root, ".claude/skills/demo/draft.md", "private\n");
    write(root, ".agents/skills/tool/SKILL.md", "---\nname: tool\ndescription: t\n---\n");
    write(root, ".agents/skills/tool/node_modules/dep/index.js", "x\n");
    write(root, "pkg/AGENTS.override.md", "mine\n");

    const tracked = gitTrackedSet(root);
    const findings = privacyFindings(root, tracked).join("\n");
    const untracked = discovered(root).filter((p) => !tracked.has(p));
    expect(untracked).toContain(".claude/skills/zudo-doc-wisdom/notes.local.md");
    expect(findings).toContain(".claude/skills/zudo-doc-wisdom/notes.local.md:");
    for (const p of untracked) {
      if (GENERATED.has(p)) continue;
      expect(findings, p).toContain(`${p}:`);
    }
    expect(findings).not.toContain(".claude/skills/zudo-doc-wisdom/SKILL.md:");
  });

  it("finds nothing untracked in this repository that the check would miss", () => {
    const tracked = gitTrackedSet(REPO);
    const findings = privacyFindings(REPO, tracked).join("\n");
    for (const p of discovered(REPO)) {
      if (tracked.has(p) || GENERATED.has(p)) continue;
      expect(findings, p).toContain(`${p}:`);
    }
  });
});
