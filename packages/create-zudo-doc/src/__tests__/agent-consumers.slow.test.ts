/** Packed-package, generated-consumer proof for static export and Cloudflare MCP. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import fs from "fs-extra";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import http from "node:http";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { scaffold } from "../scaffold.js";
import { FEATURES } from "../constants.js";
import type { UserChoices } from "../prompts.js";
import { installScaffoldedDeps, overrideWithLocalZudoDoc, runOrThrow } from "./slow-build-helpers.js";

const choices = (projectName: string, features: string[], defaultLang = "en", additionalLangs: string[] = []): UserChoices => ({
  projectName, features, defaultLang,
  ...(additionalLangs.length ? { additionalLangs } : {}),
  colorSchemeMode: "single", singleScheme: "Default Dark", packageManager: "pnpm",
  ...(features.includes("mcp") ? { mcpDeploy: "cloudflare" as const } : {}),
});

let root: string;
let originalCwd: string;
let worker: ChildProcess | undefined;
let workerLog = "";
let referencePromise: Promise<string> | undefined;
let adoptionZudoDocTarball: string;
const dir = (name: string) => path.join(root, name);

async function build(name: string, features: string[], defaultLang = "en", additionalLangs: string[] = [], base = "", { flatPublic = false }: { flatPublic?: boolean } = {}): Promise<string> {
  await scaffold(choices(name, features, defaultLang, additionalLangs));
  const project = dir(name);
  if (base) {
    const configPath = path.join(project, "zfb.config.ts");
    const config = await fs.readFile(configPath, "utf8");
    expect(config).toContain("zudoDoc({");
    await fs.writeFile(configPath, config.replace("zudoDoc({", `zudoDoc({\n    base: "${base}",`));
  }
  if (flatPublic) {
    // copyPublicWithBase is a zfb engine option, not a zudoDoc() setting:
    // spread the zudoDoc() result and set it beside it, as the guide shows.
    const configPath = path.join(project, "zfb.config.ts");
    const config = await fs.readFile(configPath, "utf8");
    expect(config).toMatch(/defineConfig\(\n  zudoDoc\(\{[\s\S]*\n  \}\),\n\);\n$/);
    await fs.writeFile(configPath, config
      .replace("defineConfig(\n  zudoDoc({", "defineConfig({\n  ...zudoDoc({")
      .replace(/\n  \}\),\n\);\n$/, "\n  }),\n  copyPublicWithBase: false,\n});\n"));
  }
  if (features.includes("agentExport")) {
    const docs = path.join(project, "src/content/docs");
    await fs.outputFile(path.join(docs, "agent-proof.mdx"), `---\ntitle: Agent Proof\n---\n\nThe generated consumer contains the violet platypus marker.\n\n## Example\n\nUse \`<Widget />\` literally. [Source link](./agent-proof.mdx#example).\n`);
    for (const [flag, value] of [["draft", "true"], ["unlisted", "true"], ["search_exclude", "true"]]) {
      await fs.outputFile(path.join(docs, `excluded-${flag}.mdx`), `---\ntitle: Excluded ${flag}\n${flag}: ${value}\n---\n\nsecret-${flag}-marker\n`);
    }
    // A non-routed category header and a page exercising the preserved
    // Markdown constructs (table, image, fenced code, unsupported component).
    await fs.outputFile(path.join(docs, "agent-category/index.mdx"), "---\ntitle: Agent Category\ncategory_no_page: true\n---\n\nsecret-category_no_page-marker\n");
    await fs.outputFile(path.join(docs, "agent-category/agent-rich.mdx"), [
      "---", "title: Agent Rich", "---", "",
      "| Key | Value |", "| --- | --- |", "| amber | `a\\|b` |", "",
      "![Diagram](https://example.com/diagram.png)", "",
      "```tsx title=\"example.tsx\"", "<Widget prop=\"kept\" />", "```", "",
      "<Details title=\"More\">Folded detail text.</Details>", "",
      "<Note title=\"Heads up\">Admonition body.</Note>", "",
      "<CategoryNav category={\"agent-\" + \"category\"} />", "",
    ].join("\n"));
    // Navigation tags render as link lists drawn from the published set only.
    await fs.outputFile(path.join(docs, "agent-nav.mdx"), [
      "---", "title: Agent Nav", "---", "",
      "<CategoryNav category=\"agent-category\" />", "",
      "<DocCardNav docs={[\"agent-proof\", \"excluded-draft\"]} />", "",
    ].join("\n"));
  }
  // This project is already outside the repository workspace. Let pnpm read
  // its own pnpm-workspace.yaml, including the approved binary build scripts.
  installScaffoldedDeps(project, false);
  overrideWithLocalZudoDoc(project, false);
  runOrThrow("pnpm build", project, { SKIP_DOC_HISTORY: "1" });
  return project;
}

async function artifacts(project: string, prefix = ""): Promise<{ manifest: any; index: any; output: string }> {
  const output = path.join(project, "dist", prefix, "agent/v1");
  const manifest = await fs.readJson(path.join(output, "manifest.json"));
  const index = await fs.readJson(path.join(output, "search-index.json"));
  expect(manifest.schemaVersion).toBe(1);
  expect(index.fingerprint).toBe(manifest.fingerprint);
  for (const item of manifest.items) {
    expect(await fs.pathExists(path.join(output, "items", `${item.key}.json`))).toBe(true);
  }
  return { manifest, index, output };
}

async function freePort(): Promise<number> {
  const server = net.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No local port");
  await new Promise<void>((resolve) => server.close(() => resolve()));
  return address.port;
}

async function startWorker(project: string, base = "/manual"): Promise<string> {
  workerLog = "";
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  // zfb 9: the MCP preview script packages .cloudflare/output/v1/ and serves
  // it with the adapter's Workerd preview; trailing flags reach `zfb preview`.
  worker = spawn("pnpm", ["preview", "--host", "127.0.0.1", "--port", String(port)], {
    cwd: project, env: process.env, detached: true, stdio: ["ignore", "pipe", "pipe"],
  });
  worker.stdout?.on("data", (chunk: Buffer) => { workerLog += chunk.toString(); });
  worker.stderr?.on("data", (chunk: Buffer) => { workerLog += chunk.toString(); });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (worker.exitCode !== null) throw new Error(`Cloudflare preview exited early: ${workerLog}`);
    try {
      const response = await fetch(`${origin}${base}/agent/v1/manifest.json`);
      if (response.ok) return origin;
    } catch { /* startup */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Cloudflare preview did not start: ${workerLog}`);
}

async function stopWorker(): Promise<void> {
  if (!worker?.pid) return;
  try { process.kill(-worker.pid, "SIGTERM"); } catch { /* already exited */ }
  await Promise.race([
    new Promise<void>((resolve) => worker!.once("exit", () => resolve())),
    new Promise<void>((resolve) => setTimeout(resolve, 2000)),
  ]);
  try { process.kill(-worker.pid, "SIGKILL"); } catch { /* already exited */ }
  worker = undefined;
}

// The reference helper must come from the packed candidate initializer, not
// npm's identically versioned but older 5.28.2 release or workspace source.
async function adoptionReference(): Promise<string> {
  const initializer = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const packDir = dir("initializer-pack");
  await fs.ensureDir(packDir);
  // Unlike zudo-doc, the initializer has no prepare/prepack build hook.
  // Cold slow-test jobs must pack the current CLI/API, not absent or stale dist.
  runOrThrow("pnpm build", initializer);
  runOrThrow(`pnpm pack --pack-destination "${packDir}"`, initializer);
  const tarballs = (await fs.readdir(packDir)).filter((name) => name.endsWith(".tgz"));
  expect(tarballs).toHaveLength(1);
  const tools = dir("reference-tools");
  await fs.outputJson(path.join(tools, "package.json"), {
    private: true,
    dependencies: { "create-zudo-doc": `file:${path.join(packDir, tarballs[0]!)}` },
  });
  installScaffoldedDeps(tools, false);
  runOrThrow("pnpm exec create-zudo-doc ../mcp-reference --mcp --mcp-deploy cloudflare --yes", tools);
  const reference = dir("mcp-reference");
  const referencePkg = await fs.readJson(path.join(reference, "package.json"));
  const candidatePkg = await fs.readJson(path.join(initializer, "../zudo-doc/package.json"));
  // The scaffold intentionally emits a caret range; candidate installation
  // below replaces that range with the packed artifact, never npm's release.
  expect(referencePkg.dependencies["@takazudo/zudo-doc"]).toBe(`^${candidatePkg.version}`);
  const docPackDir = dir("documentation-pack");
  await fs.ensureDir(docPackDir);
  runOrThrow(`pnpm pack --pack-destination "${docPackDir}"`, path.join(initializer, "../zudo-doc"));
  const docTarballs = (await fs.readdir(docPackDir)).filter((name) => name.endsWith(".tgz"));
  expect(docTarballs).toHaveLength(1);
  adoptionZudoDocTarball = path.join(docPackDir, docTarballs[0]!);
  return reference;
}

async function assertLocalAssets(origin: string, base: string, proof: any): Promise<void> {
  // Use the returned canonical citation's actual path on the local origin.
  const citation = new URL(proof.url);
  expect(citation.origin).toBe("https://docs.example.test");
  expect(citation.pathname).toBe(`${base}/docs/agent-proof`);
  const page = await fetch(new URL(citation.pathname, origin));
  expect(page.status).toBe(200);
  const html = await page.text();
  const resourceTags = html.match(/<(?:script|link)\b[^>]*>/g)?.join("\n") ?? "";
  // minifyHtml is enabled by default and can remove optional attribute quotes.
  // Read either legal serialization while retaining the required JS/CSS checks.
  const assets = [...resourceTags.matchAll(/\s(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)]
    .map((match) => new URL(match[1] ?? match[2] ?? match[3]!, page.url))
    .filter((asset) => /\.(?:js|css)$/.test(asset.pathname));
  expect(assets.some((asset) => asset.pathname.endsWith(".js")), resourceTags).toBe(true);
  expect(assets.some((asset) => asset.pathname.endsWith(".css")), resourceTags).toBe(true);
  for (const asset of assets) {
    expect(asset.origin).toBe(origin);
    expect(asset.pathname.startsWith(`${base}/`)).toBe(true);
    expect((await fetch(asset)).status).toBe(200);
  }
}

// A deliberately plain static file server: no rewrites, no negotiation, no
// framework headers. The operator owns media types; this one maps `.md` to
// `text/markdown; charset=utf-8` the way the guide asks a host to.
const STATIC_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".json": "application/json",
  ".txt": "text/plain; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
};
let staticServer: http.Server | undefined;
async function startStaticHost(root: string, mount: string): Promise<string> {
  staticServer = http.createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://host").pathname);
    if (mount && pathname !== mount && !pathname.startsWith(`${mount}/`)) { res.writeHead(404).end(); return; }
    let file = path.join(root, pathname.slice(mount.length));
    if (!file.startsWith(root)) { res.writeHead(404).end(); return; }
    if ((await fs.pathExists(file)) && (await fs.stat(file)).isDirectory()) {
      if (!pathname.endsWith("/")) { res.writeHead(301, { location: `${pathname}/` }).end(); return; }
      file = path.join(file, "index.html");
    }
    if (!(await fs.pathExists(file))) { res.writeHead(404, { "content-type": "text/plain" }).end("Not Found"); return; }
    res.writeHead(200, { "content-type": STATIC_TYPES[path.extname(file)] ?? "application/octet-stream" });
    res.end(await fs.readFile(file));
  });
  await new Promise<void>((resolve) => staticServer!.listen(0, "127.0.0.1", resolve));
  const address = staticServer.address();
  if (!address || typeof address === "string") throw new Error("No static host port");
  return `http://127.0.0.1:${address.port}`;
}
async function stopStaticHost(): Promise<void> {
  if (!staticServer) return;
  await new Promise<void>((resolve) => staticServer!.close(() => resolve()));
  staticServer = undefined;
}

