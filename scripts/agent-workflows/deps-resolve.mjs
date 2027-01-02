#!/usr/bin/env node
// Local dependency resolver for the l-zudo-bump / l-deps-bump skills.
//
//   node scripts/agent-workflows/deps-resolve.mjs --scope takazudo|third-party [names...]
//        [--json] [--apply] [--channel stable|next] [--include-major] [--root DIR]
//        [--registry-fixture FILE] [--now ISO]
//
// Dry-run is the default and writes nothing. --apply rewrites every selected spec first, then
// resolves each affected operating root once (`pnpm install`) and compares `pnpm audit` before
// and after. Pure Node; registry reads use fetch (or a JSON fixture for offline tests).

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Operating roots. Past investigations and test fixtures are deliberately not listed. */
export const OPERATING_ROOTS = [
  { root: ".", lockfile: "pnpm-lock.yaml", workspace: "pnpm-workspace.yaml" },
  { root: "tools/pr-preview", lockfile: "tools/pr-preview/pnpm-lock.yaml", workspace: "tools/pr-preview/pnpm-workspace.yaml" },
];

/** The zfb toolchain family must move together (RELEASE.md, "Bumping the toolchain"). */
export const FAMILIES = [["@takazudo/zfb", "@takazudo/zfb-runtime", "@takazudo/zfb-adapter-cloudflare", "@takazudo/zfb-md-wasm"]];

export const DEP_FIELDS = ["dependencies", "devDependencies", "optionalDependencies"];
export const MIN_RELEASE_AGE_MINUTES = 1440;

// ── semver ────────────────────────────────────────────────────────────────────
const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
export function parseSemver(v) {
  const m = String(v).match(SEMVER);
  if (!m) return null;
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ? m[4].split(".") : [] };
}
export function compareSemver(a, b) {
  const x = typeof a === "string" ? parseSemver(a) : a;
  const y = typeof b === "string" ? parseSemver(b) : b;
  for (const k of ["major", "minor", "patch"]) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
  if (!x.pre.length && !y.pre.length) return 0;
  if (!x.pre.length) return 1;
  if (!y.pre.length) return -1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    const pn = /^\d+$/.test(p);
    const qn = /^\d+$/.test(q);
    if (pn && qn && +p !== +q) return +p < +q ? -1 : 1;
    if (pn !== qn) return pn ? -1 : 1;
    if (p !== q) return p < q ? -1 : 1;
  }
  return 0;
}

// ── specs ─────────────────────────────────────────────────────────────────────
/** Classify a dependency spec. */
export function parseSpec(name, spec) {
  if (typeof spec !== "string") return { kind: "unsupported", name, spec };
  if (spec.startsWith("workspace:")) return { kind: "workspace", name, spec };
  if (/^(link|file|git\+|git:|github:|https?:|catalog:)/.test(spec)) return { kind: "unsupported", name, spec };
  let target = name;
  let range = spec;
  let alias = false;
  if (spec.startsWith("npm:")) {
    const body = spec.slice(4);
    const at = body.lastIndexOf("@");
    if (at <= 0) return { kind: "unsupported", name, spec };
    target = body.slice(0, at);
    range = body.slice(at + 1);
    alias = true;
  }
  const m = range.match(/^([\^~]?)(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/);
  if (!m) return { kind: "unsupported", name, spec, reason: "complex range" };
  return { kind: m[1] ? "range" : "pin", name, spec, target, alias, op: m[1], version: m[2] };
}

export function renderSpec(parsed, version) {
  const range = `${parsed.op}${version}`;
  return parsed.alias ? `npm:${parsed.target}@${range}` : range;
}

// ── workspace config ──────────────────────────────────────────────────────────
/** Read a top-level YAML string list (e.g. `packages:`) without a YAML dependency. */
export function yamlList(text, key) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.trim() === `${key}:`);
  if (start < 0) return [];
  const items = [];
  for (const line of lines.slice(start + 1)) {
    if (/^\s*#/.test(line) || line.trim() === "") continue;
    const m = line.match(/^\s+-\s+"?([^"]+?)"?\s*$/);
    if (!m) break;
    items.push(m[1]);
  }
  return items;
}

export function matchesPattern(name, version, patterns) {
  return patterns.some((p) => {
    if (p.endsWith("/*")) return name.startsWith(p.slice(0, -1));
    const at = p.lastIndexOf("@");
    if (at > 0) return p.slice(0, at) === name && p.slice(at + 1) === version;
    return p === name;
  });
}

