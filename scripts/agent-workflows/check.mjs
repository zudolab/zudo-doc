#!/usr/bin/env node
// Verify the agent instruction/skill layout (docs/ops/agent-instructions.md):
//   1. every scoped CLAUDE.md is "@AGENTS.md" beside a canonical AGENTS.md;
//   2. generated Claude/Grok entries and legacy aliases match .agents/skills;
//   3. nothing untracked or machine-local would be published by docSources.
// Usage: node scripts/agent-workflows/check.mjs [--root DIR]
import path from "node:path";
import { entryFindings, gitTrackedSet, instructionFindings, privacyFindings } from "./lib.mjs";

const args = process.argv.slice(2);
const rootIndex = args.indexOf("--root");
const root = rootIndex >= 0 ? path.resolve(args[rootIndex + 1]) : path.resolve(import.meta.dirname, "../..");
const tracked = gitTrackedSet(root);
const groups = [
  ["instructions", instructionFindings(root, tracked)],
  ["skill entries", entryFindings(root)],
  ["docSources privacy", privacyFindings(root, tracked)],
];
let failed = false;
for (const [name, findings] of groups) {
  if (findings.length === 0) {
    console.log(`ok   ${name}`);
    continue;
  }
  failed = true;
  console.error(`FAIL ${name}`);
  for (const f of findings) console.error(`  - ${f}`);
}
process.exit(failed ? 1 : 0);
