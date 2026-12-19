import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ALLOWED_WRANGLER_KEYS,
  DEMO_IDS,
  DEMOS,
  DemoSelectionError,
  HEADERS_FILE,
  PROJECT_NAME,
  REPO_ROOT,
  SECRETS,
  demoPaths,
  resolveOutRoot,
  selectDemos,
  wranglerConfigFor,
} from "../demos/config.mjs";
import { formatSummary, parseVersionId, stampProblem } from "../demos/deploy.mjs";
import { buildMatrix } from "../demos/select-targets.mjs";
import { readWranglerConfig, resolvesInDist } from "../demos/verify.mjs";

describe("demo targets", () => {
  it("lists the three starter templates with their Workers and hostnames", () => {
    expect(DEMOS.map(({ id, workerName, url }) => ({ id, workerName, url }))).toEqual([
      {
        id: "minimal",
        workerName: "zudo-doc-demo-minimal",
        url: "https://zudo-doc-demo-minimal.zudolab.dev/",
      },
      {
        id: "standard",
        workerName: "zudo-doc-demo-standard",
        url: "https://zudo-doc-demo-standard.zudolab.dev/",
      },
      {
        id: "icon-navs",
        workerName: "zudo-doc-demo-icon-navs",
        url: "https://zudo-doc-demo-icon-navs.zudolab.dev/",
      },
    ]);
    expect(PROJECT_NAME).toBe("my-docs");
    expect(SECRETS).toEqual({ apiToken: "CF_ZUDO_DOC_DEMOS_TOKEN", accountId: "CLOUDFLARE_ACCOUNT_ID" });
  });

  it("matches the create-zudo-doc template registry", async () => {
    const { TEMPLATE_IDS } = await import("../../packages/create-zudo-doc/src/templates.ts");
    expect(DEMO_IDS).toEqual([...TEMPLATE_IDS]);
  });

  it("expects one doc page for minimal and the same ten for standard and icon-navs", () => {
    const [minimal, standard, iconNavs] = DEMOS;
    expect(minimal.docSlugs).toEqual(["getting-started"]);
    expect(standard.docSlugs).toHaveLength(10);
    expect(iconNavs.docSlugs).toEqual(standard.docSlugs);
    expect(DEMOS.filter((entry) => entry.categoryIconSlugs.length).map((entry) => entry.id)).toEqual([
      "icon-navs",
    ]);    expect(DEMOS.filter((entry) => entry.headerNavIconSlugs.length).map((entry) => entry.id)).toEqual([
      "icon-navs",
    ]);
    expect([...iconNavs.headerNavIconSlugs].sort()).toEqual([...iconNavs.categoryIconSlugs].sort());
  });

  it.each([
    [undefined, DEMO_IDS],
    ["", DEMO_IDS],
    ["all", DEMO_IDS],
    [" standard ", ["standard"]],
    ["icon-navs", ["icon-navs"]],
  ])("selects %j", (target, expected) => {
    expect(selectDemos(target).map((entry) => entry.id)).toEqual(expected);
  });

  it.each(["Standard", "iconnavs", "all,minimal", "default"])("rejects unknown target %j", (target) => {
    expect(() => selectDemos(target)).toThrow(DemoSelectionError);
    expect(() => selectDemos(target)).toThrow(/minimal, standard, icon-navs/);
  });

  it("builds a workflow matrix with one leg per selected template", () => {
    expect(buildMatrix("all").include.map((leg) => leg.template)).toEqual(DEMO_IDS);
    expect(buildMatrix("minimal")).toEqual({
      include: [
        {
          template: "minimal",
          worker: "zudo-doc-demo-minimal",
          url: "https://zudo-doc-demo-minimal.zudolab.dev/",
        },
      ],
    });
    expect(() => buildMatrix("nope")).toThrow(DemoSelectionError);
  });
});

describe("output root", () => {
  it("defaults under RUNNER_TEMP and honours ZUDO_DOC_DEMOS_DIR", () => {
    expect(resolveOutRoot({ RUNNER_TEMP: "/runner/tmp" })).toBe("/runner/tmp/zudo-doc-demos");
    expect(resolveOutRoot({ ZUDO_DOC_DEMOS_DIR: "/elsewhere/demos" })).toBe("/elsewhere/demos");
  });

  it("refuses an output root inside the repository", () => {
    expect(() => resolveOutRoot({ ZUDO_DOC_DEMOS_DIR: join(REPO_ROOT, "tmp-demos") })).toThrow(
      DemoSelectionError,
    );
    expect(() => resolveOutRoot({ ZUDO_DOC_DEMOS_DIR: REPO_ROOT })).toThrow(DemoSelectionError);
  });

  it("lays out each demo under <root>/<template>/my-docs", () => {
    const paths = demoPaths("/out", "standard");
    expect(paths.projectDir).toBe("/out/standard/my-docs");
    expect(paths.distDir).toBe("/out/standard/my-docs/dist");
    expect(paths.wranglerConfig).toBe("/out/standard/wrangler.jsonc");
  });
});