function manifestsOf(repo, opRoot) {
  const ws = path.join(repo, opRoot.workspace);
  const globs = fs.existsSync(ws) ? yamlList(fs.readFileSync(ws, "utf8"), "packages") : ["."];
  const dirs = new Set([opRoot.root]);
  for (const g of globs) {
    if (g === ".") continue;
    if (g.endsWith("/*")) {
      const base = path.join(repo, opRoot.root, g.slice(0, -2));
      if (!fs.existsSync(base)) continue;
      for (const d of fs.readdirSync(base, { withFileTypes: true })) {
        if (d.isDirectory() && fs.existsSync(path.join(base, d.name, "package.json"))) dirs.add(path.posix.join(opRoot.root, g.slice(0, -2), d.name));
      }
    } else {
      dirs.add(path.posix.join(opRoot.root, g));
    }
  }
  return [...dirs].map((d) => path.posix.normalize(`${d}/package.json`)).filter((p) => fs.existsSync(path.join(repo, p)));
}

// ── registry ──────────────────────────────────────────────────────────────────
export function fixtureRegistry(data) {
  return async (name) => {
    if (!(name in data)) throw new Error(`registry fixture has no entry for ${name}`);
    return data[name];
  };
}

export function npmRegistry(base = "https://registry.npmjs.org") {
  return async (name) => {
    const res = await fetch(`${base}/${name.replace("/", "%2F")}`, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`registry ${res.status} for ${name}`);
    const json = await res.json();
    return { "dist-tags": json["dist-tags"] ?? {}, time: json.time ?? {}, versions: Object.keys(json.versions ?? {}) };
  };
}

// ── resolution ────────────────────────────────────────────────────────────────
/** Pick the target version for one spec, or explain why it stays. */
export function chooseTarget({ parsed, meta, channel, includeMajor, ageExempt, now, minAgeMinutes = MIN_RELEASE_AGE_MINUTES }) {
  const current = parseSemver(parsed.version);
  const effective = channel ?? (current.pre.length ? "next" : "stable");
  const tags = meta["dist-tags"] ?? {};
  const head = effective === "next" ? tags.next : tags.latest;
  if (!head || !parseSemver(head)) return { action: "keep", reason: `no ${effective === "next" ? "next" : "latest"} dist-tag` };
  const old = (v) => {
    if (ageExempt(v)) return true;
    const t = meta.time?.[v];
    if (!t) return false;
    return now - Date.parse(t) >= minAgeMinutes * 60_000;
  };
  const sameChannel = (v) => (effective === "next" ? true : parseSemver(v).pre.length === 0);
  const candidates = (meta.versions ?? [])
    .filter((v) => parseSemver(v) && sameChannel(v))
    .filter((v) => compareSemver(v, head) <= 0 && compareSemver(v, current) > 0)
    .filter((v) => includeMajor || parseSemver(v).major === current.major)
    .sort((a, b) => compareSemver(b, a));
  const eligible = candidates.find(old);
  if (!eligible) {
    if (candidates.length) return { action: "keep", reason: `newer versions are younger than ${minAgeMinutes} minutes` };
    if (compareSemver(head, current) < 0) return { action: "keep", reason: `${effective} tag ${head} is older than ${parsed.version}; never downgrade` };
    if (!includeMajor && parseSemver(head).major > current.major) return { action: "keep", reason: `only a major update (${head}); pass --include-major` };
    return { action: "keep", reason: "already current" };
  }
  return { action: "update", to: eligible, channel: effective, publishedAt: meta.time?.[eligible] ?? null };
}

