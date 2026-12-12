import { createHash } from "node:crypto";
import fs from "fs-extra";
import path from "path";
import type { FeatureModule } from "../compose.js";
import type { UserChoices } from "../prompts.js";
import { pmExecCommand, pmRunCommand } from "../utils.js";

// zfb writes prerendered routes and bundle assets flat under dist even when
// `base` prefixes their URLs. The packaged Cloudflare assets mirror dist
// literally, so a site and
// MCP endpoint mounted below the origin need these files at dist/<base>/.
// The agent exporter and public copier already write there; snapshot only the
// remaining flat files before copying so the step is safe to repeat.
const stageCloudflareBaseScript = `import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const dist = path.resolve("dist");
function findManifests(dir, found = []) {
  const candidate = path.join(dir, "agent", "v1", "manifest.json");
  const hasManifest = existsSync(candidate);
  if (hasManifest) found.push(candidate);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    // Skip only the owned artifact directory after finding its manifest here.
    // A consumer's configured base may itself contain an agent segment.
    if (entry.isDirectory() && !(hasManifest && entry.name === "agent")) {
      findManifests(path.join(dir, entry.name), found);
    }
  }
  return found;
}
const manifests = findManifests(dist);
if (manifests.length !== 1) throw new Error("Expected one agent/v1/manifest.json in dist");
const base = JSON.parse(readFileSync(manifests[0], "utf8")).site?.base;
if (typeof base !== "string" || !base.startsWith("/") || base.includes("\\\\")) {
  throw new Error("Invalid agent manifest site.base");
}
const segments = base.split("/").filter(Boolean);
if (segments.some((segment) => segment === "." || segment === "..")) {
  throw new Error("Invalid agent manifest site.base");
}
if (segments.length) {
  const target = path.join(dist, ...segments);
  const files = [];
  function collect(dir) {
    if (dir === target) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (dir === dist && ["_worker.js", "_zfb_inner.mjs", "__zfb", ".assetsignore"].includes(entry.name)) continue;
      const source = path.join(dir, entry.name);
      if (entry.isDirectory()) collect(source);
      else files.push(path.relative(dist, source));
    }
  }
  collect(dist);
  for (const rel of files) {
    const destination = path.join(target, rel);
    mkdirSync(path.dirname(destination), { recursive: true });
    cpSync(path.join(dist, rel), destination, { force: true });
  }
}
`;

// zfb 9 packages the completed build with `zfb-adapter-cloudflare package`
// and previews/deploys the resulting .cloudflare/output/v1/; the adapter
// requires this typed config to point at the generated dist/_worker.js.
const cloudflareConfig = (choices: UserChoices): string =>
  [
    'import { bindings, defineConfig } from "cf/config";',
    'import * as entrypoint from "./dist/_worker.js" with { type: "cf-worker" };',
    "",
    "export default defineConfig({",
    "  worker: {",
    "    name: " + JSON.stringify(cloudflareWorkerName(choices.projectName)) + ",",
    "    entrypoint,",
    '    compatibilityDate: "2024-12-01",',
    '    compatibilityFlags: ["nodejs_compat"],',
    "    env: { ASSETS: bindings.assets() },",
    '    assets: { notFoundHandling: "404-page", runWorkerFirst: false },',
    "  },",
    "});",
    "",
  ].join("\n");

