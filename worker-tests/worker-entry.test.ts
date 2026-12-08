import { env, exports } from "cloudflare:workers";
import { runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

import previewWorker from "../worker-preview-entry";
import worker, {
  AiChatDailySpendCap,
  aiChatDailySpendCapObjectName,
} from "../worker-entry";

function cap(name: string) {
  return env.AI_CHAT_DAILY_SPEND_CAP.getByName(name);
}

const mcpUrl = "https://example.com/mcp";
const serverCardUrl = `${mcpUrl}/server-card`;
const previewExecutionContext = {
  waitUntil: (_promise: Promise<unknown>) => undefined,
  passThroughOnException: () => undefined,
  props: {},
} as ExecutionContext;

async function fetchPreview(request: Request): Promise<Response> {
  if (!previewWorker.fetch) throw new TypeError("Preview Worker does not export a fetch handler");
  return previewWorker.fetch(
    request as Parameters<typeof previewWorker.fetch>[0],
    env,
    previewExecutionContext,
  );
}

describe("custom Worker entry", () => {
  it("exports the production fetch handler and admission object", () => {
    expect(worker.fetch).toBeTypeOf("function");
    expect(AiChatDailySpendCap).toBeTypeOf("function");
  });

  it("keeps generated static and dynamic route dispatch working", async () => {
    const staticResponse = await exports.default.fetch(
      new Request("https://example.com/robots.txt"),
    );
    expect(staticResponse.status).toBe(200);
    expect(await staticResponse.text()).toContain("User-agent:");

    const manifestResponse = await exports.default.fetch(
      new Request("https://example.com/agent/v1/manifest.json"),
    );
    expect(manifestResponse.status).toBe(200);
    const manifest = (await manifestResponse.json()) as {
      schemaVersion: number;
      site: { base: string };
      items: unknown[];
    };
    expect(manifest).toMatchObject({
      schemaVersion: 1,
      site: { base: "/" },
    });
    expect(manifest.items.length).toBeGreaterThan(0);

    const dynamicResponse = await exports.default.fetch(
      new Request("https://example.com/api/ai-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(dynamicResponse.status).toBe(200);
    expect(dynamicResponse.headers.get("content-type")).toContain("application/json");
    await expect(dynamicResponse.json()).resolves.toEqual({
      response:
        "This feature is disabled on this demo. Need per project setup to enable this.",
    });
  });

  it("returns 404 for the retired API paths on the old hostname only", async () => {
    const legacy = "https://zudo-doc.takazudomodular.com";
    const current = "https://zudo-doc.zudolab.dev";
    for (const path of ["/mcp", "/mcp/server-card", "/.well-known/ai-catalog.json", "/api", "/api/ai-chat"]) {
      for (const method of ["GET", "HEAD", "OPTIONS", "POST"]) {
        const response = await exports.default.fetch(
          new Request(`${legacy}${path}?retired=1`, { method }),
        );
        expect(response.status, `${method} ${path}`).toBe(404);
        await response.body?.cancel();
      }
    }

    for (const [path, method, expected] of [
      ["/", "GET", 200],
      ["/mcp", "OPTIONS", 204],
      ["/mcp/server-card", "GET", 200],
      ["/.well-known/ai-catalog.json", "GET", 200],
      ["/api/ai-chat", "POST", 200],
    ] as const) {
      const response = await exports.default.fetch(
        new Request(`${current}${path}`, {
          method,
          ...(method === "POST" && { headers: { "content-type": "application/json" }, body: "{}" }),
        }),
      );
      expect(response.status, `${method} ${path}`).toBe(expected);
      await response.body?.cancel();
    }

    const oldDocs = await exports.default.fetch(new Request(`${legacy}/docs/getting-started/`));
    expect(oldDocs.status).toBe(200);
    await oldDocs.body?.cancel();
  });

  it("serves the stateless MCP protocol through the generated Worker", async () => {
    const client = new Client({ name: "worker-contract", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
      fetch: (input, init) =>
        exports.default.fetch(
          new Request(input, init) as Parameters<typeof exports.default.fetch>[0],
        ),
    });

    try {
      await client.connect(transport);
      const listed = await client.listTools();
      expect(listed.tools.map(({ name }) => name)).toEqual(["search", "fetch"]);

      const search = await client.callTool({
        name: "search",
        arguments: { query: "configuration" },
      });
      expect(search.isError).not.toBe(true);
      const found = (search.structuredContent as {
        results: Array<{ id: string; title: string; url: string }>;
      }).results;
      expect(found.length).toBeGreaterThan(0);

      const fetched = await client.callTool({
        name: "fetch",
        arguments: { id: found[0]!.id },
      });
      expect(fetched.isError).not.toBe(true);
      expect(fetched.structuredContent).toMatchObject({
        id: found[0]!.id,
        url: expect.stringMatching(/^https:\/\/zudo-doc\.zudolab\.dev\//),
      });
      expect((fetched.structuredContent as { text: string }).text.length).toBeGreaterThan(0);

      // Checked after the round trips above: closing the client while its post-initialize
      // SSE GET is in flight leaves an unhandled AbortError in the Workers pool.
      const card = (await (await exports.default.fetch(new Request(serverCardUrl))).json()) as {
        version: string;
        remotes: Array<{ supportedProtocolVersions: string[] }>;
      };
      expect(client.getServerVersion()).toEqual({ name: "zudo-doc", version: card.version });
      expect(card.remotes[0]!.supportedProtocolVersions).toContain(transport.protocolVersion);
    } finally {
      await client.close();
    }
  });

  it("serves the MCP Server Card and AI Catalog for the live endpoint", async () => {
    const card = await exports.default.fetch(new Request(serverCardUrl));
    expect(card.status).toBe(200);
    expect(card.headers.get("content-type")).toBe("application/mcp-server-card+json");
    expect(card.headers.get("access-control-allow-origin")).toBe("*");
    expect(card.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(await card.json()).toMatchObject({
      $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
      name: "dev.zudolab.zudo-doc/docs",
      title: "zudo-doc",
      websiteUrl: "https://zudo-doc.zudolab.dev/",
      remotes: [{ type: "streamable-http", url: "https://zudo-doc.zudolab.dev/mcp" }],
    });

    const catalogUrl = "https://example.com/.well-known/ai-catalog.json";
    const catalog = await exports.default.fetch(new Request(catalogUrl));
    expect(catalog.status).toBe(200);
    expect(catalog.headers.get("content-type")).toBe("application/ai-catalog+json");
    await expect(catalog.json()).resolves.toEqual({
      specVersion: "1.0",
      host: {
        displayName: "zudo-doc",
        identifier: "zudo-doc.zudolab.dev",
        documentationUrl: "https://zudo-doc.zudolab.dev/",
      },
      entries: [{
        identifier: "urn:air:zudo-doc.zudolab.dev:mcp:docs",
        displayName: "zudo-doc",
        type: "application/mcp-server-card+json",
        url: "https://zudo-doc.zudolab.dev/mcp/server-card",
      }],
    });
    for (const segment of ["ja", "other", "plain"]) {
      const elsewhere = await exports.default.fetch(new Request(`https://example.com/${segment}/ai-catalog.json`));
      expect(elsewhere.status, segment).toBe(404);
      await elsewhere.body?.cancel();
    }

    expect(catalog.headers.get("cache-control")).toBe("public, max-age=3600");
    const catalogEtag = catalog.headers.get("etag");
    expect(catalogEtag).toMatch(/^"[0-9a-f]{32}"$/);
    const catalogHead = await exports.default.fetch(new Request(catalogUrl, { method: "HEAD" }));
    expect(catalogHead.status).toBe(200);
    expect(catalogHead.headers.get("etag")).toBe(catalogEtag);
    expect(await catalogHead.text()).toBe("");
    const catalogRevalidated = await exports.default.fetch(
      new Request(catalogUrl, { headers: { "if-none-match": catalogEtag! } }),
    );
    expect(catalogRevalidated.status).toBe(304);
    expect((await exports.default.fetch(new Request(catalogUrl, { method: "OPTIONS" }))).status).toBe(204);
    const catalogPost = await exports.default.fetch(new Request(catalogUrl, { method: "POST", body: "{}" }));
    expect(catalogPost.status).toBe(405);
    await catalogPost.body?.cancel();

    const etag = card.headers.get("etag");
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/);
    const revalidated = await exports.default.fetch(
      new Request(serverCardUrl, { headers: { "if-none-match": etag! } }),
    );
    expect(revalidated.status).toBe(304);
    const head = await exports.default.fetch(new Request(serverCardUrl, { method: "HEAD" }));
    expect(head.status).toBe(200);
    expect(head.headers.get("etag")).toBe(etag);
    expect((await exports.default.fetch(new Request(serverCardUrl, { method: "OPTIONS" }))).status).toBe(204);
    expect(
      (await exports.default.fetch(new Request(serverCardUrl, { method: "POST", body: "{}" }))).status,
    ).toBe(405);
  });

  it("applies the static asset discovery links and text charsets", async () => {
    for (const [path, llms] of [["/", "/llms.txt"], ["/ja/", "/ja/llms.txt"]] as const) {
      const page = await exports.default.fetch(new Request(`https://example.com${path}`));
      expect(page.status).toBe(200);
      expect(page.headers.get("link")).toBe(
        `</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/ai-catalog+json", <${llms}>; rel="describedby"; type="text/plain"`,
      );
      await page.body?.cancel();
    }
    for (const path of ["/llms.txt", "/ja/llms.txt", "/robots.txt"]) {
      const text = await exports.default.fetch(new Request(`https://example.com${path}`));
      expect(text.status).toBe(200);
      expect(text.headers.get("content-type"), path).toBe("text/plain; charset=utf-8");
      await text.body?.cancel();
    }
    const manifest = (await (
      await exports.default.fetch(new Request("https://example.com/agent/v1/manifest.json"))
    ).json()) as { documents: Array<{ locale: string; markdownUrl: string }> };
    const japanese = manifest.documents.find(({ locale }) => locale === "ja");
    expect(japanese?.markdownUrl).toMatch(/\/agent\/v1\/pages\/[^/]+\.md$/);
    const markdown = await exports.default.fetch(
      new Request(new URL(japanese!.markdownUrl, "https://example.com")),
    );
    expect(markdown.status).toBe(200);
    expect(markdown.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(await markdown.text()).toMatch(/[぀-ヿ一-鿿]/);
  });

  it("declares the same Content Signals in robots.txt and the page headers", async () => {
    const signal = "search=yes, ai-input=yes, ai-train=no";
    const robots = await exports.default.fetch(new Request("https://example.com/robots.txt"));
    expect(await robots.text()).toBe(
      `User-agent: *\nContent-Signal: ${signal}\nAllow: /\nSitemap: https://zudo-doc.zudolab.dev/sitemap.xml\n`,
    );
    for (const path of ["/", "/ja/", "/docs/getting-started/", "/llms.txt"]) {
      const response = await exports.default.fetch(new Request(`https://example.com${path}`));
      expect(response.status, path).toBe(200);
      expect(response.headers.get("content-signal"), path).toBe(signal);
      await response.body?.cancel();
    }
  });

  it("uses the locked MCP method contract", async () => {
    for (const method of ["GET", "HEAD", "DELETE"]) {
      const response = await exports.default.fetch(
        new Request(mcpUrl, { method }),
      );
      expect(response.status).toBe(405);
    }

    const options = await exports.default.fetch(
      new Request(mcpUrl, { method: "OPTIONS" }),
    );
    expect(options.status).toBe(204);
  });

  it("sends preview GET and HEAD to assets and preview POST to the MCP handler", async () => {
    for (const method of ["GET", "HEAD"]) {
      const assetResponse = await fetchPreview(new Request(mcpUrl, { method }));
      expect(assetResponse.status).toBe(404);
    }

    const post = await fetchPreview(
      new Request(mcpUrl, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-03-26",
            capabilities: {},
            clientInfo: { name: "preview-contract", version: "1.0.0" },
          },
        }),
      }),
    );
    expect(post.status).toBe(200);
    await expect(post.json()).resolves.toMatchObject({
      result: { serverInfo: { name: "zudo-doc" } },
    });
  });

  it("derives one stable object name per UTC date", () => {
    expect(aiChatDailySpendCapObjectName(new Date("2026-07-16T00:00:00.000Z"))).toBe(
      "ai-chat-daily-spend-cap:2026-07-16",
    );
    expect(aiChatDailySpendCapObjectName(new Date("2026-07-16T23:59:59.999Z"))).toBe(
      "ai-chat-daily-spend-cap:2026-07-16",
    );
    expect(aiChatDailySpendCapObjectName(new Date("2026-07-17T00:00:00.000Z"))).toBe(
      "ai-chat-daily-spend-cap:2026-07-17",
    );
  });
});

describe("AiChatDailySpendCap", () => {
  it("initializes a fresh SQLite object with one counter row", async () => {
    const stub = cap("fresh");

    await expect(stub.admit(3)).resolves.toEqual({ allowed: true, count: 1 });

    await runInDurableObject(stub, async (instance: AiChatDailySpendCap, state) => {
      expect(instance).toBeInstanceOf(AiChatDailySpendCap);
      const rows = state.storage.sql
        .exec<{ id: number; count: number }>(
          "SELECT id, count FROM daily_admission_counter",
        )
        .toArray();
      expect(rows).toEqual([{ id: 1, count: 1 }]);
      expect(state.storage.sql.databaseSize).toBeGreaterThan(0);
    });
  });

  it("admits repeatedly through the limit and then holds the resulting count", async () => {
    const stub = cap("repeated");

    await expect(stub.admit(2)).resolves.toEqual({ allowed: true, count: 1 });
    await expect(stub.admit(2)).resolves.toEqual({ allowed: true, count: 2 });
    await expect(stub.admit(2)).resolves.toEqual({ allowed: false, count: 2 });
    await expect(stub.admit(2)).resolves.toEqual({ allowed: false, count: 2 });
  });

  it("blocks after lowering a limit and resumes up to a raised limit", async () => {
    const stub = cap("limit-changes");

    await expect(stub.admit(4)).resolves.toEqual({ allowed: true, count: 1 });
    await expect(stub.admit(4)).resolves.toEqual({ allowed: true, count: 2 });
    await expect(stub.admit(1)).resolves.toEqual({ allowed: false, count: 2 });
    await expect(stub.admit(3)).resolves.toEqual({ allowed: true, count: 3 });
    await expect(stub.admit(3)).resolves.toEqual({ allowed: false, count: 3 });
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    "rejects invalid limit %s without creating a counter row",
    async (limit) => {
      const stub = cap(`invalid-${String(limit)}`);

      await runInDurableObject(stub, async (instance: AiChatDailySpendCap, state) => {
        let errorMessage: string | undefined;
        try {
          instance.admit(limit);
        } catch (error) {
          errorMessage = error instanceof Error ? error.message : String(error);
        }
        expect(errorMessage).toBe("limit must be a positive safe integer");

        const rowCount = state.storage.sql
          .exec<{ count: number }>("SELECT COUNT(*) AS count FROM daily_admission_counter")
          .one().count;
        expect(rowCount).toBe(0);
      });
    },
  );

  it("admits exactly N of more-than-N concurrent calls", async () => {
    const stub = cap("concurrent");
    const results = await Promise.all(Array.from({ length: 25 }, () => stub.admit(7)));

    expect(results.filter(({ allowed }) => allowed)).toHaveLength(7);
    expect(results.filter(({ allowed }) => !allowed)).toHaveLength(18);
    expect(results.every(({ count }) => count >= 1 && count <= 7)).toBe(true);
    expect(await stub.admit(7)).toEqual({ allowed: false, count: 7 });
  });

  it("propagates SQLite storage failures without returning an admission", async () => {
    const stub = cap("storage-error");
    await stub.admit(2);

    await runInDurableObject(stub, async (_instance, state) => {
      state.storage.sql.exec(`
        CREATE TRIGGER force_admission_storage_error
        BEFORE UPDATE ON daily_admission_counter
        BEGIN
          SELECT RAISE(ABORT, 'forced admission storage error');
        END
      `);
    });

    const errorMessage = await runInDurableObject(
      stub,
      async (instance: AiChatDailySpendCap) => {
        try {
          instance.admit(2);
          return undefined;
        } catch (error) {
          return error instanceof Error ? error.message : String(error);
        }
      },
    );
    expect(errorMessage).toContain("forced admission storage error");
  });
});
