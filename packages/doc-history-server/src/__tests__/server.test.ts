import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import http from "node:http";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Helper to fetch JSON and return typed data */
async function fetchJson(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const data = res.headers.get("content-type")?.includes("json")
    ? ((await res.json()) as Record<string, any>)
    : null;
  return { res, data };
}

// Mock git-history module before importing server
vi.mock("../git-history.js", () => ({
  collectContentFiles: vi.fn().mockReturnValue([
    { filePath: "/fake/docs/getting-started.mdx", slug: "getting-started" },
    { filePath: "/fake/docs/guides/page-1.mdx", slug: "guides/page-1" },
    { filePath: "/fake/docs/private/draft.mdx", slug: "private/draft" },
  ]),
  getDocHistoryAsync: vi.fn().mockImplementation((_filePath, slug) =>
    Promise.resolve({
      slug,
      filePath: "src/content/docs/" + slug + ".mdx",
      entries: [
        {
          hash: "abc1234567890",
          date: "2024-01-15T10:00:00Z",
          author: "Test User",
          message: "Initial commit",
          content: "# Test\n\nContent here",
        },
      ],
    }),
  ),
}));

// Import after mocks are set up
const { startServer } = await import("../server.js");
const { getDocHistoryAsync } = await import("../git-history.js");

let server: http.Server;
let baseUrl: string;
let refreshInterval: ReturnType<typeof setInterval>;

beforeAll(async () => {
  // Capture the setInterval created by startServer so we can clear it
  const originalSetInterval = globalThis.setInterval;
  vi.spyOn(globalThis, "setInterval").mockImplementation(
    (...args: Parameters<typeof setInterval>) => {
      refreshInterval = originalSetInterval(...args);
      return refreshInterval;
    },
  );

  // Intercept createServer to capture the server instance
  const originalCreateServer = http.createServer;
  vi.spyOn(http, "createServer").mockImplementation(
    (...args: Parameters<typeof http.createServer>) => {
      server = originalCreateServer.apply(http, args);
      return server;
    },
  );

  // Suppress console.log during server start
  vi.spyOn(console, "log").mockImplementation(() => {});

  const ready = new Promise<void>((resolve) => {
    // Intercept listen to use port 0 and capture assigned port
    const originalListen = http.Server.prototype.listen;
    vi.spyOn(http.Server.prototype, "listen").mockImplementation(function (
      this: http.Server,
      ...args: unknown[]
    ) {
      const cb =
        typeof args[args.length - 1] === "function" ? args.pop() : null;
      originalListen.call(this, 0, () => {
        const addr = this.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://localhost:${addr.port}`;
        }
        if (cb) (cb as () => void)();
        resolve();
      });
      return this;
    });
  });

  startServer({
    port: 0,
    host: "127.0.0.1",
    contentDir: "/fake/docs",
    locales: [],
    maxEntries: 50,
    exclude: ["private/**"],
  });

  await ready;

  // Verify server started successfully
  if (!baseUrl) {
    throw new Error("Server failed to bind — baseUrl was not assigned");
  }

  // Restore mocks used only for setup
  vi.mocked(http.createServer).mockRestore();
  vi.mocked(http.Server.prototype.listen).mockRestore();
  vi.mocked(globalThis.setInterval).mockRestore();
  vi.mocked(console.log).mockRestore();
});

afterAll(() => {
  // Clear the file-index refresh interval to prevent open handles
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
  if (server) {
    server.close();
  }
});

