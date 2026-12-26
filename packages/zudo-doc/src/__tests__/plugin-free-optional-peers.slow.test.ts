// Packed-tarball proof for plugin-free optional peers (#4877, #4882).
//
// The route-injection slow tests symlink the workspace `node_modules`. That
// does not prove a consumer whose config ends in `plugins: []` and whose
// install never saw the optional peers. This file `npm pack`s the package and
// `pnpm install`s that tarball into temp projects outside the repo, with the
// published ZFB 10.2.0 family pinned and optional peers either absent or
// installed on purpose.
//
// Ports 4791–4793 stay clear of the showcase dev servers (4321/4322) and the
// route-injection dev probes (4615–4625).

import { afterAll, describe, expect, it } from "vitest";
import { execSync, spawn, type ChildProcess, type ExecSyncOptions } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));
const ZFB = "10.2.0";
const ZDTP = "0.12.0";
const OPTIONAL_PEERS = ["diff", "katex", "@takazudo/zdtp"] as const;
const DOCS_MARKER = "PLUGIN-FREE-MARKER: docs-rendered";
const HOST_MARKER = "host-peer-proof";

const tempDirs: string[] = [];
const devServers: ChildProcess[] = [];

afterAll(() => {
  for (const child of devServers) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

function trackedTemp(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

function packPackage(): string {
  const packDir = trackedTemp("zudo-doc-plugin-free-pack-");
  execSync(`npm pack --pack-destination "${packDir}"`, {
    cwd: PKG_ROOT,
    stdio: "pipe",
    encoding: "utf-8",
  });
  const tgz = readdirSync(packDir).find((name) => name.endsWith(".tgz"));
  if (!tgz) throw new Error(`npm pack produced no tarball in ${packDir}`);
  return join(packDir, tgz);
}

interface ConsumerOptions {
  peers: boolean;
  plugins: "empty" | "preset";
  /** Feature flags forwarded to zudoDoc(). Preset plugins follow these. */
  features: { docHistory: boolean; math: boolean; bundleZdtp?: boolean };
  hostPeerPage: boolean;
  hostPanel: boolean;
  mathPage: boolean;
}

function zudoDocCall(options: ConsumerOptions): string {
  const fields = [
    'siteName: "Plugin Free Consumer"',
    "designTokenPanel: false",
    "packageOwnedRoutes: false",
    "sitemap: false",
    `docHistory: ${options.features.docHistory}`,
    `math: ${options.features.math}`,
  ];
  if (options.features.bundleZdtp !== undefined) {
    fields.push(`bundleZdtp: ${options.features.bundleZdtp}`);
  }
  return `zudoDoc({\n    ${fields.join(",\n    ")},\n  })`;
}

function writeConsumer(dir: string, tarball: string, options: ConsumerOptions): void {
  mkdirSync(join(dir, "vendor"), { recursive: true });
  const packedName = "zudo-doc.tgz";
  writeFileSync(join(dir, "vendor", packedName), readFileSync(tarball));

  const deps: Record<string, string> = {
    "@takazudo/zudo-doc": "file:./vendor/zudo-doc.tgz",
    "@takazudo/zfb": ZFB,
    "@takazudo/zfb-md-wasm": ZFB,
    "@takazudo/zfb-runtime": ZFB,
    zod: "^4.6.7",
    "@takazudo/zudo-doc-history-server": "16.0.1",
  };
  if (options.peers) {
    deps["@takazudo/zdtp"] = ZDTP;
    deps.diff = "^9.0.0";
    deps.katex = "^0.19.1";
  }
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify(
      {
        name: "plugin-free-optional-peers-consumer",
        private: true,
        type: "module",
        dependencies: deps,
      },
      null,
      2,
    ),
  );
  writeFileSync(
    join(dir, "pnpm-workspace.yaml"),
    [
      "minimumReleaseAge: 0",
      "trustPolicyExclude:",
      '  - "@takazudo/*"',
      "autoInstallPeers: false",
      "allowBuilds:",
      "  esbuild: true",
      '  "@takazudo/zfb": true',
      '  "@takazudo/zfb-linux-x64-gnu": true',
      '  "@takazudo/zfb-linux-arm64-gnu": true',
      "",
    ].join("\n"),
  );
  writeFileSync(join(dir, ".npmrc"), "auto-install-peers=false\n");
  writeFileSync(
    join(dir, "tsconfig.json"),
    JSON.stringify(
      {
        extends: "@takazudo/zudo-doc/tsconfig.base.json",
        include: ["src", "pages", "zfb.config.ts"],
        compilerOptions: { paths: { "@/*": ["./src/*"] } },
      },
      null,
      2,
    ),
  );

  const configBody = options.plugins === "empty"
    ? `defineConfig({\n  ...${zudoDocCall(options)},\n  plugins: [],\n})`
    : `defineConfig(${zudoDocCall(options)})`;
  writeFileSync(
    join(dir, "zfb.config.ts"),
    [
      'import { defineConfig } from "zfb/config";',
      'import { zudoDoc } from "@takazudo/zudo-doc/config";',
      "",
      `export default ${configBody};`,
      "",
    ].join("\n"),
  );

  mkdirSync(join(dir, "src/styles"), { recursive: true });
  writeFileSync(
    join(dir, "src/styles/global.css"),
    [
      "@layer zw-reset, zd-flow;",
      '@import "@takazudo/zudo-doc/theme.css";',
      '@import "@takazudo/zudo-doc/content.css";',
      '@import "@takazudo/zudo-doc/page-loading.css";',
      '@import "@takazudo/zudo-doc/features.css";',
      ":root {}",
      "",
    ].join("\n"),
  );

  const docsDir = join(dir, "src/content/docs/getting-started");
  mkdirSync(docsDir, { recursive: true });
  writeFileSync(
    join(docsDir, "index.mdx"),
    [
      "---",
      "title: Getting Started",
      "sidebar_position: 1",
      "---",
      "",
      "Plugin-free render proof.",
      "",
      DOCS_MARKER,
      "",
    ].join("\n"),
  );
  if (options.mathPage) {
    writeFileSync(
      join(dir, "src/content/docs/math.mdx"),
      [
        "---",
        "title: Math",
        "sidebar_position: 2",
        "---",
        "",
        '<MathBlock latex="x^2" block />',
        "",
      ].join("\n"),
    );
  }

  mkdirSync(join(dir, "pages/docs"), { recursive: true });
  writeFileSync(join(dir, "pages/docs/[[...slug]].tsx"), DOCS_PAGE);
  if (options.hostPeerPage) {
    writeFileSync(join(dir, "pages/host-peers.tsx"), HOST_PEER_PAGE);
  }
  if (options.hostPanel) {
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src/host-panel-config.ts"), HOST_PANEL_CONFIG);
    writeFileSync(join(dir, "src/host-panel-island.tsx"), HOST_PANEL_ISLAND);
    writeFileSync(join(dir, "pages/host-panel.tsx"), HOST_PANEL_PAGE);
  }
}

const DOCS_PAGE = `/** @jsxRuntime automatic */
import type { PageContext, PathsContext, StaticPropsContext } from "@takazudo/zfb/content";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { createRouteContextPayload } from "@takazudo/zudo-doc/route-context-payload";
import { getDocPageStaticProps } from "@takazudo/zudo-doc/route-context";
import { createChromeLoader } from "@takazudo/zudo-doc/chrome";
import type { DocPageBaseProps, DocRouteProps } from "@takazudo/zudo-doc/doc-page-props";

const payload = createRouteContextPayload({
  siteTitle: "Plugin Free Consumer",
  settings: {
    designTokenPanel: false,
    docHistory: false,
    math: false,
    packageOwnedRoutes: false,
  },
});
const loadPage = createChromeLoader(payload);

export const frontmatter = { title: "Docs" };

export async function paths({
  content,
}: PathsContext): Promise<Array<{ params: { slug: string[] }; props: DocRouteProps }>> {
  const { routeCtx } = await loadPage(content);
  const locale = routeCtx.defaultLocale;
  const source = routeCtx.resolveNavSource(locale, undefined);
  return routeCtx.buildDocRouteEntries({
    source,
    locale,
    routeSig: \`docs;\${locale}\`,
  }).map((item) => ({
    params: { slug: item.slugParams },
    props: item.props as DocRouteProps,
  }));
}

export const getStaticProps = (ctx: StaticPropsContext) => getDocPageStaticProps(ctx, payload.settings);

type PageArgs = DocPageBaseProps & { params: { slug: string[] } };

export default async function DocsPage(
  props: PageArgs,
  { content }: PageContext,
): Promise<JSX.Element> {
  const { routeCtx, chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: routeCtx.defaultLocale,
    docHistoryContentDir: routeCtx.settings.docsDir,
  });
}
`;

const HOST_PANEL_CONFIG = `import type { PanelConfig } from "@takazudo/zdtp";

export function buildDesignTokenPanelConfig(_mode: "light" | "dark"): PanelConfig {
  return {
    storagePrefix: "zudo-doc-tweak",
    consoleNamespace: "zudoDoc",
    modalClassPrefix: "zudo-doc-design-token-panel-modal",
    schemaId: "zudo-design-tokens/v3",
    exportFilenameBase: "zudo-doc-design-tokens",
    tabs: [
      {
        id: "host-demo-tab",
        label: "Host Demo Tab",
        tiers: [
          {
            id: "host-demo-tier",
            label: "Host Demo Tier",
            items: [
              {
                id: "host-demo-token",
                cssVar: "--dtp-host-demo-token",
                label: "DTP-HOST-CONFIG-MODULE-MARKER",
                default: "1rem",
                type: { kind: "length", step: 0.1, unit: "rem" },
              },
            ],
          },
        ],
      },
    ],
  };
}
`;

const HOST_PANEL_ISLAND = `"use client";
/** @jsxRuntime automatic */
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { runDesignTokenPanelBootstrapOnce } from "@takazudo/zudo-doc/design-token-panel-bootstrap";
import { buildDesignTokenPanelConfig } from "./host-panel-config.js";

export function HostPanelBootstrap(): JSX.Element | null {
  runDesignTokenPanelBootstrapOnce(buildDesignTokenPanelConfig);
  return null;
}
HostPanelBootstrap.displayName = "HostPanelBootstrap";
`;

const HOST_PANEL_PAGE = `/** @jsxRuntime automatic */
import { Island } from "@takazudo/zfb";
import { HostPanelBootstrap } from "../src/host-panel-island.js";

export default function HostPanelPage() {
  return (
    <html>
      <body>
        <p>HOST-PANEL-PAGE</p>
        {Island({ when: "load", children: <HostPanelBootstrap /> })}
      </body>
    </html>
  );
}
`;

const HOST_PEER_PAGE = `/** @jsxRuntime automatic */
import { diffLines } from "diff";
import { configurePanel } from "@takazudo/zdtp";

export default function HostPeersPage() {
  const changes = diffLines("alpha\\n", "beta\\n");
  return (
    <html>
      <body>
        <p>
          ${HOST_MARKER} diff={changes.length} zdtp={typeof configurePanel}
        </p>
      </body>
    </html>
  );
}
`;

function pnpmInstall(dir: string): string {
  return execSync("pnpm install --config.minimumReleaseAge=0", {
    cwd: dir,
    encoding: "utf-8",
    stdio: "pipe",
    env: { ...process.env, CI: "1" },
    timeout: 240_000,
  });
}

function zfbEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    SKIP_DOC_HISTORY: "1",
    DOC_HISTORY_SKIP_POSTBUILD: "1",
  };
}

