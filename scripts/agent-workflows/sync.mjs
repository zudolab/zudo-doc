#!/usr/bin/env node
// Regenerate the Claude Code / Grok Build skill entry points from .agents/skills.
// Usage: node scripts/agent-workflows/sync.mjs [--root DIR]
import path from "node:path";
import { syncEntries } from "./lib.mjs";

const args = process.argv.slice(2);
const rootIndex = args.indexOf("--root");
const root = rootIndex >= 0 ? path.resolve(args[rootIndex + 1]) : path.resolve(import.meta.dirname, "../..");
const changed = syncEntries(root);
console.log(changed.length ? `agent-workflows sync: updated ${changed.length} file(s)\n${changed.map((c) => `  ${c}`).join("\n")}` : "agent-workflows sync: entries already current");
