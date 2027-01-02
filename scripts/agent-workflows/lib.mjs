// Shared layout for agent instructions and workflow skills (docs/ops/agent-instructions.md).
// Pure Node, no install: runs in CI's no-install guard lane and from a fresh clone.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const CANONICAL_SKILLS_DIR = ".agents/skills";

/** Tool entry points generated from every canonical skill. */
export const ENTRY_TARGETS = [
  { tool: "claude", label: "Claude Code", dir: ".claude/skills" },
  { tool: "grok", label: "Grok Build", dir: ".grok/skills" },
];

/**
 * Legacy skill names kept as Claude Code entries (Codex reaches `l-make-release` through the
 * `.codex/skills/l-make-release` symlink). Their argument contract and invocation mode are the
 * ones the retired skills declared, so existing habits keep working.
 */
export const ALIASES = {
  "l-make-release": {
    target: "l-release",
    description:
      "Legacy name of l-release. Release the three lockstep packages by following RELEASE.md " +
      "with scripts/release/ (A2 evidence, integration binding, tags, drafts, ordered OIDC " +
      "publication, readback). Use when the user says 'make release', 'l-make-release', " +
      "'release create-zudo-doc', or asks to publish a new version.",
    userInvocable: true,
    disableModelInvocation: false,
    argumentDescription:
      "Optional: version string or bump mode (e.g. 0.2.0, 1.0.0-next.1, minor, stable), and/or --confirm to ask before publishing to npm",
  },
  "zudo-doc-version-bump": {
    target: "l-release",
    description:
      "Legacy name of l-release. Bump the lockstep monorepo version, author the six " +
      "package-specific release notes and run the guarded release procedure. Use when the user " +
      "says 'version bump', 'bump version' or 'zudo-doc-version-bump'.",
    userInvocable: true,
    disableModelInvocation: true,
    argumentDescription: "Optional: major, minor, or patch to skip the proposal step",
    // The retired skill proposed the version and waited, and asked before tagging.
    mode: "legacy-version-bump",
  },
};

/**
 * The exact files `scripts/setup-doc-skill.sh` generates (gitignored, machine-local). Anything
 * else inside the generated skill directory, e.g. a local note, is still a finding. Its
 * `docs`/`docs-ja` links point into the content output roots, which docSources never walks.
 */
export const PRIVACY_ALLOWLIST = [
  /^\.claude\/skills\/zudo-doc-wisdom\/(SKILL\.md|skill-(writing-rules|design-system|navigation-design)\.md)$/,
  /^\.codex\/skills\/zudo-doc-wisdom\/SKILL\.md$/,
];

/** Output roots docSources always excludes besides the docs/locale/version dirs (run.ts). */
export const FIXED_OUTPUT_ROOTS = ["dist", ".zfb", ".zfb-build", "public/doc-sources"];

/**
 * The output roots docSources excludes for this project: `docsDir`, every locale `dir` and every
 * version `docsDir` from src/config/settings.ts (what the preset passes as docsDir/locales/
 * excludeDirs), plus FIXED_OUTPUT_ROOTS. Only these are skipped when a symlink points into
 * them; any other linked directory (e.g. a content fixture folder) is walked and checked.
 */
export function outputRoots(root) {
  const roots = new Set(FIXED_OUTPUT_ROOTS);
  const settings = path.join(root, "src/config/settings.ts");
  if (fs.existsSync(settings)) {
    const text = fs.readFileSync(settings, "utf8");
    for (const m of text.matchAll(/\b(?:docsDir|dir):\s*"([^"]+)"/g)) roots.add(path.posix.normalize(m[1]).replace(/\/$/, ""));
  } else {
    roots.add("src/content/docs");
  }
  return [...roots].sort();
}

/** Directory names skipped by docSources' instruction scan (presets.ts DEFAULT_SCAN_EXCLUDES). */
export const SCAN_EXCLUDED_DIRS = new Set([
  "node_modules",
  "dist",
  "out",
  "public",
  "worktrees",
  "__inbox",
  "test-results",
]);

export const INSTRUCTION_NAMES = new Set(["CLAUDE.md", "AGENTS.md", "AGENTS.override.md"]);