export async function resolvePlan({ repo, scope, names = [], channel, includeMajor, registry, now = Date.now() }) {
  const plan = { scope, generatedAt: new Date(now).toISOString(), roots: [], errors: [] };
  const metaCache = new Map();
  const meta = (n) => {
    if (!metaCache.has(n)) metaCache.set(n, registry(n));
    return metaCache.get(n);
  };
  const include = includeMajor ?? scope === "takazudo";
  for (const opRoot of OPERATING_ROOTS) {
    if (!fs.existsSync(path.join(repo, opRoot.root, "package.json"))) continue;
    const wsText = fs.existsSync(path.join(repo, opRoot.workspace)) ? fs.readFileSync(path.join(repo, opRoot.workspace), "utf8") : "";
    const ageExclude = yamlList(wsText, "minimumReleaseAgeExclude");
    const manifests = manifestsOf(repo, opRoot);
    const produced = new Set(manifests.map((m) => JSON.parse(fs.readFileSync(path.join(repo, m), "utf8")).name).filter(Boolean));
    const entry = { root: opRoot.root, lockfile: opRoot.lockfile, changes: [], kept: [], skipped: [], peers: [], family: [] };
    for (const manifest of manifests) {
      const pkg = JSON.parse(fs.readFileSync(path.join(repo, manifest), "utf8"));
      for (const [pname, spec] of Object.entries(pkg.peerDependencies ?? {})) {
        const p = parseSpec(pname, spec);
        if (inScope(p.target ?? pname, scope)) entry.peers.push({ manifest, name: pname, spec, note: "peer ranges are reported, never rewritten" });
      }
      for (const field of DEP_FIELDS) {
        for (const [dname, spec] of Object.entries(pkg[field] ?? {})) {
          const parsed = parseSpec(dname, spec);
          const target = parsed.target ?? dname;
          const familyOf = FAMILIES.find((f) => f.includes(target));
          const occurrence = familyOf ? { family: familyOf[0], manifest, field, name: dname, target, spec, current: parsed.version ?? null } : null;
          if (occurrence) entry.family.push(occurrence);
          if (!inScope(target, scope)) continue;
          if (names.length && !names.includes(dname) && !names.includes(target)) continue;
          if (parsed.kind === "workspace" || produced.has(target)) {
            entry.skipped.push({ manifest, field, name: dname, spec, reason: "workspace/produced here" });
            continue;
          }
          if (parsed.kind === "unsupported") {
            entry.skipped.push({ manifest, field, name: dname, spec, reason: parsed.reason ?? "unsupported spec" });
            continue;
          }
          let m;
          try {
            m = await meta(target);
          } catch (error) {
            entry.skipped.push({ manifest, field, name: dname, spec, reason: `registry unknown: ${error.message}` });
            continue;
          }
          const decision = chooseTarget({
            parsed,
            meta: m,
            channel,
            includeMajor: include,
            now,
            ageExempt: (v) => matchesPattern(target, v, ageExclude),
          });
          if (decision.action === "update") {
            entry.changes.push({ manifest, field, name: dname, target, from: spec, to: renderSpec(parsed, decision.to), version: decision.to, channel: decision.channel, publishedAt: decision.publishedAt });
          } else {
            entry.kept.push({ manifest, field, name: dname, spec, reason: decision.reason });
          }
        }
      }
    }
    plan.roots.push(entry);
  }
  // Families move together. Check the complete RESULTING family: every occurrence in every
  // operating manifest, including members the name filter left out and members whose spec or
  // registry data could not be resolved. Any mismatch refuses the whole plan (atomic).
  for (const family of FAMILIES) {
    const moved = plan.roots.some((r) => r.changes.some((c) => family.includes(c.target)));
    if (!moved) continue;
    const resulting = [];
    for (const root of plan.roots) {
      for (const occ of root.family.filter((o) => o.family === family[0])) {
        const change = root.changes.find((c) => c.manifest === occ.manifest && c.field === occ.field && c.name === occ.name);
        resulting.push({ where: `${occ.manifest} ${occ.name}`, version: change ? change.version : occ.current });
      }
    }
    const unknown = resulting.filter((r) => r.version === null).map((r) => r.where);
    const distinct = new Set(resulting.filter((r) => r.version !== null).map((r) => r.version));
    if (unknown.length) plan.errors.push(`family update refused: unresolvable ${family[0]} family spec(s): ${unknown.join(", ")}`);
    if (distinct.size > 1) {
      const detail = resulting.map((r) => `${r.where}=${r.version ?? "unknown"}`).join(", ");
      plan.errors.push(`partial family update refused: ${family.join(", ")} would end on ${[...distinct].join(" / ")} (${detail})`);
    }
  }
  plan.lockfilesToChange = plan.roots.filter((r) => r.changes.length).map((r) => r.lockfile);
  return plan;
}

function inScope(name, scope) {
  const first = name.startsWith("@takazudo/");
  return scope === "takazudo" ? first : !first;
}