describe("hosting config", () => {
  it("is static assets only with no public preview surfaces", () => {
    for (const entry of DEMOS) {
      const config = wranglerConfigFor(entry, "./my-docs/dist");
      expect(Object.keys(config).sort()).toEqual([...ALLOWED_WRANGLER_KEYS].sort());
      expect(config).toMatchObject({
        name: entry.workerName,
        workers_dev: false,
        preview_urls: false,
        assets: { directory: "./my-docs/dist", not_found_handling: "404-page" },
      });
      expect(config).not.toHaveProperty("main");
      expect(config).not.toHaveProperty("routes");
      expect(config).not.toHaveProperty("route");
    }
  });

  it("marks every path noindex", () => {
    expect(HEADERS_FILE).toMatch(/^\/\*\n {2}X-Robots-Tag: noindex$/m);
  });
});

describe("verify helpers", () => {
  let dist;
  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), "demos-verify-"));
    mkdirSync(join(dist, "docs/guide"), { recursive: true });
    mkdirSync(join(dist, "assets"));
    writeFileSync(join(dist, "index.html"), "");
    writeFileSync(join(dist, "docs/guide/index.html"), "");
    writeFileSync(join(dist, "assets/app.css"), "");
  });
  afterEach(() => rmSync(dist, { recursive: true, force: true }));

  it.each([
    ["/", true],
    ["/assets/app.css", true],
    ["/assets/app.css?v=1#x", true],
    ["/docs/guide", true],
    ["/docs/guide/", true],
    ["/docs/guide/#intro", true],
    ["/docs/missing/", false],
    ["/assets/missing.css", false],
    ["/docs/../assets/app.css", true],
  ])("resolves %s → %s with auto-trailing-slash semantics", (path, expected) => {
    expect(resolvesInDist(dist, path)).toBe(expected);
  });

  it("reads the generated wrangler.jsonc with its header comment", () => {
    const path = join(dist, "wrangler.jsonc");
    writeFileSync(path, `// generated\n${JSON.stringify({ name: "x" })}\n`);
    expect(readWranglerConfig(path)).toEqual({ name: "x" });
  });
});

describe("deploy helpers", () => {
  it("parses the Worker version id from wrangler output", () => {
    expect(
      parseVersionId("Deployed zudo-doc-demo-minimal triggers\n  Current Version ID: 0f1e2d3c-1111-2222-3333-444455556666\n"),
    ).toBe("0f1e2d3c-1111-2222-3333-444455556666");
    expect(parseVersionId("no id here")).toBeNull();
  });

  it("refuses unverified or changed output", () => {
    const current = { distSha256: "a", wranglerConfigSha256: "b" };
    expect(stampProblem(null, current)).toMatch(/verify/);
    expect(stampProblem({ distSha256: "x", wranglerConfigSha256: "b" }, current)).toMatch(/dist/);
    expect(stampProblem({ distSha256: "a", wranglerConfigSha256: "x" }, current)).toMatch(/wrangler/);
    expect(stampProblem({ distSha256: "a", wranglerConfigSha256: "b" }, current)).toBeNull();
  });

  it("summarises target, versions and URL", () => {
    const summary = formatSummary({
      entry: DEMOS[1],
      manifest: {
        source: { commit: "abc123" },
        initializer: { version: "17.1.0" },
        resolved: { "@takazudo/zudo-doc": "17.1.0", "@takazudo/zfb": "9.2.0" },
      },
      result: "success",
      versionId: "v-1",
      reachability: "HTTP 200",
    });
    expect(summary).toContain("`zudo-doc-demo-standard`");
    expect(summary).toContain("https://zudo-doc-demo-standard.zudolab.dev/");
    expect(summary).toContain("`v-1`");
    expect(summary).toContain("`abc123`");
    expect(summary).toContain("| @takazudo/zfb (resolved) | 9.2.0 |");
  });
});

describe("repository location", () => {
  it("resolves REPO_ROOT to this checkout", () => {
    expect(REPO_ROOT).toBe(resolve(import.meta.dirname, "../.."));
  });
});