function runZfb(dir: string, args: string[]): { ok: boolean; output: string } {
  const opts: ExecSyncOptions = {
    cwd: dir,
    encoding: "utf-8",
    stdio: "pipe",
    env: zfbEnv(),
    timeout: 180_000,
  };
  try {
    const output = execSync(`./node_modules/.bin/zfb ${args.join(" ")} 2>&1`, opts) as string;
    return { ok: true, output };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    return { ok: false, output: `${e.stdout ?? ""}\n${e.stderr ?? ""}\n${e.message ?? ""}` };
  }
}

function unresolvedOptionalPeers(log: string): string[] {
  return OPTIONAL_PEERS.filter((name) => {
    const quoted = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(
      `UNRESOLVED_IMPORT[\\s\\S]{0,500}['"]${quoted}['"]|['"]${quoted}['"][\\s\\S]{0,500}UNRESOLVED_IMPORT`,
    );
    return re.test(log);
  });
}

function readDistText(dir: string): string {
  const root = join(dir, "dist");
  if (!existsSync(root)) return "";
  const chunks: string[] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(html|js|css|mjs)$/.test(entry.name)) chunks.push(readFileSync(path, "utf-8"));
    }
  };
  walk(root);
  return chunks.join("\n");
}

function readFirstExisting(dir: string, relatives: string[]): string {
  for (const relative of relatives) {
    const path = join(dir, relative);
    if (existsSync(path)) return readFileSync(path, "utf-8");
  }
  throw new Error(`none of ${relatives.join(", ")} exist under ${dir}`);
}