/**
 * Agent-configuration trees docSources collects (presets.ts): claude-code → `.claude/{commands,
 * skills,agents}`; codex → `.codex/{config*.toml,agents,hooks.json,hooks,rules,skills}` and
 * `.agents/skills`. `.grok/` is not a docSources root.
 */
export const COLLECTED_TREES = [
  ".claude/commands",
  ".claude/skills",
  ".claude/agents",
  ".codex/agents",
  ".codex/hooks",
  ".codex/rules",
  ".codex/skills",
  ".agents/skills",
];
export const COLLECTED_FILES = [".codex/config.toml", ".codex/config.toml.example", ".codex/hooks.json"];

const SENSITIVE_NAME = /(^|\/)(\.env(\..*)?|[^/]*\.local(\.[^/]*)?|AGENTS\.override\.md|CLAUDE\.local\.md|[^/]*\.(pem|key))$/;

export function sha256(text) {
  return createHash("sha256").update(text).digest("hex");
}

/** Minimal frontmatter reader for SKILL.md: scalar keys and `>-` folded blocks. */
export function parseFrontmatter(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!match) throw new Error("missing YAML frontmatter");
  const data = {};
  const lines = match[1].split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, raw] = kv;
    if (raw === ">-" || raw === ">" || raw === "|") {
      const block = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) block.push(lines[++i].trim());
      data[key] = block.join(" ");
    } else if (raw === "true" || raw === "false") {
      data[key] = raw === "true";
    } else if (/^".*"$/.test(raw)) {
      data[key] = JSON.parse(raw);
    } else {
      data[key] = raw;
    }
  }
  return { data, body: text.slice(match[0].length) };
}

function wrap(text, width = 92) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.map((l) => `  ${l}`).join("\n");
}

function frontmatter({ name, description, userInvocable, disableModelInvocation, argumentDescription, source, sourceSha }) {
  const out = ["---", `name: ${name}`, "description: >-", wrap(description)];
  out.push(`user-invocable: ${userInvocable !== false}`);
  out.push(`disable-model-invocation: ${disableModelInvocation === true}`);
  if (argumentDescription) out.push(`argument-description: ${JSON.stringify(argumentDescription)}`);
  out.push(`generated-from: ${source}`);
  out.push(`source-sha256: ${sourceSha}`);
  out.push("---", "");
  return out.join("\n");
}