async function htmlFiles(directory: string): Promise<string[]> {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? htmlFiles(full) : Promise.resolve(entry.name.endsWith(".html") ? [full] : []);
  }));
  return nested.flat();
}

// Every URL an agent can discover (page alternates, llms.txt, manifest) must
// fetch the generated artifact from a host that knows nothing about zudo-doc.
async function assertPortableStaticHost(project: string, base: string): Promise<void> {
  const dist = path.join(project, "dist");
  const origin = await startStaticHost(dist, base);
  try {
    const get = async (url: string, init?: RequestInit) => {
      const response = await fetch(new URL(new URL(url, origin).pathname, origin), init);
      expect(response.status, url).toBe(200);
      return response;
    };
    const alternates = new Map<string, string>();
    for (const file of await htmlFiles(dist)) {
      for (const tag of (await fs.readFile(file, "utf8")).match(/<link\b[^>]*>/g) ?? []) {
        if (!/\brel=["']?alternate\b/.test(tag) || !/\btype=["']?text\/markdown\b/.test(tag)) continue;
        alternates.set(tag.match(/\bhref=["']?([^"'\s>]+)/)![1]!, path.relative(dist, file));
      }
    }
    const manifest = await (await get(`${base}/agent/v1/manifest.json`)).json();
    expect(alternates.size).toBe(manifest.documents.length);
    const markdownUrls = new Set(manifest.documents.map((document: any) => new URL(document.markdownUrl, origin).pathname));
    for (const href of alternates.keys()) {
      expect(href.startsWith(`${base}/agent/v1/pages/`), href).toBe(true);
      expect(markdownUrls.has(href), href).toBe(true);
      const response = await get(href);
      // The media type comes from this host's own table, not from zudo-doc;
      // the decoded text proves the UTF-8 bytes (Japanese included) survive.
      expect(response.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
      expect(await response.text()).toBe(await fs.readFile(path.join(dist, href.slice(base.length)), "utf8"));
    }
    const linked = new Set<string>();
    for (const llms of [`${base}/llms.txt`, `${base}/ja/llms.txt`]) {
      for (const match of (await (await get(llms)).text()).matchAll(/\]\(([^)\s]+\.md)\)/g)) linked.add(new URL(match[1]!, origin).pathname);
    }
    expect([...linked].sort()).toEqual([...markdownUrls].sort());
    const index = await get(manifest.searchIndex.url);
    expect(createHash("sha256").update(await index.text()).digest("hex")).toBe(manifest.searchIndex.sha256);
    for (const item of manifest.items) {
      const body = await (await get(item.artifactUrl)).text();
      expect(createHash("sha256").update(body).digest("hex")).toBe(item.sha256);
    }
    for (const document of manifest.documents) {
      const page = await fetch(new URL(`${new URL(document.url, origin).pathname}/`, origin), { headers: { accept: "text/markdown" } });
      // The export lives at separate .md URLs, so the human URL is a plain
      // index.html that the host serves the same way for any Accept header.
      expect(page.status, document.url).toBe(200);
      expect(page.headers.get("content-type")).toBe("text/html; charset=utf-8");
      expect(page.headers.get("vary")).toBeNull();
    }
    // zudo-doc emits no host routing or header rules that could negotiate.
    for (const hostFile of ["_headers", "_redirects", "_worker.js"]) expect(await fs.pathExists(path.join(dist, hostFile))).toBe(false);
    expect(manifest.documents.some((document: any) => document.locale === "ja")).toBe(true);
    const proof = manifest.documents.find((document: any) => document.title === "Agent Rich");
    const rich = await (await get(proof.markdownUrl)).text();
    expect(rich).toContain("| amber | `a\\|b` |");
    expect(rich).toContain("![Diagram](https://example.com/diagram.png)");
    expect(rich).toContain('```tsx title="example.tsx"\n<Widget prop="kept" />\n```');
    expect(rich).toContain("**Details: More**\n\nFolded detail text.");
    expect(rich).toContain("**Note: Heads up**\n\nAdmonition body.");
    expect(rich).toContain("[Dynamic content unavailable in text export: CategoryNav]");
    const richItem = manifest.items.find((item: any) => item.pageId === proof.id);
    expect(JSON.parse(await (await get(richItem.artifactUrl)).text()).metadata.unsupportedDynamicContent).toBe(true);
    const navDoc = manifest.documents.find((document: any) => document.title === "Agent Nav");
    const nav = await (await get(navDoc.markdownUrl)).text();
    const richUrl = manifest.documents.find((document: any) => document.title === "Agent Rich").url;
    const proofUrl = manifest.documents.find((document: any) => document.title === "Agent Proof").url;
    expect(nav).toBe(`- [Agent Rich](${richUrl})\n\n- [Agent Proof](${proofUrl})`);
    const navItem = manifest.items.find((item: any) => item.pageId === navDoc.id);
    expect(JSON.parse(await (await get(navItem.artifactUrl)).text()).metadata.unsupportedDynamicContent).toBeUndefined();
    expect(manifest.items.find((item: any) => item.pageId === proof.id)).toBeDefined();
    const corpus = JSON.stringify(manifest) + (await (await get(manifest.searchIndex.url)).text());
    for (const secret of [project, "src/content", ".mdx", "secret-", "Agent Category"]) expect(corpus).not.toContain(secret);
  } finally {
    await stopStaticHost();
  }
}

beforeAll(async () => {
  originalCwd = process.cwd();
  root = await fs.mkdtemp(path.join(os.tmpdir(), "zudo-agent-consumers-"));
  process.chdir(root);
  await build("static-en", ["agentExport", "llmsTxt"], "en", ["ja"]);
  await build("static-ja", ["agentExport", "llmsTxt"], "ja");
  await build("static-handbook", ["agentExport", "llmsTxt"], "en", ["ja"], "/handbook", { flatPublic: true });
  await build("mcp-manual", ["agentExport", "llmsTxt", "mcp"], "en", ["ja"], "/manual");
}, 20 * 60 * 1000);

afterAll(async () => {
  await stopWorker();
  await stopStaticHost();
  process.chdir(originalCwd);
  if (root) await fs.remove(root);
});

describe("packed generated agent consumers", () => {
  it("keeps static-only builds portable and excludes unpublished pages", async () => {
    const project = dir("static-en");
    const pkg = await fs.readJson(path.join(project, "package.json"));
    expect(pkg.dependencies["@modelcontextprotocol/sdk"]).toBeUndefined();
    expect(pkg.dependencies["@takazudo/zfb-adapter-cloudflare"]).toBeUndefined();
    expect(await fs.pathExists(path.join(project, "node_modules/@modelcontextprotocol/sdk"))).toBe(false);
    expect(await fs.pathExists(path.join(project, "dist/_worker.js"))).toBe(false);
    const { manifest, index, output } = await artifacts(project);
    expect(manifest.documents.some((document: any) => document.locale === "ja")).toBe(true);
    expect(index.items.some((item: any) => item.text.includes("violet platypus marker"))).toBe(true);
    const serialized = JSON.stringify({ manifest, index });
    for (const flag of ["draft", "unlisted", "search_exclude"]) {
      expect(serialized).not.toContain(`excluded-${flag}`);
      expect(serialized).not.toContain(`secret-${flag}-marker`);
    }
    expect(await fs.readFile(path.join(output, "pages", `${manifest.documents.find((document: any) => document.title === "Agent Proof").key}.md`), "utf8")).toContain("violet platypus marker");
    const proofText = index.items.find((item: any) => item.title === "Agent Proof").text;
    expect(proofText).toContain("`<Widget />`");
    expect(proofText).toContain("[Source link](/docs/agent-proof#example)");
    expect(await fs.readFile(path.join(project, "dist/llms.txt"), "utf8")).toContain("agent");
  });

  it("serves every discovered Markdown URL from a generic static host at the root base", async () => {
    await assertPortableStaticHost(dir("static-en"), "");
  });

  it("serves a non-root base from a generic static host when dist/ is uploaded under the base", async () => {
    const project = dir("static-handbook");
    // copyPublicWithBase: false keeps public files and the export beside the flat HTML.
    expect(await fs.pathExists(path.join(project, "dist/handbook"))).toBe(false);
    const { manifest } = await artifacts(project);
    expect(manifest.site.base).toBe("/handbook");
    expect(manifest.searchIndex.url).toBe("/handbook/agent/v1/search-index.json");
    await assertPortableStaticHost(project, "/handbook");
  });

  it("leaves the export off in a default scaffold", async () => {
    const defaults = FEATURES.filter((feature) => feature.default).map((feature) => feature.value);
    expect(defaults).not.toContain("agentExport");
    await scaffold(choices("static-default", defaults, "en", ["ja"]));
    const config = await fs.readFile(path.join(dir("static-default"), "zfb.config.ts"), "utf8");
    expect(config).not.toContain("agentExport");
    expect(config).not.toContain("mcp");
  });

  it("uses the actual JA default locale for IDs and canonical routes", async () => {
    const { manifest } = await artifacts(dir("static-ja"));
    expect(manifest.defaultLocale).toBe("ja");
    const proof = manifest.documents.find((document: any) => document.title === "Agent Proof");
    expect(proof.locale).toBe("ja");
    expect(proof.url).toContain("/docs/agent-proof");
    expect(proof.url).not.toContain("/ja/docs/");
  });

  it("serves its own docs and MCP tools from the local Cloudflare runtime", async () => {
    const project = dir("mcp-manual");
    const { manifest } = await artifacts(project, "manual");
    expect(manifest.documents.some((document: any) => document.locale === "ja" && document.url.includes("/manual/ja/docs/"))).toBe(true);
    const origin = await startWorker(project);
    try {
      const htmlResponse = await fetch(`${origin}/manual/docs/agent-proof/`);
      if (htmlResponse.status !== 200) {
        const paths = (await fs.readdir(path.join(project, "dist"), { recursive: true }))
          .filter((file) => typeof file === "string" && file.endsWith(".html"))
          .filter((file) => file.includes("agent-proof"));
        throw new Error(`Expected /manual/docs/agent-proof/ HTML 200, got ${htmlResponse.status}; emitted HTML: ${JSON.stringify(paths)}`);
      }
      expect((await fetch(`${origin}/manual/agent/v1/manifest.json`)).status).toBe(200);
      const proof = manifest.documents.find((document: any) => document.title === "Agent Proof");
      expect((await fetch(`${origin}${proof.markdownUrl}`)).status).toBe(200);
      expect((await fetch(`${origin}/manual/llms.txt`)).status).toBe(200);
      const endpoint = `${origin}/manual/mcp`;
      const client = new Client({ name: "packed-consumer-test", version: "1.0.0" });
      const transport = new StreamableHTTPClientTransport(new URL(endpoint));
      await client.connect(transport);
      try {
        expect((await client.listTools()).tools.map((tool) => tool.name).sort()).toEqual(["fetch", "search"]);
        const found = await client.callTool({ name: "search", arguments: { query: "violet platypus" } });
        const results = (found.structuredContent as any).results;
        expect(results.length).toBeGreaterThan(0);
        const fetched = await client.callTool({ name: "fetch", arguments: { id: results[0].id } });
        expect(JSON.stringify(fetched.structuredContent)).toContain("violet platypus marker");
        expect((fetched.structuredContent as any).text).toContain("`<Widget />`");
        expect((fetched.structuredContent as any).text).toContain("[Source link](/manual/docs/agent-proof#example)");
        expect((await client.callTool({ name: "fetch", arguments: { id: "unknown-id" } })).isError).toBe(true);
      } finally { await client.close(); }
      const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
      for (const body of [
        { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "legacy-test", version: "1" } } },
        { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
        { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "search", arguments: { query: "violet platypus" } } },
      ]) {
        const response = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify(body) });
        expect(response.status).toBe(200);
        expect(response.headers.get("mcp-session-id")).toBeNull();
        if (body.method === "tools/call") {
          const payload = await response.json() as any;
          expect(payload.result.structuredContent.results.length).toBeGreaterThan(0);
        }
      }
      expect((await fetch(endpoint, { method: "GET" })).status).toBe(405);
      expect((await fetch(endpoint, { method: "OPTIONS" })).status).toBe(204);
      expect((await fetch(`${origin}/mcp`, { method: "POST", headers, body: "{}" })).status).toBe(404);
    } finally { await stopWorker(); }
  }, 60_000);

  it.each(["", "/manual"])("adopts and removes MCP in an existing static consumer at base %j", async (base) => {
    const name = base ? "adopt-manual" : "adopt-root";
    const project = await build(name, ["agentExport", "llmsTxt"], "en", ["ja"], base);
    const configPath = path.join(project, "zfb.config.ts");
    const packagePath = path.join(project, "package.json");
    const buildApprovalsPath = path.join(project, "pnpm-workspace.yaml");
    const originalBuildApprovals = await fs.readFile(buildApprovalsPath, "utf8");
    const authoredConfig = (await fs.readFile(configPath, "utf8"))
      .replace("zudoDoc({", 'zudoDoc({\n    siteUrl: "https://docs.example.test",');
    await fs.writeFile(configPath, authoredConfig);
    await fs.outputFile(path.join(project, "src/content/docs-ja/agent-proof.mdx"),
      "---\ntitle: 日本語の検証\n---\n\n紫色のカモノハシの設定を検証します。\n");
    // An authored build suffix must survive adoption and removal, and run
    // before staging so its output is also reachable below /manual.
    await fs.outputFile(path.join(project, "scripts/postbuild.mjs"),
      'import { writeFileSync } from "node:fs";\nwriteFileSync("dist/authored-postbuild.txt", "preserved");\n');
    const pkg = await fs.readJson(packagePath);
    const originalScripts = { ...pkg.scripts, build: `${pkg.scripts.build} && node scripts/postbuild.mjs` };
    pkg.scripts = { ...originalScripts };
    await fs.writeJson(packagePath, pkg, { spaces: 2 });
    runOrThrow("pnpm build", project, { SKIP_DOC_HISTORY: "1" });
    const originalArtifacts = await artifacts(project, base.slice(1));
    const originalLlms = await fs.readFile(path.join(project, "dist/llms.txt"), "utf8");
    expect(originalArtifacts.manifest.site.base).toBe(base || "/");

    const reference = await (referencePromise ??= adoptionReference());
    // Keep this tarball until teardown; the older helper deletes its temporary
    // tarball after install, so its file spec cannot support later reinstalls.
    pkg.dependencies["@takazudo/zudo-doc"] = `file:${adoptionZudoDocTarball}`;
    const referencePkg = await fs.readJson(path.join(reference, "package.json"));
    for (const dependency of ["@modelcontextprotocol/sdk", "@takazudo/zfb-adapter-cloudflare"]) {
      pkg.dependencies[dependency] = referencePkg.dependencies[dependency];
    }
    pkg.devDependencies.cf = referencePkg.devDependencies.cf;
    pkg.scripts = {
      ...originalScripts,
      build: `${originalScripts.build} && node scripts/stage-cloudflare-base.mjs`,
      preview: referencePkg.scripts.preview,
      deploy: referencePkg.scripts.deploy,
    };
    await fs.writeJson(packagePath, pkg, { spaces: 2 });
    await fs.writeFile(configPath, authoredConfig.replace("zudoDoc({",
      'zudoDoc({\n    mcp: true,\n    adapter: "@takazudo/zfb-adapter-cloudflare",'));
    await fs.copy(path.join(reference, "scripts/stage-cloudflare-base.mjs"),
      path.join(project, "scripts/stage-cloudflare-base.mjs"), { overwrite: false, errorOnExist: true });
    const referenceCloudflareConfig = await fs.readFile(path.join(reference, "cloudflare.config.ts"), "utf8");
    expect(referenceCloudflareConfig).toMatch(/^ {4}name: ".*",$/m);
    await fs.writeFile(path.join(project, "cloudflare.config.ts"),
      referenceCloudflareConfig.replace(/^ {4}name: ".*",$/m, `    name: ${JSON.stringify(name)},`));
    // The fixture has untouched scaffold defaults. Its MCP reference also
    // carries the existing sharp and workerd build approvals.
    await fs.copyFile(path.join(reference, "pnpm-workspace.yaml"), buildApprovalsPath);
    const originalIgnore = await fs.readFile(path.join(project, ".gitignore"), "utf8");
    await fs.writeFile(path.join(project, ".gitignore"), `${originalIgnore}\n.cloudflare/\n`);
    installScaffoldedDeps(project, false, { manifestEdited: true });

    const installedPackage = await fs.realpath(path.join(project, "node_modules/@takazudo/zudo-doc"));
    expect(installedPackage).toContain("@takazudo+zudo-doc@file+");

    // Positive omission control: the adapter build succeeds but prerendered
    // HTML is flat, so literal Cloudflare assets lack the base-prefixed page.
    runOrThrow(`pnpm exec ${originalScripts.build}`, project, { SKIP_DOC_HISTORY: "1" });
    expect(await fs.pathExists(path.join(project, "dist/docs/agent-proof/index.html"))).toBe(true);
    if (base) {
      expect(await fs.pathExists(path.join(project, "dist/manual/docs/agent-proof/index.html"))).toBe(false);
    }
    runOrThrow("pnpm build", project, { SKIP_DOC_HISTORY: "1" });
    const { manifest } = await artifacts(project, base.slice(1));
    expect(manifest.site).toEqual(originalArtifacts.manifest.site);
    const origin = await startWorker(project, base);
    try {
      const proof = manifest.documents.find((document: any) => document.title === "Agent Proof");
      await assertLocalAssets(origin, base, proof);
      const catalogPath = "/.well-known/ai-catalog.json";
      const catalog = await fetch(`${origin}${catalogPath}`);
      if (base) {
        expect(catalog.status).toBe(404);
        await catalog.body?.cancel();
        const prefixed = await fetch(`${origin}${base}${catalogPath}`);
        expect(prefixed.status).toBe(404);
        await prefixed.body?.cancel();
      } else {
        expect(catalog.status).toBe(200);
        expect(catalog.headers.get("content-type")).toBe("application/ai-catalog+json");
        expect(await catalog.json()).toMatchObject({
          specVersion: "1.0",
          host: { identifier: "docs.example.test", documentationUrl: "https://docs.example.test/" },
          entries: [{
            identifier: "urn:air:docs.example.test:mcp:docs",
            type: "application/mcp-server-card+json",
            url: "https://docs.example.test/mcp/server-card",
          }],
        });
        for (const segment of ["ja", "other", "plain"]) {
          const lookalike = await fetch(`${origin}/${segment}/ai-catalog.json`);
          expect(lookalike.status, segment).toBe(404);
          await lookalike.body?.cancel();
        }
      }
      expect(await (await fetch(`${origin}${base}/authored-postbuild.txt`)).text()).toBe("preserved");
      for (const url of [`${base}/llms.txt`, `${base}/agent/v1/manifest.json`, manifest.searchIndex.url,
        proof.markdownUrl, manifest.items.find((item: any) => item.pageId === proof.id).artifactUrl]) {
        expect((await fetch(new URL(new URL(url, origin).pathname, origin))).status).toBe(200);
      }
      const client = new Client({ name: "existing-consumer-recipe", version: "1.0.0" });
      await client.connect(new StreamableHTTPClientTransport(new URL(`${origin}${base}/mcp`)));
      try {
        expect((await client.listTools()).tools.map((tool) => tool.name).sort()).toEqual(["fetch", "search"]);
        for (const [query, marker, locale] of [
          ["violet platypus", "violet platypus marker", "en"],
          ["紫色のカモノハシ", "紫色のカモノハシ", "ja"],
        ]) {
          const found = await client.callTool({ name: "search", arguments: { query } });
          const results = (found.structuredContent as any).results;
          const match = results.find((result: any) => manifest.documents.some((document: any) =>
            document.locale === locale && document.itemIds.includes(result.id)));
          expect(match).toBeDefined();
          const fetched = await client.callTool({ name: "fetch", arguments: { id: match.id } });
          const item = fetched.structuredContent as any;
          expect(item.text).toContain(marker);
          expect(item.metadata.locale).toBe(locale);
          expect(item.url).toBe(match.url);
          const citation = new URL(item.url);
          expect(citation.origin).toBe("https://docs.example.test");
          expect(citation.pathname.startsWith(`${base}/${locale === "ja" ? "ja/" : ""}docs/`)).toBe(true);
          expect((await fetch(new URL(citation.pathname, origin))).status).toBe(200);
        }
      } finally { await client.close(); }
    } finally { await stopWorker(); }

    // The MCP-only pieces are removed; authored config/scripts/content and
    // the packed documentation dependency remain, including static export.
    await fs.writeFile(configPath, authoredConfig);
    pkg.scripts = { ...originalScripts };
    for (const dependency of ["@modelcontextprotocol/sdk", "@takazudo/zfb-adapter-cloudflare"]) {
      delete pkg.dependencies[dependency];
    }
    delete pkg.devDependencies.cf;
    await fs.writeJson(packagePath, pkg, { spaces: 2 });
    await fs.remove(path.join(project, "cloudflare.config.ts"));
    await fs.remove(path.join(project, ".cloudflare"));
    await fs.remove(path.join(project, "scripts/stage-cloudflare-base.mjs"));
    await fs.writeFile(path.join(project, ".gitignore"), originalIgnore);
    await fs.writeFile(buildApprovalsPath, originalBuildApprovals);
    installScaffoldedDeps(project, false, { manifestEdited: true });
    runOrThrow("pnpm build", project, { SKIP_DOC_HISTORY: "1" });
    const restored = await artifacts(project, base.slice(1));
    expect(restored.manifest).toEqual(manifest);
    expect(await fs.readFile(configPath, "utf8")).toBe(authoredConfig);
    expect((await fs.readJson(packagePath)).scripts).toEqual(originalScripts);
    expect(await fs.readFile(path.join(project, "dist/authored-postbuild.txt"), "utf8")).toBe("preserved");
    expect(await fs.pathExists(path.join(project, "dist/_worker.js"))).toBe(false);
    expect(await fs.pathExists(path.join(project, "dist", base.slice(1), "mcp"))).toBe(false);
    for (const dependency of ["@modelcontextprotocol/sdk", "@takazudo/zfb-adapter-cloudflare", "cf"]) {
      expect(await fs.pathExists(path.join(project, "node_modules", dependency))).toBe(false);
    }
    expect(await fs.pathExists(path.join(restored.output, "pages",
      `${restored.manifest.documents.find((document: any) => document.title === "Agent Proof").key}.md`))).toBe(true);
    // Without Cloudflare staging, llms files return to the ordinary flat static
    // layout (llms-txt/emit.ts); their public links still retain the site base.
    const restoredLlms = await fs.readFile(path.join(project, "dist/llms.txt"), "utf8");
    expect(restoredLlms).toBe(originalLlms);
    const restoredProof = restored.manifest.documents.find((document: any) => document.title === "Agent Proof");
    // With agentExport enabled, llms.txt intentionally links to per-page
    // Markdown; human citation URLs were checked through the SDK above.
    expect(restoredLlms).toContain(new URL(restoredProof.markdownUrl, "https://docs.example.test").href);
  }, 20 * 60 * 1000);

});