function cloudflareWorkerName(projectName: string): string {
  const normalized = projectName
    .replace(/[._]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (normalized.length <= 63) return normalized;

  const suffix = createHash("sha256")
    .update(projectName)
    .digest("hex")
    .slice(0, 8);
  const prefix = normalized.slice(0, 54).replace(/-+$/g, "");
  return prefix + "-" + suffix;
}

function generateMcpReadmeSection(choices: UserChoices): string {
  const build = pmRunCommand(choices.packageManager, "build");
  const verify = pmRunCommand(choices.packageManager, "preview");
  const deploy = pmRunCommand(choices.packageManager, "deploy");

  return [
    "## Cloudflare MCP deployment",
    "",
    "This project enables the read-only <code>search</code> and <code>fetch</code> MCP tools for the current published documentation. It also builds the static agent documentation feed under <code>/agent/v1/</code> relative to the configured site base; that feed can be published separately as static files.",
    "",
    "<code>cloudflare.config.ts</code> uses a DNS-safe Worker name derived from the project name; dots and underscores become dashes, and names longer than 63 characters receive a short stable suffix.",
    "",
    "### Build and verify locally",
    "",
    "Install dependencies, then build the site and agent feed:",
    "",
    "    " + choices.packageManager + " install",
    "    " + build,
    "",
    "When <code>base</code> is a non-root path, the build stages the prerendered pages, llms files, and browser assets under that path for Cloudflare. The Worker entry remains at <code>dist/_worker.js</code>.",
    "",
    "Package the build as Cloudflare Build Output and run it locally:",
    "",
    "    " + verify,
    "",
    "The preview script runs <code>zfb-adapter-cloudflare package --mode preview</code>, which writes <code>.cloudflare/output/v1/</code>, and then <code>zfb preview</code>, which serves that output with the local Workerd runtime. It serves the generated site and MCP route without Cloudflare credentials. Use the printed URL to verify the site before deployment.",
    "",
    "### Deploy to your Cloudflare account",
    "",
    "Set the public canonical origin in the zfb.config.ts file before deploying. For a site hosted at https://docs.example.com, add <code>siteUrl: \"https://docs.example.com\"</code> inside <code>zudoDoc({ ... })</code>. If the site is hosted below an origin path, set its <code>base</code> separately; the MCP URL combines the origin, base, and <code>/mcp</code>.",
    "",
    "Authenticate the Cloudflare CLI with the account that should own this Worker, then deploy explicitly:",
    "",
    "    " + pmExecCommand(choices.packageManager, "cf auth login"),
    "    " + deploy,
    "",
    "Scaffolding and building do not log in or deploy. The deploy command packages the build with <code>--mode production</code> and runs <code>cf deploy --prebuilt</code>, which publishes this project to the Cloudflare account selected by the CLI.",
    "",
    "### Connect an MCP client",
    "",
    "Connect a client that supports Streamable HTTP to:",
    "",
    "    <siteUrl><base>/mcp",
    "",
    "For a root-hosted site, this is https://docs.example.com/mcp. For a site with <code>base: \"/manual\"</code>, it is https://docs.example.com/manual/mcp. Set <code>siteUrl</code> to the stable public canonical origin so search and fetch results cite correct human-readable URLs. Connecting a ChatGPT MCP client is a separate owner-controlled step.",
    "",
    "## Public documentation only",
    "",
    "The MCP endpoint and static agent feed expose public documentation included in the build. The package's draft, unlisted, and <code>search_exclude</code> rules apply to the generated corpus. <code>robots.txt</code>, <code>noindex</code>, and an unlisted flag are not authentication. Do not enable this feature for protected or private documentation. Cloudflare account setup, access controls, and any usage costs remain the site owner's responsibility.",
    "",
  ].join("\n");
}

/**
 * Optional Cloudflare Workers deployment files for the MCP feature.
 * Static agent-export-only projects do not select this module or gain any
 * provider dependencies/configuration.
 */
export const mcpFeature: FeatureModule = (choices) => ({
  name: "mcp",
  injections: [],
  postProcess: async (targetDir) => {
    await fs.outputFile(
      path.join(targetDir, "cloudflare.config.ts"),
      cloudflareConfig(choices),
    );
    // The base README.md (with the documentation-policy pointer) is written
    // before features compose; append the deployment section to it.
    const readmePath = path.join(targetDir, "README.md");
    const baseReadme = await fs.readFile(readmePath, "utf-8");
    await fs.outputFile(
      readmePath,
      baseReadme.replace(/\n*$/, "\n\n") + generateMcpReadmeSection(choices),
    );
    await fs.outputFile(
      path.join(targetDir, "scripts/stage-cloudflare-base.mjs"),
      stageCloudflareBaseScript,
    );
  },
});