describe("Server routes", () => {
  it("GET /health returns 200 with status ok", async () => {
    const { res, data } = await fetchJson(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    expect(data).toEqual({ status: "ok" });
  });

  it("GET /health has CORS headers when request origin is localhost", async () => {
    const { res } = await fetchJson(`${baseUrl}/health`, {
      headers: { Origin: "http://localhost:4321" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:4321",
    );
    expect(res.headers.get("access-control-allow-methods")).toBe(
      "GET, OPTIONS",
    );
  });

  it("GET /health has no CORS headers when request has no origin", async () => {
    const { res } = await fetchJson(`${baseUrl}/health`);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("GET /health has no CORS headers for non-localhost origin", async () => {
    const { res } = await fetchJson(`${baseUrl}/health`, {
      headers: { Origin: "https://example.com" },
    });
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("GET /doc-history/getting-started.json returns 200 with history", async () => {
    const { res, data } = await fetchJson(
      `${baseUrl}/doc-history/getting-started.json`,
    );
    expect(res.status).toBe(200);
    expect(data!.slug).toBe("getting-started");
    expect(data!.filePath).toBe("src/content/docs/getting-started.mdx");
    expect(data!.entries).toHaveLength(1);
    expect(data!.entries[0].hash).toBe("abc1234567890");
    expect(data!.entries[0].author).toBe("Test User");
  });

  it("GET /doc-history/guides/page-1.json returns 200 for nested slug", async () => {
    const { res, data } = await fetchJson(
      `${baseUrl}/doc-history/guides/page-1.json`,
    );
    expect(res.status).toBe(200);
    expect(data!.slug).toBe("guides/page-1");
  });

  it("GET /doc-history/nonexistent.json returns 404", async () => {
    const { res, data } = await fetchJson(
      `${baseUrl}/doc-history/nonexistent.json`,
    );
    expect(res.status).toBe(404);
    expect(data!.error).toContain("No doc found");
  });

  it("GET /doc-history/<excluded-slug>.json returns 404", async () => {
    const callsBeforeRequest = vi.mocked(getDocHistoryAsync).mock.calls.length;
    const { res, data } = await fetchJson(
      `${baseUrl}/doc-history/private/draft.json`,
    );
    expect(res.status).toBe(404);
    expect(data!.error).toContain("No doc found");
    expect(getDocHistoryAsync).toHaveBeenCalledTimes(callsBeforeRequest);
  });

  it("GET /doc-history/getting-started.json?cachebust=1 ignores the query string", async () => {
    // Regression: the route used to match against raw req.url, so any query
    // string failed the $-anchored regex and fell through to 404.
    const { res, data } = await fetchJson(
      `${baseUrl}/doc-history/getting-started.json?cachebust=1`,
    );
    expect(res.status).toBe(200);
    expect(data!.slug).toBe("getting-started");
  });

  it("OPTIONS /anything returns 204 with CORS headers for localhost origin", async () => {
    const res = await fetch(`${baseUrl}/anything`, {
      method: "OPTIONS",
      headers: { Origin: "http://localhost:4321" },
    });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe(
      "http://localhost:4321",
    );
    expect(res.headers.get("access-control-allow-methods")).toBe(
      "GET, OPTIONS",
    );
    expect(res.headers.get("access-control-allow-headers")).toBe(
      "Content-Type",
    );
  });

  it("OPTIONS /anything returns 204 with no CORS headers when no origin", async () => {
    const res = await fetch(`${baseUrl}/anything`, { method: "OPTIONS" });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("GET /unknown-path returns 404", async () => {
    const { res, data } = await fetchJson(`${baseUrl}/unknown-path`);
    expect(res.status).toBe(404);
    expect(data!.error).toBe("Not found");
  });

  it("all responses have CORS headers when request origin is localhost", async () => {
    const paths = ["/health", "/doc-history/getting-started.json", "/unknown"];
    for (const path of paths) {
      const { res } = await fetchJson(`${baseUrl}${path}`, {
        headers: { Origin: "http://localhost:4321" },
      });
      expect(
        res.headers.get("access-control-allow-origin"),
        `CORS header missing for ${path}`,
      ).toBe("http://localhost:4321");
    }
  });
});

// #4988 — a second server on a busy port used to crash with an unhandled
// 'error' event stack. It now fails fast with one line (and never kills the
// process holding the port).
describe("busy port", () => {
  it("prints one line naming the port and exits 1", async () => {
    const { spawnSync } = await import("node:child_process");
    const { mkdtempSync, rmSync } = await vi.importActual<typeof import("node:fs")>("node:fs");
    const { tmpdir } = await import("node:os");
    const { dirname, join, resolve } = await import("node:path");
    const { fileURLToPath } = await import("node:url");
    const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    const contentDir = mkdtempSync(join(tmpdir(), "doc-history-busy-"));
    const blocker = http.createServer();
    await new Promise<void>((done) => blocker.listen(0, "127.0.0.1", done));
    const address = blocker.address();
    const port = typeof address === "object" && address ? address.port : 0;
    try {
      const result = spawnSync(
        process.execPath,
        ["--import", "tsx", join(pkgRoot, "src/index.ts"), "--content-dir", contentDir, "--port", String(port)],
        { cwd: pkgRoot, encoding: "utf-8", timeout: 20_000, env: { ...process.env, INIT_CWD: "" } },
      );
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(`doc-history-server: port ${port} is already in use on 127.0.0.1.`);
      expect(result.stderr).not.toMatch(/Unhandled 'error' event|\n\s+at /);
      expect(blocker.listening).toBe(true);
    } finally {
      blocker.close();
      rmSync(contentDir, { recursive: true, force: true });
    }
  });
});