export function readCanonicalSkills(root) {
  const dir = path.join(root, CANONICAL_SKILLS_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, "SKILL.md")))
    .map((d) => {
      const rel = `${CANONICAL_SKILLS_DIR}/${d.name}/SKILL.md`;
      const text = fs.readFileSync(path.join(root, rel), "utf8");
      return { name: d.name, rel, text, ...parseFrontmatter(text) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function renderEntry(skill, target) {
  const fm = frontmatter({
    name: skill.name,
    description: skill.data.description,
    userInvocable: skill.data["user-invocable"],
    disableModelInvocation: skill.data["disable-model-invocation"],
    argumentDescription: skill.data["argument-description"],
    source: skill.rel,
    sourceSha: sha256(skill.text),
  });
  return `${fm}
# ${skill.name} (${target.label} entry)

Generated by \`node scripts/agent-workflows/sync.mjs\`; do not edit. The canonical skill is
\`${skill.rel}\`. Read that file in full and follow it, passing the arguments you were given
unchanged.
`;
}

export function renderAlias(name, alias, skill) {
  const fm = frontmatter({
    name,
    description: alias.description,
    userInvocable: alias.userInvocable,
    disableModelInvocation: alias.disableModelInvocation,
    argumentDescription: alias.argumentDescription,
    source: skill.rel,
    sourceSha: sha256(skill.text),
  });
  return `${fm}
# ${name} (legacy name of ${alias.target})

Generated by \`node scripts/agent-workflows/sync.mjs\`; do not edit. \`${name}\` was merged into
\`${alias.target}\`. Read \`${skill.rel}\` in full and follow it, passing the arguments you were
given unchanged (its "Arguments" section accepts this name's arguments).${
    alias.mode
      ? `

Invoked under this name, run it in the \`${alias.mode}\` mode of its "Authorization and
confirmations" section: propose the version and wait for confirmation (unless \`major\`,
\`minor\` or \`patch\` was passed), ask before tagging, and ask before publishing.`
      : ""
  }
`;
}

/** Every generated file: relative path → expected content. */
export function expectedEntries(root) {
  const skills = readCanonicalSkills(root);
  const byName = new Map(skills.map((s) => [s.name, s]));
  const files = new Map();
  for (const skill of skills) {
    for (const target of ENTRY_TARGETS) {
      files.set(`${target.dir}/${skill.name}/SKILL.md`, renderEntry(skill, target));
    }
  }
  for (const [name, alias] of Object.entries(ALIASES)) {
    const skill = byName.get(alias.target);
    if (skill) files.set(`.claude/skills/${name}/SKILL.md`, renderAlias(name, alias, skill));
  }
  return { skills, files };
}

/** Generated entries currently on disk (identified by their `generated-from:` key). */
export function existingGeneratedEntries(root) {
  const found = [];
  for (const target of ENTRY_TARGETS) {
    const dir = path.join(root, target.dir);
    if (!fs.existsSync(dir)) continue;
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!d.isDirectory()) continue;
      const rel = `${target.dir}/${d.name}/SKILL.md`;
      const abs = path.join(root, rel);
      if (!fs.existsSync(abs)) continue;
      if (/^generated-from: /m.test(fs.readFileSync(abs, "utf8").split("\n---")[0] ?? "")) found.push(rel);
    }
  }
  return found.sort();
}

export function gitTrackedSet(root) {
  const out = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  return new Set(out.split("\0").filter(Boolean));
}

function insideOutputRoot(root, abs, roots) {
  try {
    const rel = path.relative(fs.realpathSync(root), fs.realpathSync(abs)).split(path.sep).join("/");
    return roots.some((r) => rel === r || rel.startsWith(`${r}/`));
  } catch {
    return false;
  }
}

function walkFiles(root, relDir, onFile, { followSymlinks = true, skipDirs = null, ancestors = new Set(), roots = outputRoots(root) } = {}) {
  const abs = path.join(root, relDir);
  let entries;
  try {
    entries = fs.readdirSync(abs, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
    const childAbs = path.join(root, rel);
    let isDir = entry.isDirectory();
    let isFile = entry.isFile();
    if (entry.isSymbolicLink()) {
      if (!followSymlinks) continue;
      let real;
      try {
        real = fs.realpathSync(childAbs);
      } catch {
        continue;
      }
      const stat = fs.statSync(real);
      isDir = stat.isDirectory();
      isFile = stat.isFile();
      if (isDir && ancestors.has(real)) continue;
    }
    if (isDir) {
      if (skipDirs && skipDirs(entry.name)) continue;
      if (entry.isSymbolicLink() && insideOutputRoot(root, childAbs, roots)) continue;
      const next = new Set(ancestors);
      try {
        next.add(fs.realpathSync(childAbs));
      } catch {}
      walkFiles(root, rel, onFile, { followSymlinks, skipDirs, ancestors: next, roots });
    } else if (isFile) {
      if (entry.isSymbolicLink() && insideOutputRoot(root, childAbs, roots)) continue;
      onFile(rel);
    }
  }
}

/** The git path that backs a logical path (resolves symlinked directories inside the repo). */
function backingPath(root, rel) {
  try {
    const real = fs.realpathSync(path.join(root, rel));
    const relReal = path.relative(fs.realpathSync(root), real).split(path.sep).join("/");
    return relReal.startsWith("..") ? null : relReal;
  } catch {
    return null;
  }
}

/** Files docSources would collect from this checkout, as logical repo-relative paths. */
export function collectedFiles(root) {
  const files = [];
  walkFiles(
    root,
    "",
    (rel) => {
      if (INSTRUCTION_NAMES.has(path.posix.basename(rel))) files.push(rel);
    },
    { followSymlinks: false, skipDirs: (name) => name.startsWith(".") || SCAN_EXCLUDED_DIRS.has(name) },
  );
  for (const tree of COLLECTED_TREES) walkFiles(root, tree, (rel) => files.push(rel));
  for (const file of COLLECTED_FILES) if (fs.existsSync(path.join(root, file))) files.push(file);
  return [...new Set(files)].sort();
}

export function privacyFindings(root, tracked = gitTrackedSet(root)) {
  const findings = [];
  for (const rel of collectedFiles(root)) {
    if (PRIVACY_ALLOWLIST.some((re) => re.test(rel))) continue;
    const backing = backingPath(root, rel);
    if (backing === null) {
      findings.push(`${rel}: resolves outside the repository and would be published`);
      continue;
    }
    if (!tracked.has(backing)) {
      findings.push(`${rel}: untracked or ignored file would be published by docSources`);
      continue;
    }
    if (SENSITIVE_NAME.test(rel)) findings.push(`${rel}: machine-local or secret-like file is tracked in a published path`);
  }
  return findings;
}

const FIXTURE_PATH = /(^|\/)(__tests__\/fixtures|e2e\/fixtures|fixtures)\//;

export function instructionFindings(root, tracked = gitTrackedSet(root)) {
  const findings = [];
  const scoped = [...tracked].filter(
    (p) => /(^|\/)(CLAUDE|AGENTS)\.md$/.test(p) && !FIXTURE_PATH.test(p) && !p.startsWith("docs/findings/") && !p.includes("/templates/"),
  );
  const dirs = new Set(scoped.map((p) => path.posix.dirname(p)));
  for (const dir of [...dirs].sort()) {
    const prefix = dir === "." ? "" : `${dir}/`;
    const claude = `${prefix}CLAUDE.md`;
    const agents = `${prefix}AGENTS.md`;
    if (!tracked.has(agents)) findings.push(`${claude}: no canonical ${agents} beside it`);
    if (!tracked.has(claude)) {
      findings.push(`${agents}: no ${claude} entry importing it`);
      continue;
    }
    const first = fs.readFileSync(path.join(root, claude), "utf8").split("\n")[0];
    if (first !== "@AGENTS.md") findings.push(`${claude}: first line must be the single line "@AGENTS.md"`);
  }
  return findings;
}

export function entryFindings(root) {
  const findings = [];
  const { skills, files } = expectedEntries(root);
  for (const skill of skills) {
    if (skill.data.name !== skill.name) findings.push(`${skill.rel}: name "${skill.data.name}" must equal its directory`);
    if (!skill.data.description) findings.push(`${skill.rel}: description is required`);
  }
  for (const [name, alias] of Object.entries(ALIASES)) {
    if (!skills.some((s) => s.name === alias.target)) findings.push(`alias ${name}: target ${alias.target} is not a canonical skill`);
  }
  for (const [rel, content] of files) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs)) findings.push(`${rel}: missing generated entry (run node scripts/agent-workflows/sync.mjs)`);
    else if (fs.readFileSync(abs, "utf8") !== content) findings.push(`${rel}: stale or hand-edited generated entry (run node scripts/agent-workflows/sync.mjs)`);
  }
  for (const rel of existingGeneratedEntries(root)) {
    if (!files.has(rel)) findings.push(`${rel}: generated entry has no canonical skill any more`);
  }
  const codexLink = path.join(root, ".codex/skills/l-make-release");
  if (fs.existsSync(path.dirname(codexLink)) && fs.lstatSync(path.dirname(codexLink)).isDirectory()) {
    for (const d of fs.readdirSync(path.dirname(codexLink), { withFileTypes: true })) {
      const p = path.join(path.dirname(codexLink), d.name);
      if (d.isSymbolicLink() && !fs.existsSync(p)) findings.push(`.codex/skills/${d.name}: broken symlink`);
    }
  }
  return findings;
}

/** Write every expected entry and remove orphaned generated ones. Returns the changed paths. */
export function syncEntries(root) {
  const changed = [];
  const { files } = expectedEntries(root);
  for (const [rel, content] of files) {
    const abs = path.join(root, rel);
    if (fs.existsSync(abs) && fs.readFileSync(abs, "utf8") === content) continue;
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
    changed.push(rel);
  }
  for (const rel of existingGeneratedEntries(root)) {
    if (files.has(rel)) continue;
    fs.rmSync(path.join(root, rel));
    const dir = path.dirname(path.join(root, rel));
    if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
    changed.push(rel);
  }
  return changed;
}
