#!/usr/bin/env node
// Serve built starter-template demos locally with Workers semantics (#4943).
//
// Usage: node scripts/demos/preview.mjs [all|minimal|standard|icon-navs] [--port=8791]
//
// Runs `wrangler dev` (the root-pinned Wrangler) against each demo's generated
// wrangler.jsonc, so 404-page handling, auto-trailing-slash redirects and the
// dist/_headers noindex rule behave as they do on the deployed Worker. With
// `all`, demos get ports 10 apart in config order (8791, 8801, 8811). Ctrl-C stops them.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

import { REPO_ROOT, demoPaths, resolveOutRoot } from "./config.mjs";
import { demosFromArgv, fail, log } from "./lib.mjs";

const portArg = process.argv.find((arg) => arg.startsWith("--port="));
const basePort = portArg ? Number(portArg.slice("--port=".length)) : 8791;
if (!Number.isInteger(basePort) || basePort <= 0) fail(`invalid ${portArg}`);

const outRoot = resolveOutRoot();
const children = demosFromArgv().map((entry, index) => {
  const { wranglerConfig } = demoPaths(outRoot, entry.id);
  if (!existsSync(wranglerConfig)) fail(`${entry.id}: ${wranglerConfig} missing; run scripts/demos/build.mjs ${entry.id}`);
  // wrangler dev also binds helper ports next to --port; space instances apart.
  const port = basePort + index * 10;
  log(`${entry.id}: http://127.0.0.1:${port}/ (deploys to ${entry.url})`);
  return spawn(
    "pnpm",
    [
      "exec", "wrangler", "dev", "--config", wranglerConfig,
      "--ip", "127.0.0.1", "--port", String(port), "--inspector-port", String(port + 1),
    ],
    { cwd: REPO_ROOT, stdio: "inherit", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } },
  );
});

let exitCode = 0;
let remaining = children.length;
for (const child of children) {
  child.on("exit", (code) => {
    if (code) exitCode = code;
    remaining -= 1;
    if (remaining === 0) process.exit(exitCode);
  });
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    for (const child of children) child.kill(signal);
  });
}