function findBuiltDoc(dir: string): string {
  return readFirstExisting(dir, [
    "dist/docs/getting-started/index.html",
    "dist/docs/getting-started.html",
  ]);
}

function shareInstall(from: string, to: string): void {
  symlinkSync(join(from, "node_modules"), join(to, "node_modules"));
}

async function startDev(dir: string, port: number): Promise<{ output: () => string; kill: () => void }> {
  rmSync(join(dir, "dist"), { recursive: true, force: true });
  let output = "";
  const child = spawn("./node_modules/.bin/zfb", ["dev", "--port", String(port)], {
    cwd: dir,
    env: zfbEnv(),
    stdio: ["ignore", "pipe", "pipe"],
  });
  devServers.push(child);
  child.stdout?.on("data", (chunk: Buffer) => {
    output += chunk.toString();
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    output += chunk.toString();
  });
  const deadline = Date.now() + 45_000;
  while (!/ready on/.test(output)) {
    if (child.exitCode !== null) {
      throw new Error(`zfb dev exited ${child.exitCode} in ${dir}:\n${output}`);
    }
    if (Date.now() > deadline) {
      child.kill();
      throw new Error(`zfb dev was not ready within 45s in ${dir}:\n${output}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return {
    output: () => output,
    kill: () => {
      if (child.exitCode === null && child.signalCode === null) child.kill();
    },
  };
}

function curl(port: number, path: string): { status: number; body: string } {
  const status = execSync(
    `curl -s -o /tmp/plugin-free-body.txt -w "%{http_code}" "http://127.0.0.1:${port}${path}"`,
    { encoding: "utf-8" },
  ).trim();
  const body = existsSync("/tmp/plugin-free-body.txt")
    ? readFileSync("/tmp/plugin-free-body.txt", "utf-8")
    : "";
  return { status: Number(status), body };
}

function waitForBody(port: number, path: string, needle: string, attempts = 20): { status: number; body: string } {
  let last = { status: -1, body: "" };
  for (let i = 0; i < attempts; i++) {
    last = curl(port, path);
    if (last.status === 200 && last.body.includes(needle)) return last;
    execSync("sleep 0.5");
  }
  return last;
}

describe("plugin-free optional peers, packed pnpm consumers", () => {
  const tarball = { path: "" };
  const absent = { dir: "" };
  const ordinary = { dir: "" };
  const hosted = { dir: "" };
  const enabled = { dir: "" };
  const missing = { dir: "" };

  it("packs the package", { timeout: 180_000 }, () => {
    tarball.path = packPackage();
    expect(tarball.path.endsWith(".tgz")).toBe(true);
  });

  it("installs an isolated consumer with no optional peers", { timeout: 240_000 }, () => {
    absent.dir = trackedTemp("plugin-free-absent-");
    writeConsumer(absent.dir, tarball.path, {
      peers: false,
      plugins: "empty",
      features: { docHistory: false, math: false },
      hostPeerPage: false,
      hostPanel: false,
      mathPage: false,
    });
    const log = pnpmInstall(absent.dir);
    expect(log).not.toMatch(/ERR_PNPM/);
    expect(existsSync(join(absent.dir, "node_modules/@takazudo/zudo-doc/dist/zdtp-loader-gate.js"))).toBe(true);
    expect(existsSync(join(absent.dir, "node_modules/diff"))).toBe(false);
    expect(existsSync(join(absent.dir, "node_modules/katex"))).toBe(false);
    expect(existsSync(join(absent.dir, "node_modules/@takazudo/zdtp"))).toBe(false);
    const gate = readFileSync(
      join(absent.dir, "node_modules/@takazudo/zudo-doc/dist/zdtp-loader-gate.js"),
      "utf-8",
    );
    expect(gate).not.toContain("@takazudo/zdtp");
  });

  it("builds the plugins:[] consumer and renders the doc", { timeout: 180_000 }, () => {
    const build = runZfb(absent.dir, ["build"]);
    expect(build.ok, build.output).toBe(true);
    expect(unresolvedOptionalPeers(build.output)).toEqual([]);
    const html = findBuiltDoc(absent.dir);
    expect(html).toContain(DOCS_MARKER);
    expect(html).toContain("data-zfb-island");
    const dist = readDistText(absent.dir);
    expect(dist).not.toContain("@takazudo/zdtp:singleton");
    expect(dist).not.toContain("data-zdtp-dom-tweaker-overlay");
    expect(dist).not.toContain("No newline at end of file");
    expect(dist).not.toContain("katex-html");
  });

  it("serves the plugins:[] consumer and stays quiet across edits", { timeout: 180_000 }, async () => {
    const dev = await startDev(absent.dir, 4791);
    try {
      const first = waitForBody(4791, "/docs/getting-started", DOCS_MARKER);
      expect(first.status, first.body.slice(0, 500)).toBe(200);
      expect(first.body).toContain(DOCS_MARKER);
      expect(first.body).toContain("data-zfb-island");
      const docPath = join(absent.dir, "src/content/docs/getting-started/index.mdx");
      writeFileSync(docPath, `${readFileSync(docPath, "utf-8")}\nEDIT-1\n`);
      const edited = waitForBody(4791, "/docs/getting-started", "EDIT-1");
      expect(edited.status).toBe(200);
      expect(edited.body).toContain("EDIT-1");
      writeFileSync(docPath, `${readFileSync(docPath, "utf-8")}\nEDIT-2\n`);
      const again = waitForBody(4791, "/docs/getting-started", "EDIT-2");
      expect(again.status).toBe(200);
      expect(again.body).toContain("EDIT-2");
      expect(unresolvedOptionalPeers(dev.output())).toEqual([]);
    } finally {
      dev.kill();
    }
  });

  it("builds an ordinary preset consumer with the features off", { timeout: 180_000 }, () => {
    ordinary.dir = trackedTemp("plugin-free-ordinary-");
    writeConsumer(ordinary.dir, tarball.path, {
      peers: false,
      plugins: "preset",
      features: { docHistory: false, math: false },
      hostPeerPage: false,
      hostPanel: false,
      mathPage: false,
    });
    shareInstall(absent.dir, ordinary.dir);
    const build = runZfb(ordinary.dir, ["build"]);
    expect(build.ok, build.output).toBe(true);
    expect(unresolvedOptionalPeers(build.output)).toEqual([]);
    expect(findBuiltDoc(ordinary.dir)).toContain(DOCS_MARKER);
  });

  it("installs the optional peers in a second isolated consumer", { timeout: 240_000 }, () => {
    hosted.dir = trackedTemp("plugin-free-hosted-");
    writeConsumer(hosted.dir, tarball.path, {
      peers: true,
      plugins: "empty",
      features: { docHistory: false, math: false },
      hostPeerPage: true,
      hostPanel: false,
      mathPage: false,
    });
    pnpmInstall(hosted.dir);
    expect(existsSync(join(hosted.dir, "node_modules/diff"))).toBe(true);
    expect(existsSync(join(hosted.dir, "node_modules/katex"))).toBe(true);
    expect(existsSync(join(hosted.dir, "node_modules/@takazudo/zdtp"))).toBe(true);
  });

  it("lets the host import diff and zdtp while plugins:[] keeps the package gates", { timeout: 180_000 }, () => {
    const build = runZfb(hosted.dir, ["build"]);
    expect(build.ok, build.output).toBe(true);
    expect(unresolvedOptionalPeers(build.output)).toEqual([]);
    expect(findBuiltDoc(hosted.dir)).toContain(DOCS_MARKER);
    const hostHtml = readFirstExisting(hosted.dir, [
      "dist/host-peers/index.html",
      "dist/host-peers.html",
    ]);
    expect(hostHtml).toContain(HOST_MARKER);
    expect(hostHtml).toContain("zdtp=function");
    expect(hostHtml).toMatch(/diff=[1-9]/);
  });

  it("bundles the real loaders when zudoDoc() enables the features", { timeout: 180_000 }, () => {
    enabled.dir = trackedTemp("plugin-free-enabled-");
    writeConsumer(enabled.dir, tarball.path, {
      peers: true,
      plugins: "preset",
      features: { docHistory: true, math: true, bundleZdtp: true },
      hostPeerPage: false,
      hostPanel: true,
      mathPage: true,
    });
    shareInstall(hosted.dir, enabled.dir);
    const build = runZfb(enabled.dir, ["build"]);
    expect(build.ok, build.output).toBe(true);
    expect(unresolvedOptionalPeers(build.output)).toEqual([]);
    expect(findBuiltDoc(enabled.dir)).toContain(DOCS_MARKER);
    const dist = readDistText(enabled.dir);
    expect(dist).toContain("No newline at end of file");
    expect(dist.includes("@takazudo/zdtp:singleton") || dist.includes("data-zdtp-dom-tweaker-overlay")).toBe(true);
    expect(dist).not.toContain("@takazudo/zdtp is not bundled");
    const mathHtml = readFirstExisting(enabled.dir, [
      "dist/docs/math/index.html",
      "dist/docs/math.html",
    ]);
    // minifyHtml drops attribute quotes, so match the rendered KaTeX class.
    expect(mathHtml).toContain("katex-html");
    expect(mathHtml).toContain("x^2");
    const panelHtml = readFirstExisting(enabled.dir, [
      "dist/host-panel/index.html",
      "dist/host-panel.html",
    ]);
    expect(panelHtml).toContain("HOST-PANEL-PAGE");
    expect(panelHtml).toContain("HostPanelBootstrap");
    expect(panelHtml).not.toContain("@takazudo/zdtp is not bundled");
  });

  it("names the dropped loader plugin when features stay on under plugins:[]", { timeout: 180_000 }, () => {
    const dropped = trackedTemp("plugin-free-dropped-");
    writeConsumer(dropped, tarball.path, {
      peers: true,
      plugins: "empty",
      features: { docHistory: true, math: true, bundleZdtp: true },
      hostPeerPage: false,
      hostPanel: false,
      mathPage: true,
    });
    shareInstall(hosted.dir, dropped);
    const build = runZfb(dropped, ["build"]);
    expect(build.ok).toBe(false);
    expect(unresolvedOptionalPeers(build.output)).toEqual([]);
    expect(build.output).toContain("plugins/katex-loader");
    expect(build.output).toContain("plugins: []");
    expect(build.output).not.toContain(
      'MathBlock requires the optional peer "katex": install it and set math: true',
    );
  });

  it("keeps a meaningful missing-peer warning and MathBlock failure", { timeout: 180_000 }, () => {
    missing.dir = trackedTemp("plugin-free-missing-");
    writeConsumer(missing.dir, tarball.path, {
      peers: false,
      plugins: "preset",
      features: { docHistory: true, math: true },
      hostPeerPage: false,
      hostPanel: false,
      mathPage: false,
    });
    shareInstall(absent.dir, missing.dir);
    const quietPage = runZfb(missing.dir, ["build"]);
    expect(quietPage.ok, quietPage.output).toBe(true);
    expect(unresolvedOptionalPeers(quietPage.output)).toEqual(["diff", "katex"]);
    expect(findBuiltDoc(missing.dir)).toContain(DOCS_MARKER);

    writeFileSync(
      join(missing.dir, "src/content/docs/math.mdx"),
      "---\ntitle: Math\nsidebar_position: 2\n---\n\n<MathBlock latex=\"x^2\" block />\n",
    );
    const mathPage = runZfb(missing.dir, ["build"]);
    expect(mathPage.ok).toBe(false);
    expect(mathPage.output).toContain(
      'MathBlock requires the optional peer "katex": install it and set math: true',
    );
  });
});
