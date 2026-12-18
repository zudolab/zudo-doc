// Shared helpers for the scripts/demos/* commands.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { DemoSelectionError, REPO_ROOT, selectDemos } from "./config.mjs";

export function log(message) {
  process.stdout.write(`[demos] ${message}\n`);
}

export function fail(message) {
  process.stderr.write(`::error::${message}\n`);
  process.exit(1);
}

/** Run a command with inherited stdio; throws with the command line on a non-zero exit. */
export function run(command, args, { cwd = REPO_ROOT, env = {}, unset = [], capture = false } = {}) {
  log(`$ ${[command, ...args].join(" ")}  (cwd: ${cwd})`);
  const childEnv = { ...process.env, ...env };
  for (const key of unset) delete childEnv[key];
  const result = spawnSync(command, args, {
    cwd,
    env: childEnv,
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (capture) process.stderr.write(`${result.stdout ?? ""}${result.stderr ?? ""}`);
    throw new Error(`${command} ${args.join(" ")} exited with ${result.status} in ${cwd}`);
  }
  return capture ? result.stdout.trim() : "";
}

/** Parse the shared `[template|all]` positional argument. */
export function demosFromArgv(argv = process.argv.slice(2)) {
  const positional = argv.filter((arg) => arg !== "--" && !arg.startsWith("--"));
  if (positional.length > 1) {
    fail(`Expected at most one template argument, got: ${positional.join(" ")}`);
  }
  try {
    return selectDemos(positional[0]);
  } catch (error) {
    if (error instanceof DemoSelectionError) fail(error.message);
    throw error;
  }
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function writeJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

export function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/** Every file under `dir`, as sorted POSIX paths relative to it. */
export function listFiles(dir) {
  const out = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(relative(dir, full).split(sep).join("/"));
    }
  };
  walk(dir);
  return out.sort();
}

/** Content digest of a directory tree (paths + bytes), used to bind verification to deploys. */
export function hashTree(dir) {
  const hash = createHash("sha256");
  for (const file of listFiles(dir)) {
    hash.update(file);
    hash.update("\0");
    hash.update(readFileSync(join(dir, file)));
    hash.update("\0");
  }
  return hash.digest("hex");
}

export function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

export function isFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}