// ── apply ─────────────────────────────────────────────────────────────────────
/** Parse `pnpm audit --json` output. Anything that is not a valid report is `unknown`, never clean. */
export function summarizeAudit(raw) {
  let json;
  try {
    json = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch (error) {
    return { status: "unknown", reason: `audit output is not JSON: ${error.message}` };
  }
  if (json === null || typeof json !== "object") return { status: "unknown", reason: "audit output is not an object" };
  if (json.error) return { status: "unknown", reason: `audit error: ${json.error.code ?? ""} ${json.error.summary ?? json.error.message ?? ""}`.trim() };
  const v = json.metadata?.vulnerabilities;
  const levels = ["info", "low", "moderate", "high", "critical"];
  if (!v || typeof v !== "object" || !["low", "moderate", "high", "critical"].every((k) => Number.isInteger(v[k]))) {
    return { status: "unknown", reason: "audit report has no metadata.vulnerabilities counts" };
  }
  const out = { status: "ok" };
  for (const k of levels) out[k] = Number.isInteger(v[k]) ? v[k] : 0;
  return out;
}

function runAudit(run, cwd) {
  try {
    return summarizeAudit(run("pnpm", ["audit", "--json"], cwd));
  } catch (error) {
    return { status: "unknown", reason: `audit failed: ${error.message}` };
  }
}

function defaultRun(cmd, args, cwd) {
  try {
    return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    // audit exits non-zero when it finds advisories; summarizeAudit still validates the report
    // and turns an error payload or junk into `unknown`.
    if (args[0] === "audit" && typeof error.stdout === "string" && error.stdout.trim()) return error.stdout;
    throw error;
  }
}

/** Rewrite every change at once, resolve each affected root once, compare audits. */
export function applyPlan(repo, plan, { run = defaultRun } = {}) {
  if (plan.errors.length) throw new Error(`plan has errors; refusing to apply:\n${plan.errors.join("\n")}`);
  const result = { roots: [] };
  const affected = plan.roots.filter((r) => r.changes.length);
  const before = new Map();
  for (const r of affected) before.set(r.root, runAudit(run, path.join(repo, r.root)));
  const byManifest = new Map();
  for (const r of affected) for (const c of r.changes) byManifest.set(c.manifest, [...(byManifest.get(c.manifest) ?? []), c]);
  for (const [manifest, changes] of byManifest) {
    const abs = path.join(repo, manifest);
    const text = fs.readFileSync(abs, "utf8");
    const pkg = JSON.parse(text);
    for (const c of changes) pkg[c.field][c.name] = c.to;
    const indent = text.match(/^(\s+)"/m)?.[1] ?? "  ";
    fs.writeFileSync(abs, `${JSON.stringify(pkg, null, indent)}\n`);
  }
  for (const r of affected) {
    const cwd = path.join(repo, r.root);
    run("pnpm", ["install"], cwd);
    const after = runAudit(run, cwd);
    const b = before.get(r.root);
    let comparison;
    if (b.status !== "ok" || after.status !== "ok") comparison = "unknown";
    else comparison = after.high > b.high || after.critical > b.critical ? "regressed" : "not-regressed";
    result.roots.push({ root: r.root, lockfile: r.lockfile, installs: 1, auditBefore: b, auditAfter: after, comparison });
  }
  // A clean result needs a valid audit on both sides; unknown is reported, never claimed clean.
  result.ok = result.roots.every((r) => r.comparison === "not-regressed");
  result.auditUnknown = result.roots.some((r) => r.comparison === "unknown");
  return result;
}

// ── CLI ───────────────────────────────────────────────────────────────────────
function printTable(plan) {
  for (const r of plan.roots) {
    console.log(`\n${r.root} (${r.lockfile}): ${r.changes.length} change(s)`);
    for (const c of r.changes) console.log(`  ${c.manifest} ${c.field} ${c.name}: ${c.from} -> ${c.to} [${c.channel}]`);
    for (const k of r.kept) console.log(`  = ${c2(k)}`);
    for (const s of r.skipped) console.log(`  - ${s.manifest} ${s.name} ${s.spec}: ${s.reason}`);
  }
  for (const e of plan.errors) console.error(`ERROR ${e}`);
  function c2(k) {
    return `${k.manifest} ${k.name} ${k.spec}: ${k.reason}`;
  }
}

async function main(argv) {
  const opt = { names: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--scope") opt.scope = argv[++i];
    else if (a === "--json") opt.json = true;
    else if (a === "--apply") opt.apply = true;
    else if (a === "--dry-run") opt.apply = false;
    else if (a === "--channel") opt.channel = argv[++i];
    else if (a === "--include-major") opt.includeMajor = true;
    else if (a === "--root") opt.root = argv[++i];
    else if (a === "--registry-fixture") opt.fixture = argv[++i];
    else if (a === "--now") opt.now = Date.parse(argv[++i]);
    else if (a.startsWith("--")) throw new Error(`unknown option ${a}`);
    else opt.names.push(a);
  }
  if (opt.scope !== "takazudo" && opt.scope !== "third-party") throw new Error("--scope takazudo|third-party is required");
  if (opt.channel && !["stable", "next"].includes(opt.channel)) throw new Error("--channel must be stable or next");
  const repo = path.resolve(opt.root ?? path.resolve(import.meta.dirname, "../.."));
  const registry = opt.fixture ? fixtureRegistry(JSON.parse(fs.readFileSync(opt.fixture, "utf8"))) : npmRegistry();
  const plan = await resolvePlan({ repo, scope: opt.scope, names: opt.names, channel: opt.channel, includeMajor: opt.includeMajor, registry, now: opt.now ?? Date.now() });
  if (opt.json) console.log(JSON.stringify(plan, null, 2));
  else printTable(plan);
  if (plan.errors.length) return 1;
  if (!opt.apply) return 0;
  const result = applyPlan(repo, plan);
  console.log(JSON.stringify(result, null, 2));
  return result.ok ? 0 : 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(error.message);
      process.exit(1);
    },
  );
}
