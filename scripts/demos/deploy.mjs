#!/usr/bin/env node
// Deploy verified starter-template demos to their Workers (#4943).
//
// Usage: CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
//          node scripts/demos/deploy.mjs <minimal|standard|icon-navs|all>
//
// Refuses to deploy unless scripts/demos/verify.mjs passed for exactly the
// dist/ and wrangler.jsonc on disk. Runs the root-pinned `wrangler deploy`
// with the generated config (no routes: externally attached custom domains
// are left alone; see docs/ops/demos.md). Writes a GitHub job summary with the
// target, versions and URL when $GITHUB_STEP_SUMMARY is set.

import { spawn } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { REPO_ROOT, SECRETS, demoPaths, resolveOutRoot } from "./config.mjs";
import { demosFromArgv, fail, hashTree, log, readJson, sha256File } from "./lib.mjs";

export function parseVersionId(output) {
  return output.match(/Current Version ID:\s*([0-9a-f-]{8,})/i)?.[1] ?? null;
}

/** Check a verified.json stamp against the current tree; returns a problem string or null. */
export function stampProblem(stamp, { distSha256, wranglerConfigSha256 }) {
  if (!stamp) return "no verified.json: run scripts/demos/verify.mjs first";
  if (stamp.distSha256 !== distSha256) return "dist/ changed after verification";
  if (stamp.wranglerConfigSha256 !== wranglerConfigSha256) return "wrangler.jsonc changed after verification";
  return null;
}

export function formatSummary({ entry, manifest, result, versionId, reachability, outputTail }) {
  const resolved = manifest?.resolved ?? {};
  const lines = [
    `### ${result === "success" ? "✅" : "❌"} Starter demo \`${entry.id}\`: ${result}`,
    "",
    "| Field | Value |",
    "| --- | --- |",
    `| Worker | \`${entry.workerName}\` |`,
    `| URL | ${entry.url} |`,
    `| Worker version | ${versionId ? `\`${versionId}\`` : "n/a"} |`,
    `| Source commit | \`${manifest?.source?.commit ?? "unknown"}\` |`,
    `| create-zudo-doc (packed) | ${manifest?.initializer?.version ?? "unknown"} |`,
    `| @takazudo/zudo-doc (packed) | ${resolved["@takazudo/zudo-doc"] ?? "unknown"} |`,
    `| @takazudo/zudo-doc-history-server (packed) | ${resolved["@takazudo/zudo-doc-history-server"] ?? "not installed"} |`,
    `| @takazudo/zfb (resolved) | ${resolved["@takazudo/zfb"] ?? "unknown"} |`,
  ];
  if (reachability) lines.push(`| Custom domain check | ${reachability} |`);
  if (outputTail) lines.push("", "<details><summary>Failure details</summary>", "", "```", outputTail, "```", "", "</details>");
  return `${lines.join("\n")}\n\n`;
}

function wranglerDeploy(configPath) {
  return new Promise((resolvePromise) => {
    const child = spawn("pnpm", ["exec", "wrangler", "deploy", "--config", configPath], {
      cwd: REPO_ROOT,
      env: { ...process.env, WRANGLER_SEND_METRICS: "false" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) {
      stream.on("data", (chunk) => {
        output += chunk;
        process.stdout.write(chunk);
      });
    }
    child.on("close", (code) => resolvePromise({ code: code ?? 1, output }));
  });
}

async function checkReachability(url) {
  try {
    const response = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15_000) });
    return `HTTP ${response.status}${response.headers.get("x-robots-tag") ? `, X-Robots-Tag: ${response.headers.get("x-robots-tag")}` : ""}`;
  } catch (error) {
    return `unreachable (${error.cause?.code ?? error.name}); attach the custom domain per docs/ops/demos.md`;
  }
}

async function deployDemo(entry, outRoot) {
  const paths = demoPaths(outRoot, entry.id);
  const manifest = existsSync(paths.manifest) ? readJson(paths.manifest) : null;
  const stamp = existsSync(paths.verifiedStamp) ? readJson(paths.verifiedStamp) : null;
  const problem = stampProblem(stamp, {
    distSha256: existsSync(paths.distDir) ? hashTree(paths.distDir) : null,
    wranglerConfigSha256: existsSync(paths.wranglerConfig) ? sha256File(paths.wranglerConfig) : null,
  });
  if (problem) {
    return { entry, manifest, result: "refused", reachability: null, outputTail: problem };
  }

  log(`${entry.id}: deploying ${paths.distDir} to Worker ${entry.workerName}`);
  const { code, output } = await wranglerDeploy(paths.wranglerConfig);
  const versionId = parseVersionId(output);
  const result = code === 0 ? "success" : "failure";
  const reachability = code === 0 ? await checkReachability(entry.url) : null;
  if (reachability && !reachability.startsWith("HTTP 200")) {
    process.stdout.write(`::warning::${entry.id}: ${entry.url} ${reachability}\n`);
  }
  const outputTail = code === 0 ? null : output.trim().split("\n").slice(-40).join("\n");
  return { entry, manifest, result, versionId, reachability, outputTail };
}

async function main() {
  const missing = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"].filter((key) => !process.env[key]);
  if (missing.length) {
    fail(
      `${missing.join(" and ")} not set. CI maps them from the ${SECRETS.apiToken} and ${SECRETS.accountId} secrets.`,
    );
  }
  const outRoot = resolveOutRoot();
  let failed = false;
  for (const entry of demosFromArgv()) {
    const outcome = await deployDemo(entry, outRoot);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, formatSummary(outcome));
    if (outcome.result !== "success") {
      failed = true;
      process.stdout.write(`::error::${entry.id}: deploy ${outcome.result}${outcome.outputTail ? `: ${outcome.outputTail.split("\n").at(-1)}` : ""}\n`);
    } else {
      log(`${entry.id}: deployed version ${outcome.versionId ?? "(unknown)"} → ${entry.url}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
