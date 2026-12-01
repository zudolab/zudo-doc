import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { test, expect } from "@playwright/test";

const root = resolve(import.meta.dirname, "..");

async function freePort(): Promise<number> {
  const server = createServer();
  return new Promise((resolvePort, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close((error) => {
        if (error) reject(error);
        else if (!address || typeof address === "string") reject(new Error("Missing local port"));
        else resolvePort(address.port);
      });
    });
  });
}

test("zfb dev serves project middleware under the site base exactly once", async ({ request }) => {
  test.setTimeout(60_000);
  const project = mkdtempSync(join(tmpdir(), "zudo-dev-middleware-"));
  const processes: ChildProcess[] = [];
  const start = (entry: string, args: string[]) => {
    const child = spawn(process.execPath, [join(root, entry), ...args], { cwd: project });
    processes.push(child);
    let output = "";
    child.stdout.on("data", (chunk: Buffer) => { output += chunk.toString(); });
    child.stderr.on("data", (chunk: Buffer) => { output += chunk.toString(); });
    return () => stripVTControlCharacters(output);
  };

  try {
    const port = await freePort();
    const historyPort = await freePort();
    const docs = join(project, "src/content/docs");
    const ja = join(project, "src/content/docs-ja");
    mkdirSync(docs, { recursive: true });
    mkdirSync(ja, { recursive: true });
    mkdirSync(join(project, "pages"));
    symlinkSync(join(root, "node_modules"), join(project, "node_modules"), "junction");
    writeFileSync(join(project, "package.json"), '{"type":"module"}\n');
    writeFileSync(join(docs, "example.md"), "---\ntitle: Example\n---\n\nExample content.\n");
    writeFileSync(join(ja, "example.md"), "---\ntitle: Localized\n---\n\nLocalized content.\n");
    writeFileSync(join(project, "zfb.config.ts"), `import { zudoDoc } from "@takazudo/zudo-doc/config";
const config = zudoDoc({
  siteName: "Mounted test",
  base: "/ja",
  port: ${port},
  llmsTxt: true,
  docHistory: true,
  locales: { ja: { label: "Japanese", dir: "src/content/docs-ja" } },
});
const history = config.plugins.find((plugin) => plugin.name === "@takazudo/zudo-doc/plugins/doc-history");
history.options.serverPort = ${historyPort};
export default config;
`);
    const git = (...args: string[]) => execFileSync("git", args, { cwd: project, stdio: "pipe" });
    git("init", "-q");
    git("add", "src");
    git("-c", "user.name=Middleware Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "Add test documents");

    const historyOutput = start("packages/doc-history-server/dist/index.js", ["--port", String(historyPort), "--content-dir", docs]);
    const devOutput = start("node_modules/@takazudo/zfb/bin/zfb.mjs", ["dev"]);
    await expect.poll(historyOutput, { timeout: 20_000 }).toContain(`:${historyPort}`);
    await expect.poll(devOutput, { timeout: 30_000 }).toContain("ready on http://");

    const origin = `http://127.0.0.1:${port}`;
    const get = (path: string) => request.get(origin + path, { maxRedirects: 0 });
    const index = await get("/ja/search-index.json");
    expect(index.status()).toBe(200);
    expect(await index.json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ title: "Example", url: "/ja/docs/example" }),
      expect.objectContaining({ title: "Localized", url: "/ja/ja/docs/example" }),
    ]));

    for (const [locale, docPath] of [["", "/ja/docs/example"], ["/ja", "/ja/ja/docs/example"]]) {
      for (const file of ["llms.txt", "llms-full.txt"]) {
        const response = await get(`/ja${locale}/${file}`);
        expect(response.status()).toBe(200);
        expect(response.headers()["content-type"]).toContain("text/plain");
        expect(await response.text()).toContain(docPath);
      }
    }

    const history = await get("/ja/doc-history/example.json");
    expect(history.status()).toBe(200);
    expect(await history.json()).toMatchObject({
      slug: "example",
      entries: [expect.objectContaining({ message: "Add test documents" })],
    });
    for (const path of ["/search-index.json", "/llms.txt", "/doc-history/example.json",
      "/ja/ja/search-index.json", "/ja/ja/ja/llms.txt", "/ja/ja/doc-history/example.json"]) {
      expect((await get(path)).status(), path).toBe(404);
    }
  } finally {
    await Promise.all(processes.map(async (child) => {
      if (child.exitCode === null && child.signalCode === null) {
        await new Promise<void>((resolveExit) => {
          child.once("exit", () => resolveExit());
          child.kill();
        });
      }
    }));
    rmSync(project, { recursive: true, force: true });
  }
});
