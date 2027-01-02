// Contract tests for the agent instruction/skill layout and the local dependency resolver.
// Run: node --test scripts/agent-workflows/contract.test.mjs

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import {
  ALIASES,
  entryFindings,
  expectedEntries,
  instructionFindings,
  parseFrontmatter,
  privacyFindings,
  syncEntries,
} from "./lib.mjs";
import { applyPlan, chooseTarget, compareSemver, fixtureRegistry, parseSpec, resolvePlan, summarizeAudit } from "./deps-resolve.mjs";

const REPO = path.resolve(import.meta.dirname, "../..");
const read = (rel) => fs.readFileSync(path.join(REPO, rel), "utf8");

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "agent-workflows-"));
}
function write(root, rel, text) {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
}
function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8" });
}
function gitRepo() {
  const root = tmp();
  git(root, "init", "-q");
  return root;
}
function snapshot(root) {
  const out = {};
  const walk = (dir) => {
    for (const d of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${d.name}` : d.name;
      if (d.name === ".git") continue;
      if (d.isDirectory()) walk(rel);
      else out[rel] = fs.readFileSync(path.join(root, rel), "utf8");
    }
  };
  walk("");
  return out;
}
function copySkillTrees(dest) {
  for (const rel of [".agents/skills", ".claude/skills", ".grok/skills"]) {
    fs.cpSync(path.join(REPO, rel), path.join(dest, rel), { recursive: true, verbatimSymlinks: true });
  }
}

describe("repository layout", () => {
  it("passes instructions, entries and docSources privacy checks", () => {
    assert.deepEqual(instructionFindings(REPO), []);
    assert.deepEqual(entryFindings(REPO), []);
    assert.deepEqual(privacyFindings(REPO), []);
  });

  it("has the five canonical release skills and no other generated names", () => {
    const { skills, files } = expectedEntries(REPO);
    assert.deepEqual(
      skills.map((s) => s.name),
      ["l-deps-bump", "l-release", "l-release-audit", "l-release-recover", "l-zudo-bump"],
    );
    assert.equal(files.size, 5 * 2 + Object.keys(ALIASES).length);
  });

  it("keeps the root AGENTS.md canonical and the root CLAUDE.md a pointer plus specifics", () => {
    assert.match(read("AGENTS.md"), /shared, canonical instruction file/);
    assert.match(read("AGENTS.md"), /## Feature Change Checklist/);
    assert.equal(read("CLAUDE.md").split("\n")[0], "@AGENTS.md");
    assert.doesNotMatch(read("CLAUDE.md"), /## Feature Change Checklist/);
  });

  it("leaves the target-manifest test fixture untouched", () => {
    assert.ok(fs.existsSync(path.join(REPO, "packages/zudo-doc/src/__tests__/fixtures/target-manifest/CLAUDE.md")));
    assert.ok(!fs.existsSync(path.join(REPO, "packages/zudo-doc/src/__tests__/fixtures/target-manifest/AGENTS.md")));
  });
});

describe("generated entry points", () => {
  it("regenerates idempotently (two runs, second is a no-op)", () => {
    const root = tmp();
    copySkillTrees(root);
    assert.deepEqual(syncEntries(root), []);
    const first = snapshot(root);
    assert.deepEqual(syncEntries(root), []);
    assert.deepEqual(snapshot(root), first);
  });

  it("detects a hand-edited entry and repairs it", () => {
    const root = tmp();
    copySkillTrees(root);
    fs.appendFileSync(path.join(root, ".claude/skills/l-release/SKILL.md"), "\nlocal tweak\n");
    assert.match(entryFindings(root).join("\n"), /l-release\/SKILL\.md: stale or hand-edited/);
    assert.deepEqual(syncEntries(root), [".claude/skills/l-release/SKILL.md"]);
    assert.deepEqual(entryFindings(root), []);
  });

  it("marks every entry stale when its canonical skill changes", () => {
    const root = tmp();
    copySkillTrees(root);
    fs.appendFileSync(path.join(root, ".agents/skills/l-release/SKILL.md"), "\nNew rule.\n");
    const stale = entryFindings(root).filter((f) => f.includes("stale"));
    assert.equal(stale.length, 4); // claude + grok + two legacy aliases
  });

  it("removes an orphaned entry when its canonical skill is deleted", () => {
    const root = tmp();
    copySkillTrees(root);
    fs.rmSync(path.join(root, ".agents/skills/l-deps-bump"), { recursive: true });
    assert.match(entryFindings(root).join("\n"), /l-deps-bump\/SKILL\.md: generated entry has no canonical skill/);
    syncEntries(root);
    assert.ok(!fs.existsSync(path.join(root, ".grok/skills/l-deps-bump")));
    assert.deepEqual(entryFindings(root), []);
  });

  it("keeps the legacy names with their original arguments and invocation mode", () => {
    const lmr = parseFrontmatter(read(".claude/skills/l-make-release/SKILL.md")).data;
    assert.equal(lmr.name, "l-make-release");
    assert.equal(lmr["disable-model-invocation"], false);
    assert.match(lmr["argument-description"], /--confirm/);
    const zvb = parseFrontmatter(read(".claude/skills/zudo-doc-version-bump/SKILL.md")).data;
    assert.equal(zvb["disable-model-invocation"], true);
    assert.equal(zvb["argument-description"], "Optional: major, minor, or patch to skip the proposal step");
    assert.equal(fs.readlinkSync(path.join(REPO, ".codex/skills/l-make-release")), "../../.claude/skills/l-make-release");
  });
});

describe("l-release preserves the old skills' processing", () => {
  const text = read(".agents/skills/l-release/SKILL.md");
  it("accepts both argument contracts", () => {
    for (const arg of ["--confirm", "major", "minor", "patch", "next", "stable"]) assert.ok(text.includes(arg), arg);
  });
  it("keeps the package routing and exact no-change wording", () => {
    for (const s of [
      "`doc-history-server`",
      "`zudo-doc`",
      "`create-zudo-doc`",
      "- No package-specific changes.",
      "- パッケージ固有の変更はありません。",
      "リリース日: YYYY-MM-DD",
    ]) assert.ok(text.includes(s), s);
  });
  it("keeps every guarded release helper and the Actions path", () => {
    for (const sub of ["preflight", "a2-evidence", "integration", "tag", "releases", "publish", "status", "actions-inputs"]) {
      assert.ok(text.includes(`release.mjs ${sub}`), sub);
    }
    assert.match(text, /stage=admit/);
    assert.match(text, /release-actions\.yml/);
    assert.doesNotMatch(text, /git push origin .*v\{?NEW_VERSION/);
  });
  it("requires the person's authorization record before irreversible writes", () => {
    assert.match(text, /authorization\.json/);
    assert.match(text, /`legacy-version-bump`/);
    assert.match(text, /ask before tagging/);
    assert.match(text, /earlier progress \(existing tags, drafts, runs\) does not/);
    const recover = read(".agents/skills/l-release-recover/SKILL.md");
    assert.match(recover, /authorization\.json/);
    assert.match(recover, /Never infer authorization from progress/);
  });
  it("never routes a version-bump request to the autonomous default mode", () => {
    const { data } = parseFrontmatter(text);
    assert.doesNotMatch(data.description, /Use for [^.]*('version bump'|'zudo-doc-version-bump')/);
    assert.match(data.description, /version bump' request runs in the gated legacy-version-bump mode/);
    assert.match(text, /whenever the request is worded as\s+a version bump/);
    for (const [name, alias] of Object.entries(ALIASES)) {
      if (!alias.mode) assert.doesNotMatch(alias.description, /version bump/i, name);
    }
  });
  it("runs the zudo-doc-version-bump alias in the legacy confirmation mode", () => {
    const alias = read(".claude/skills/zudo-doc-version-bump/SKILL.md");
    assert.match(alias, /`legacy-version-bump` mode/);
    assert.match(alias, /ask before tagging, and ask before publishing/);
    assert.doesNotMatch(read(".claude/skills/l-make-release/SKILL.md"), /legacy-version-bump/);
  });
  it("keeps the audit read-only and recovery identity-preserving", () => {
    assert.match(read(".agents/skills/l-release-audit/SKILL.md"), /\*\*Read-only\*\*/);
    assert.match(read(".agents/skills/l-release-recover/SKILL.md"), /Never change the version, integration SHA/);
  });
});

describe("docSources privacy and instruction checks (synthetic repositories)", () => {
  function base() {
    const root = gitRepo();
    write(root, "AGENTS.md", "# root\n");
    write(root, "CLAUDE.md", "@AGENTS.md\n");
    write(root, ".claude/skills/demo/SKILL.md", "---\nname: demo\ndescription: d\n---\n");
    write(root, "pkg/fixtures/x/CLAUDE.md", "fixture\n");
    git(root, "add", "-A");
    return root;
  }

  it("is clean for a tracked layout and ignores fixtures", () => {
    const root = base();
    assert.deepEqual(instructionFindings(root), []);
    assert.deepEqual(privacyFindings(root).filter((f) => !f.startsWith("pkg/fixtures")), []);
  });

  it("flags an untracked note inside a published skill", () => {
    const root = base();
    write(root, ".claude/skills/demo/private-notes.md", "secret\n");
    assert.deepEqual(privacyFindings(root), [".claude/skills/demo/private-notes.md: untracked or ignored file would be published by docSources"]);
  });

  it("flags an ignored node_modules tree inside a skill (#5006)", () => {
    const root = base();
    write(root, ".gitignore", "node_modules/\n");
    write(root, ".agents/skills/tool/SKILL.md", "---\nname: tool\ndescription: d\n---\n");
    write(root, ".agents/skills/tool/node_modules/dep/index.js", "x\n");
    git(root, "add", ".gitignore", ".agents/skills/tool/SKILL.md");
    assert.match(privacyFindings(root).join("\n"), /\.agents\/skills\/tool\/node_modules\/dep\/index\.js: untracked or ignored/);
  });

  it("flags a tracked machine-local override and an untracked CLAUDE.local-style file", () => {
    const root = base();
    write(root, "sub/AGENTS.override.md", "mine\n");
    write(root, "sub/AGENTS.md", "# sub\n");
    write(root, "sub/CLAUDE.md", "@AGENTS.md\n");
    git(root, "add", "-A");
    assert.match(privacyFindings(root).join("\n"), /sub\/AGENTS\.override\.md: machine-local/);
  });

  it("exempts only the exact generated zudo-doc-wisdom files, not local content beside them", () => {
    const root = base();
    write(root, ".claude/skills/zudo-doc-wisdom/SKILL.md", "generated\n");
    write(root, ".claude/skills/zudo-doc-wisdom/skill-writing-rules.md", "generated\n");
    assert.deepEqual(privacyFindings(root).filter((f) => !f.startsWith("pkg/fixtures")), []);
    write(root, ".claude/skills/zudo-doc-wisdom/notes.local.md", "private\n");
    assert.deepEqual(privacyFindings(root), [
      ".claude/skills/zudo-doc-wisdom/notes.local.md: untracked or ignored file would be published by docSources",
    ]);
  });

  it("walks a linked non-output directory under src/content but skips linked docs output roots", () => {
    const root = base();
    write(root, "src/content/transclude-fixtures/draft.local.md", "private\n");
    write(root, "src/content/docs/generated.mdx", "built\n");
    fs.symlinkSync("../../../src/content/transclude-fixtures", path.join(root, ".claude/skills/demo/fixtures"));
    fs.symlinkSync("../../../src/content/docs", path.join(root, ".claude/skills/demo/docs"));
    const findings = privacyFindings(root).filter((f) => !f.startsWith("pkg/fixtures"));
    assert.deepEqual(findings, [".claude/skills/demo/fixtures/draft.local.md: untracked or ignored file would be published by docSources"]);
  });

  it("requires CLAUDE.md to import AGENTS.md and AGENTS.md to have an entry", () => {
    const root = base();
    write(root, "a/CLAUDE.md", "# rules copied here\n");
    write(root, "a/AGENTS.md", "# a\n");
    write(root, "b/AGENTS.md", "# b\n");
    git(root, "add", "-A");
    const findings = instructionFindings(root);
    assert.ok(findings.includes('a/CLAUDE.md: first line must be the single line "@AGENTS.md"'));
    assert.ok(findings.includes("b/AGENTS.md: no b/CLAUDE.md entry importing it"));
  });
});

describe("docSources configuration matches the checked paths", () => {
  it("mounts exactly the claude-code and codex presets", () => {
    const settings = read("src/config/settings.ts");
    assert.match(settings, /\{ id: "claude", preset: "claude-code", root: "\.claude" \}/);
    assert.match(settings, /\{ id: "codex", preset: "codex", root: "\.codex" \}/);
  });
  it("collects the instruction names and trees check.mjs walks", () => {
    const presets = read("packages/zudo-doc/src/plugins/internal/doc-sources/presets.ts");
    for (const s of ['"**/CLAUDE.md"', '"**/AGENTS.md"', '"**/AGENTS.override.md"', '".agents", "skills"', '"commands"', '"rules"', '"hooks"']) {
      assert.ok(presets.includes(s), s);
    }
  });
});

describe("develop-aware CI without new publishing paths", () => {
  const wf = (name) => read(`.github/workflows/${name}`);
  const prBranches = (text) => text.match(/pull_request:\n\s+branches:\n((?:\s+(?:- |#).*\n)+)/)[1];
  it("runs PR Checks and Starter Demos Verify on PRs to develop", () => {
    for (const name of ["pr-checks.yml", "demos-verify.yml"]) {
      const branches = prBranches(wf(name));
      for (const b of ["main", "develop", "'base/**'"]) assert.ok(branches.includes(`- ${b}`), `${name}: ${b}`);
    }
  });
  it("skips the PR preview deploy for PRs into develop", () => {
    const text = wf("pr-checks.yml");
    const jobs = text.split(/\n(?=  [a-z0-9-]+:\n)/);
    const deploying = jobs.filter((job) => /secrets\.CLOUDFLARE_|versions create|wrangler deploy/.test(job));
    assert.ok(deploying.length >= 1, "found the preview job");
    for (const job of deploying) {
      const cond = job.match(/\n    if: (.+)\n/)?.[1] ?? "";
      assert.match(cond, /github\.event\.pull_request\.base\.ref != 'develop'/, job.split("\n")[0]);
    }
  });
  it("never deploys or publishes from develop", () => {
    for (const name of ["main-deploy.yml", "demos-deploy.yml", "release-actions.yml", "publish-zudo-doc.yml", "publish-create-zudo-doc.yml", "publish-zudo-doc-history-server.yml", "exam.yml", "preview-deploy.yml"]) {
      assert.doesNotMatch(wf(name), /\bdevelop\b/, name);
    }
    assert.match(wf("main-deploy.yml"), /push:\n\s+branches:\n\s+- main\n/);
    for (const name of ["publish-zudo-doc.yml", "publish-create-zudo-doc.yml", "publish-zudo-doc-history-server.yml"]) {
      assert.match(wf(name), /refs\/heads\/main:refs\/remotes\/origin\/main/, name);
    }
  });
});

// ── resolver ─────────────────────────────────────────────────────────────────
const NOW = Date.parse("2027-01-02T00:00:00Z");
const hoursAgo = (h) => new Date(NOW - h * 3_600_000).toISOString();

function resolverRepo() {
  const root = tmp();
  write(root, "package.json", JSON.stringify({
    name: "root",
    devDependencies: {
      "left-pad": "1.0.0",
      "ranged": "^2.1.0",
      "fresh": "^3.0.0",
      "majorly": "^1.0.0",
      "aliased": "npm:real-lib@^4.0.0",
      "@takazudo/zfb": "10.2.1",
      "@takazudo/zfb-runtime": "10.2.1",
      "@takazudo/zdtp": "0.12.0-next.1",
      "@acme/internal": "workspace:*",
    },
  }, null, 2) + "\n");
  write(root, "pnpm-workspace.yaml", 'packages:\n  - "packages/*"\nminimumReleaseAgeExclude:\n  - "@takazudo/*"\n  - "fresh@3.2.0"\n');
  write(root, "packages/internal/package.json", JSON.stringify({
    name: "@acme/internal",
    dependencies: { ranged: "^2.1.0" },
    peerDependencies: { "left-pad": ">=1.0.0" },
  }, null, 2) + "\n");
  write(root, "tools/pr-preview/package.json", JSON.stringify({ name: "pp", devDependencies: { ranged: "2.1.0" } }, null, 2) + "\n");
  write(root, "tools/pr-preview/pnpm-workspace.yaml", 'packages:\n  - "."\n');
  write(root, "docs/findings/x/project-template/package.json", JSON.stringify({ devDependencies: { ranged: "1.0.0" } }));
  write(root, "e2e/fixtures/a/package.json", JSON.stringify({ devDependencies: { ranged: "1.0.0" } }));
  return root;
}
const REGISTRY = {
  "left-pad": { "dist-tags": { latest: "1.3.0" }, versions: ["1.0.0", "1.2.0", "1.3.0"], time: { "1.2.0": hoursAgo(200), "1.3.0": hoursAgo(48) } },
  ranged: { "dist-tags": { latest: "2.4.0" }, versions: ["2.1.0", "2.3.0", "2.4.0", "3.0.0-rc.1"], time: { "2.3.0": hoursAgo(100), "2.4.0": hoursAgo(5) } },
  fresh: { "dist-tags": { latest: "3.2.0" }, versions: ["3.0.0", "3.2.0"], time: { "3.2.0": hoursAgo(1) } },
  majorly: { "dist-tags": { latest: "2.0.0" }, versions: ["1.0.0", "1.1.0", "2.0.0"], time: { "1.1.0": hoursAgo(300), "2.0.0": hoursAgo(300) } },
  "real-lib": { "dist-tags": { latest: "4.1.0" }, versions: ["4.0.0", "4.1.0"], time: { "4.1.0": hoursAgo(30) } },
  "@takazudo/zfb": { "dist-tags": { latest: "10.3.0", next: "1.0.0-next.9" }, versions: ["10.2.1", "10.3.0"], time: { "10.3.0": hoursAgo(1) } },
  "@takazudo/zfb-runtime": { "dist-tags": { latest: "10.3.0" }, versions: ["10.2.1", "10.3.0"], time: { "10.3.0": hoursAgo(1) } },
  "@takazudo/zdtp": { "dist-tags": { latest: "0.11.0", next: "0.12.0-next.3" }, versions: ["0.11.0", "0.12.0-next.1", "0.12.0-next.3"], time: {} },
};

describe("deps-resolve", () => {
  it("orders semver including prereleases", () => {
    assert.equal(compareSemver("1.0.0-next.2", "1.0.0-next.10"), -1);
    assert.equal(compareSemver("1.0.0", "1.0.0-rc.1"), 1);
    assert.equal(parseSpec("a", "workspace:*").kind, "workspace");
    assert.deepEqual(
      { ...parseSpec("a", "npm:b@^1.2.3") },
      { kind: "range", name: "a", spec: "npm:b@^1.2.3", target: "b", alias: true, op: "^", version: "1.2.3" },
    );
  });

  it("plans third-party updates under the 24h window without touching any file", async () => {
    const root = resolverRepo();
    const before = snapshot(root);
    const plan = await resolvePlan({ repo: root, scope: "third-party", registry: fixtureRegistry(REGISTRY), now: NOW });
    assert.deepEqual(snapshot(root), before, "dry-run wrote nothing");
    const rootPlan = plan.roots.find((r) => r.root === ".");
    const change = (name, manifest = "package.json") => rootPlan.changes.find((c) => c.name === name && c.manifest === manifest);
    assert.equal(change("left-pad").to, "1.3.0"); // exact pin stays exact
    assert.equal(change("ranged").to, "^2.3.0"); // 2.4.0 is 5h old → newest eligible
    assert.equal(change("ranged", "packages/internal/package.json").to, "^2.3.0");
    assert.equal(change("fresh").to, "^3.2.0"); // exact-version age exception
    assert.equal(change("majorly").to, "^1.1.0"); // no major without --include-major
    assert.equal(change("aliased").to, "npm:real-lib@^4.1.0");
    assert.ok(rootPlan.skipped.some((s) => s.name === "@acme/internal" && /workspace/.test(s.reason)));
    assert.ok(rootPlan.peers.some((p) => p.name === "left-pad"), "peer reported");
    const pp = plan.roots.find((r) => r.root === "tools/pr-preview");
    assert.equal(pp.changes[0].to, "2.3.0");
    assert.deepEqual(plan.lockfilesToChange, ["pnpm-lock.yaml", "tools/pr-preview/pnpm-lock.yaml"]);
    const manifests = plan.roots.flatMap((r) => [...r.changes, ...r.kept].map((c) => c.manifest));
    assert.ok(!manifests.some((m) => m.startsWith("docs/findings") || m.startsWith("e2e/")), "fixtures are not operating roots");
  });

  it("keeps each @takazudo spec on its channel and refuses a partial zfb family", async () => {
    const root = resolverRepo();
    const reg = { ...REGISTRY, "@takazudo/zfb-runtime": { "dist-tags": { latest: "10.2.1" }, versions: ["10.2.1"], time: {} } };
    const plan = await resolvePlan({ repo: root, scope: "takazudo", registry: fixtureRegistry(reg), now: NOW });
    const rootPlan = plan.roots.find((r) => r.root === ".");
    assert.equal(rootPlan.changes.find((c) => c.name === "@takazudo/zfb").to, "10.3.0"); // age-exempt, stable → latest
    assert.equal(rootPlan.changes.find((c) => c.name === "@takazudo/zdtp").to, "0.12.0-next.3"); // prerelease → next
    assert.match(plan.errors.join("\n"), /partial family update refused/);

    const whole = await resolvePlan({ repo: root, scope: "takazudo", registry: fixtureRegistry(REGISTRY), now: NOW });
    assert.deepEqual(whole.errors, []);
  });

  it("never downgrades to an older dist-tag", () => {
    const decision = chooseTarget({
      parsed: parseSpec("@takazudo/zfb", "10.2.1"),
      meta: { "dist-tags": { latest: "10.2.1", next: "1.0.0-next.9" }, versions: ["1.0.0-next.9", "10.2.1"], time: {} },
      channel: "next",
      includeMajor: true,
      ageExempt: () => true,
      now: NOW,
    });
    assert.equal(decision.action, "keep");
    assert.match(decision.reason, /never downgrade/);
  });

  it("applies a combined update with one install per root and compares audits", async () => {
    const root = resolverRepo();
    const plan = await resolvePlan({ repo: root, scope: "third-party", registry: fixtureRegistry(REGISTRY), now: NOW });
    const calls = [];
    let installed = false;
    const run = (cmd, args, cwd) => {
      calls.push(`${path.relative(root, cwd) || "."}:${args.join(" ")}`);
      if (args[0] === "install") {
        installed = true;
        return "";
      }
      const high = installed && cwd.endsWith("pr-preview") ? 1 : 0;
      return JSON.stringify({ metadata: { vulnerabilities: { low: 0, moderate: 0, high, critical: 0 } } });
    };
    const result = applyPlan(root, plan, { run });
    assert.equal(calls.filter((c) => c.endsWith(":install")).length, 2, "one resolution per affected root");
    assert.equal(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).devDependencies.ranged, "^2.3.0");
    assert.equal(JSON.parse(fs.readFileSync(path.join(root, "packages/internal/package.json"), "utf8")).peerDependencies["left-pad"], ">=1.0.0");
    assert.equal(result.ok, false, "new high advisory is a regression");
    assert.equal(result.roots.find((r) => r.root === "tools/pr-preview").comparison, "regressed");
    assert.equal(result.roots.find((r) => r.root === ".").comparison, "not-regressed");
  });

  it("refuses a partial family when the name filter leaves a member out", async () => {
    const plan = await resolvePlan({ repo: resolverRepo(), scope: "takazudo", names: ["@takazudo/zfb"], registry: fixtureRegistry(REGISTRY), now: NOW });
    assert.match(plan.errors.join("\n"), /partial family update refused: .*@takazudo\/zfb-runtime=10\.2\.1/);
    assert.throws(() => applyPlan(resolverRepo(), plan), /refusing to apply/);
  });

  it("refuses a family move when another member's registry data is missing", async () => {
    const reg = { ...REGISTRY };
    delete reg["@takazudo/zfb-runtime"];
    const plan = await resolvePlan({ repo: resolverRepo(), scope: "takazudo", registry: fixtureRegistry(reg), now: NOW });
    assert.ok(plan.roots[0].skipped.some((s) => s.name === "@takazudo/zfb-runtime" && /registry unknown/.test(s.reason)));
    assert.match(plan.errors.join("\n"), /partial family update refused/);
  });

  it("refuses a family move when a member spec cannot be resolved", async () => {
    const root = resolverRepo();
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    pkg.devDependencies["@takazudo/zfb-runtime"] = ">=10 <11";
    write(root, "package.json", JSON.stringify(pkg, null, 2) + "\n");
    const plan = await resolvePlan({ repo: root, scope: "takazudo", registry: fixtureRegistry(REGISTRY), now: NOW });
    assert.match(plan.errors.join("\n"), /unresolvable @takazudo\/zfb family spec/);
  });

  it("treats audit errors and junk output as unknown, never as zero vulnerabilities", () => {
    assert.equal(summarizeAudit(JSON.stringify({ error: { code: "ERR_PNPM_AUDIT_BAD_RESPONSE", summary: "503" } })).status, "unknown");
    assert.equal(summarizeAudit("not json").status, "unknown");
    assert.equal(summarizeAudit("{}").status, "unknown");
    assert.equal(summarizeAudit(JSON.stringify({ metadata: { vulnerabilities: { low: 0, moderate: 0, high: 0, critical: 0 } } })).status, "ok");
  });

  it("does not claim a clean comparison when either audit is unknown", async () => {
    const root = resolverRepo();
    const plan = await resolvePlan({ repo: root, scope: "third-party", registry: fixtureRegistry(REGISTRY), now: NOW });
    const run = (cmd, args, cwd) => {
      if (args[0] === "install") return "";
      if (cwd.endsWith("pr-preview")) throw new Error("registry unreachable");
      return JSON.stringify({ error: { code: "ERR_PNPM_AUDIT_BAD_RESPONSE" } });
    };
    const result = applyPlan(root, plan, { run });
    assert.equal(result.ok, false);
    assert.equal(result.auditUnknown, true);
    assert.ok(result.roots.every((r) => r.comparison === "unknown"));
  });

  it("refuses to apply a plan with errors", () => {
    assert.throws(() => applyPlan(tmp(), { errors: ["x"], roots: [] }), /refusing to apply/);
  });
});
