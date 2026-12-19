// Single source of truth for the hosted starter-template demos (#4943).
// Every demo command, both demo workflows and the runbook
// (docs/ops/demos.md) read their targets from here.

import { tmpdir } from "node:os";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Every demo is scaffolded under this project name. */
export const PROJECT_NAME = "my-docs";

/**
 * GitHub Actions secret names, referenced only by the deploy step of
 * .github/workflows/demos-deploy.yml. The demo token is a dedicated
 * Cloudflare API token scoped to the demo Workers; never the production one.
 */
export const SECRETS = {
  apiToken: "CF_ZUDO_DOC_DEMOS_TOKEN",
  accountId: "CLOUDFLARE_ACCOUNT_ID",
};

/** Same date as the production wrangler.toml so both Workers share runtime semantics. */
export const COMPATIBILITY_DATE = "2024-12-01";

const STANDARD_DOC_SLUGS = [
  "components",
  "components/admonitions",
  "components/tabs",
  "getting-started",
  "getting-started/installation",
  "getting-started/introduction",
  "guides",
  "guides/customizing-your-site",
  "guides/organizing-navigation",
  "guides/writing-pages",
];

/**
 * Category slugs the icon-navs template decorates (create-zudo-doc
 * src/templates.ts); the verifier expects one icon per slug in the header nav,
 * on the home grid and in the sidebar, and none at all in the other demos.
 */
const ICON_NAV_SLUGS = ["components", "getting-started", "guides"];

function demo(id, extra) {
  const workerName = `zudo-doc-demo-${id}`;
  return Object.freeze({
    id,
    workerName,
    url: `https://${workerName}.zudolab.dev/`,
    ...extra,
  });
}

export const DEMOS = Object.freeze([
  demo("minimal", {
    docSlugs: ["getting-started"],
    docHistory: false,
    categoryIconSlugs: [],
    headerNavIconSlugs: [],
  }),
  demo("standard", {
    docSlugs: STANDARD_DOC_SLUGS,
    docHistory: true,
    categoryIconSlugs: [],
    headerNavIconSlugs: [],
  }),
  demo("icon-navs", {
    docSlugs: STANDARD_DOC_SLUGS,
    docHistory: true,
    categoryIconSlugs: ICON_NAV_SLUGS,
    headerNavIconSlugs: ICON_NAV_SLUGS,
  }),
]);

export const DEMO_IDS = DEMOS.map((entry) => entry.id);

/**
 * The starter footer copyright every template emits (create-zudo-doc
 * src/zfb-config-gen.ts starterFooterCopyright): only the framework name links.
 */
export const FOOTER_COPYRIGHT_LINK = Object.freeze({
  href: "https://zudo-doc.zudolab.dev/",
  text: "zudo-doc",
});

export function expectedFooterCopyrightText(year) {
  return `Copyright © ${year} Your Name. Built with ${FOOTER_COPYRIGHT_LINK.text}.`;
}

/** Pairs whose rendered doc content must be identical (Icon Navs only adds icons). */
export const CONTENT_PARITY_PAIRS = [["standard", "icon-navs"]];

/**
 * Candidate packages, in pack order. `dir` is relative to the repo root;
 * `depKey` is the generated project's dependency rewritten to the tarball.
 */
export const PACKAGES = [
  { name: "@takazudo/zudo-doc-history-server", dir: "packages/doc-history-server" },
  { name: "@takazudo/zudo-doc", dir: "packages/zudo-doc" },
  { name: "create-zudo-doc", dir: "packages/create-zudo-doc" },
];

export class DemoSelectionError extends Error {}

/**
 * Resolve a target argument (`all`, empty, or one template id) to demo entries.
 * Unknown ids throw so a typo can never become an empty successful run.
 */
export function selectDemos(target) {
  const value = (target ?? "").trim();
  if (value === "" || value === "all") return [...DEMOS];
  const found = DEMOS.find((entry) => entry.id === value);
  if (!found) {
    throw new DemoSelectionError(
      `Unknown demo template "${value}". Expected "all" or one of: ${DEMO_IDS.join(", ")}`,
    );
  }
  return [found];
}

export function getDemo(id) {
  return selectDemos(id)[0];
}

/** True when `child` is `parent` or lies inside it. */
export function isInside(parent, child) {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/**
 * Root of all demo output. Must stay outside the repository so the generated
 * projects are not inside this pnpm workspace or git checkout.
 */
export function resolveOutRoot(env = process.env) {
  const configured = env.ZUDO_DOC_DEMOS_DIR;
  const base = env.RUNNER_TEMP || tmpdir();
  const root = configured ? resolve(configured) : resolve(base, "zudo-doc-demos");
  if (isInside(REPO_ROOT, root)) {
    throw new DemoSelectionError(
      `Demo output ${root} is inside the repository ${REPO_ROOT}; set ZUDO_DOC_DEMOS_DIR to a directory outside it.`,
    );
  }
  return root;
}

export function demoPaths(outRoot, id) {
  const demoDir = resolve(outRoot, id);
  const projectDir = resolve(demoDir, PROJECT_NAME);
  return {
    demoDir,
    projectDir,
    distDir: resolve(projectDir, "dist"),
    manifest: resolve(demoDir, "demo-manifest.json"),
    wranglerConfig: resolve(demoDir, "wrangler.jsonc"),
    verifiedStamp: resolve(demoDir, "verified.json"),
  };
}

export function packsDir(outRoot) {
  return resolve(outRoot, "packs");
}

/** Hosting header file written into each demo's dist/ (Workers Static Assets parses it). */
export const HEADERS_FILE = [
  "# Generated by scripts/demos/build.mjs. Demo content duplicates the",
  "# starter templates; keep it out of search indexes.",
  "/*",
  "  X-Robots-Tag: noindex",
  "",
].join("\n");

/**
 * Workers Static Assets config for one demo. Static only: no `main`, no
 * bindings, no secrets, no `routes`. Custom domains are attached outside
 * Wrangler, and a config without routes makes `wrangler deploy` skip both the
 * routes and custom-domain APIs, so those domains survive every redeploy.
 */
export function wranglerConfigFor(entry, assetsDirectory) {
  return {
    name: entry.workerName,
    compatibility_date: COMPATIBILITY_DATE,
    workers_dev: false,
    preview_urls: false,
    assets: {
      directory: assetsDirectory,
      not_found_handling: "404-page",
      html_handling: "auto-trailing-slash",
    },
  };
}

/** Keys a demo Wrangler config may contain; anything else (bindings, routes, vars) fails verification. */
export const ALLOWED_WRANGLER_KEYS = [
  "name",
  "compatibility_date",
  "workers_dev",
  "preview_urls",
  "assets",
];
