import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { createPreviewWorkerConfig } from "../write-worker-preview-config.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const read = (path: string) => readFileSync(resolve(ROOT, path), "utf8");

describe("custom Worker deployment contract", () => {
  it("points Wrangler at the source entry and configures one SQLite migration", () => {
    const config = read("wrangler.toml");

    expect(config).toMatch(/^main = "\.\/worker-entry\.ts"$/m);
    expect(config).toContain('name = "AI_CHAT_DAILY_SPEND_CAP"');
    expect(config).toContain('class_name = "AiChatDailySpendCap"');
    expect(config.match(/new_sqlite_classes = \["AiChatDailySpendCap"\]/g)).toHaveLength(1);
    expect(config.match(/tag = "v1-ai-chat-daily-spend-cap"/g)).toHaveLength(1);
    expect(config).toContain("[observability]");
    expect(config).toContain("enabled = true");
  });

  it("preserves the static assets, route, flags, KV, and workflow ignore graph", () => {
    const config = read("wrangler.toml");

    expect(config).toContain('compatibility_flags = ["nodejs_compat"]');
    expect(config).toContain('[assets]\ndirectory = "./dist"');
    expect(config).toContain('binding = "ASSETS"');
    expect(config).toContain("run_worker_first = false");
    expect(config).toContain('pattern = "zudo-doc.zudolab.dev"');
    expect(config).toContain('pattern = "zudo-doc.takazudomodular.com"');
    expect(config).toContain('binding = "RATE_LIMIT"');

    for (const workflow of [
      ".github/workflows/main-deploy.yml",
      ".github/workflows/preview-deploy.yml",
      ".github/workflows/pr-checks.yml",
    ]) {
      const source = read(workflow);
      expect(source).toContain("'_worker.js' '_zfb_inner.mjs'");
      expect(source).toContain("dist/.assetsignore");
    }
  });

  it("uses the new production origin for canonical output, Worker context, and smoke tests", () => {
    const origin = "https://zudo-doc.zudolab.dev";
    expect(read("src/config/settings.ts")).toContain(`siteUrl: "${origin}"`);
    expect(read("wrangler.toml")).toContain(`DOCS_SITE_URL = "${origin}"`);
    expect(read("worker-configuration.d.ts")).toContain(`DOCS_SITE_URL: "${origin}"`);
    expect(read("packages/search-worker/wrangler.toml")).toContain(`DOCS_SITE_URL = "${origin}"`);
    const workflow = read(".github/workflows/main-deploy.yml");
    expect(workflow).not.toContain("zudo-doc.takazudomodular.com");
    expect(workflow.split(origin)).toHaveLength(5);
  });

  it("delegates to the generated adapter without copying its handler", () => {
    const entry = read("worker-entry.ts");

    expect(entry).toContain('import adapterWorker from "./dist/_worker.js";');
    expect(entry).toContain("return adapterWorker.fetch(request, env, ctx);");
    expect(entry).toContain('const LEGACY_HOST = "zudo-doc.takazudomodular.com";');
    expect(entry).not.toContain("...adapterWorker");

    const previewEntry = read("worker-preview-entry.ts");
    expect(previewEntry).toContain('import adapterWorker from "./dist/_worker.js";');
    expect(previewEntry).toContain('assetUrl.host = "assets.local"');
    expect(previewEntry).toContain('request.method === "GET" || request.method === "HEAD"');
    expect(previewEntry).toContain("fetchPreviewAsset(request, env.ASSETS)");
    expect(previewEntry).toContain("adapterWorker.fetch(request, env, ctx)");
    expect(previewEntry).toContain("satisfies ExportedHandler<Cloudflare.Env>");
    expect(previewEntry).not.toContain("AiChatDailySpendCap");
  });

  it("uses an adapter-only service for preview URLs", () => {
    const config = read("wrangler.toml");
    const previewConfig = createPreviewWorkerConfig(config);

    expect(previewConfig).not.toContain('name = "AI_CHAT_DAILY_SPEND_CAP"');
    expect(previewConfig).not.toContain('new_sqlite_classes = ["AiChatDailySpendCap"]');
    expect(previewConfig).toContain('name = "zudo-doc-preview"');
    expect(previewConfig).toContain('main = "./worker-preview-entry.ts"');
    expect(previewConfig).toContain("preview_urls = true");
    expect(previewConfig).toContain("workers_dev = false");
    expect(previewConfig).not.toContain("workers_dev = true");
    expect(previewConfig).toContain('compatibility_flags = ["nodejs_compat"]');
    expect(previewConfig).not.toContain("global_fetch_strictly_public");
    expect(previewConfig).not.toContain('name = "zudo-doc"\n');
    expect(previewConfig).not.toContain('main = "./worker-entry.ts"');
    expect(previewConfig).toContain('[assets]\ndirectory = "./dist"');
    expect(previewConfig).not.toContain('binding = "RATE_LIMIT"');
    expect(previewConfig).not.toContain("PRODUCTION_RATE_LIMIT_KV");
    expect(previewConfig).not.toContain('pattern = "zudo-doc.zudolab.dev"');
    expect(previewConfig).not.toContain('pattern = "zudo-doc.takazudomodular.com"');
    expect(previewConfig).not.toContain("PRODUCTION_CUSTOM_DOMAIN");

    for (const workflow of [
      ".github/workflows/pr-checks.yml",
      ".github/workflows/preview-deploy.yml",
    ]) {
      const source = read(workflow);
      expect(source).toContain('mktemp "$PWD/.wrangler-preview.XXXXXX.toml"');
      expect(source).toContain('node scripts/write-worker-preview-config.mjs "$PREVIEW_CONFIG"');
      expect(source).toContain('Preview service bootstrap @ ${GITHUB_SHA:0:7}');
      expect(source).toContain('--config "$PREVIEW_CONFIG"');
      expect(source).toContain("/workers/scripts/zudo-doc-preview/subdomain");
      expect(source).toContain("previews_enabled");
      expect(source).toContain(`--data '{"enabled":false,"previews_enabled":true}'`);
      expect(source).toContain("upload_preview");
      expect(source).not.toContain('$RUNNER_TEMP/wrangler-preview-bootstrap.toml');
      expect(source).not.toContain("UPLOAD_STATUS");
    }
  });

  it("keeps the shared Wrangler pin for bootstrap, branch uploads and production", () => {
    // #4528: one manifest pin (devDependencies.wrangler) resolved by
    // scripts/wrangler-pinned.mjs — no per-workflow version literals.
    const count = (source: string, pattern: RegExp) => source.match(pattern)?.length ?? 0;
    let total = 0;

    for (const workflow of [
      ".github/workflows/main-deploy.yml",
      ".github/workflows/preview-deploy.yml",
      ".github/workflows/pr-checks.yml",
    ]) {
      const source = read(workflow);
      expect(source, workflow).not.toContain("npx wrangler@");
      expect(source, workflow).not.toMatch(/wrangler@\d/);
      total += count(source, /node scripts\/wrangler-pinned\.mjs /g);
    }

    const main = read(".github/workflows/main-deploy.yml");
    expect(count(main, /node scripts\/wrangler-pinned\.mjs /g)).toBe(1);
    expect(main).toMatch(/^\s*run: node scripts\/wrangler-pinned\.mjs deploy\s*$/m);

    for (const workflow of [
      ".github/workflows/preview-deploy.yml",
      ".github/workflows/pr-checks.yml",
    ]) {
      const source = read(workflow);
      expect(count(source, /node scripts\/wrangler-pinned\.mjs deploy\b/g), workflow).toBe(1);
      expect(source, workflow).toMatch(
        /node scripts\/wrangler-pinned\.mjs deploy \\\n\s*--config "\$PREVIEW_CONFIG" \\\n\s*--message="Preview service bootstrap @/,
      );
      const prOnly = workflow.endsWith("/pr-checks.yml");
      expect(count(source, /node scripts\/wrangler-pinned\.mjs versions upload\b/g), workflow).toBe(
        prOnly ? 0 : 1,
      );
      const fn = source.match(/upload_preview\(\) \{\n([\s\S]*?)\n\s*\}\n/);
      expect(fn, `${workflow} upload_preview()`).not.toBeNull();
      if (prOnly) {
        expect(fn![1]).toMatch(/cf" workers versions create \\\n\s*--prebuilt --preview-alias "\$ALIAS"/);
        expect(source).toContain("./node_modules/.bin/cf build");
        expect(source).toContain("--prebuilt --dry-run");
        expect(source).toContain("tools/pr-preview/check-artifact.mjs");
        expect(source).toContain("Version Preview Alias URL: ");
        const tools = JSON.parse(read("tools/pr-preview/package.json"));
        expect(tools.devDependencies.cf).toBe("1.0.0");
        expect(tools.devDependencies.wrangler).toBe(JSON.parse(read("package.json")).devDependencies.wrangler);
      } else {
        expect(fn![1]).toMatch(
          /node scripts\/wrangler-pinned\.mjs versions upload \\\n\s*--config "\$PREVIEW_CONFIG" \\\n\s*--preview-alias[= ]"\$SLUG"/,
        );
      }
      expect(fn![1]).toContain('2>&1 | tee "$DEPLOY_LOG"');
      // Initial upload plus the one alias-URL retry.
      expect(count(source, /^\s*upload_preview\s*$/gm), workflow).toBe(2);
    }

    expect(total).toBe(4);
  });

  it("reads only the stable PR alias from real cf-style output", () => {
    const workflow = read(".github/workflows/pr-checks.yml");
    const fn = workflow.match(/read_alias\(\) \{\n([\s\S]*?)\n\s*\}\n/);
    expect(fn).not.toBeNull();
    const shell = `set -eo pipefail
ALIAS=pr-4888
DEPLOY_LOG="$1"
read_alias() {
${fn![1]}
}
read_alias`;
    const readAlias = (input: string) => {
      // The deployment reads a regular log file, not a Node stdio socket.
      const dir = mkdtempSync(resolve(tmpdir(), "zdc-cf-alias-"));
      try {
        const log = resolve(dir, "deploy.log");
        writeFileSync(log, input);
        return execFileSync("bash", ["-c", shell, "read-cf-alias", log], { encoding: "utf8" }).trim();
      } finally {
        rmSync(dir, { recursive: true });
      }
    };
    const stable = "https://pr-4888-zudo-doc-preview.example.workers.dev";
    const misleading = [
      "│  Version Preview URL: https://abc01234-zudo-doc-preview.example.workers.dev",
      `│  Version Preview Alias URL: ${stable}.invalid`,
      "│  Version Preview Alias URL: https://pr-4889-zudo-doc-preview.example.workers.dev",
      "│  Version Preview Alias URL: https://pr-4888-zudo-doc.example.workers.dev",
    ].join("\n") + "\n";
    expect(readAlias(misleading)).toBe("");
    expect(readAlias(`${misleading}│  Version Preview Alias URL: ${stable}\n`)).toBe(stable);
  });

  it("keeps every post-deploy gate on a bounded propagation retry policy", () => {
    // #3125: after a deploy the edge can 404 a just-published URL for tens of
    // seconds. Every gate that fetches the deployed site must carry the same
    // retry policy, or it goes red on propagation rather than on a real defect.
    for (const [path, expected] of [
      // Two per workflow: the root-asset-URL gate and the public-asset gate.
      // The third post-deploy curl (POST /api/ai-chat) deliberately omits both
      // -f and the retry flags — a JSON validation 4xx is a valid response.
      [".github/workflows/main-deploy.yml", 2],
      [".github/workflows/preview-deploy.yml", 2],
      [".github/workflows/pr-checks.yml", 2],
    ] as const) {
      const source = read(path);
      // Count by flag membership, not by one long literal: flag ORDER carries no
      // safety payoff (and already differs between main-deploy and the preview
      // workflows), so pinning it would fail on a harmless reordering while a
      // dropped flag is what actually breaks the gate.
      const armed = source
        .split("\n")
        .filter((line) =>
          ["--retry 10", "--retry-delay 6", "--retry-max-time 90", "--retry-all-errors"].every(
            (flag) => line.includes(flag),
          ),
        );
      expect(armed, `${path} retry-armed curls`).toHaveLength(expected);
      // The two retired policies this replaced (#2236 → #3125). --retry 5/6 was
      // too short for observed propagation windows.
      expect(source).not.toMatch(/--retry [56]\b/);
      expect(source).not.toContain("--retry-delay 3");
      expect(source).not.toContain("--retry-delay 2");
    }

    const cssAction = read(".github/actions/css-shape-smoke-gate/action.yml");
    const cssGate = read(".github/actions/css-shape-smoke-gate/run.sh");
    expect(cssAction).toContain('bash "${{ github.action_path }}/run.sh"');
    expect(cssGate).toContain('MAX_ATTEMPTS="${CSS_FETCH_ATTEMPTS:-11}"');
    expect(cssGate).toContain('RETRY_DELAY_SECONDS="${CSS_FETCH_RETRY_DELAY_SECONDS:-6}"');
    expect(cssGate).toContain('for ((ATTEMPT = 1; ATTEMPT <= MAX_ATTEMPTS; ATTEMPT += 1))');
    expect(cssGate).toContain('if [ "$ATTEMPT" -lt "$MAX_ATTEMPTS" ]');
    expect(cssGate).not.toContain("--retry");

    for (const workflow of [
      ".github/workflows/main-deploy.yml",
      ".github/workflows/preview-deploy.yml",
      ".github/workflows/pr-checks.yml",
    ]) {
      expect(read(workflow)).toContain("uses: ./.github/actions/css-shape-smoke-gate");
    }
  });

  it("gates the custom Worker against one exact built artifact in CI and b4push", () => {
    const ci = read(".github/workflows/pr-checks.yml");
    expect(ci).toContain("worker-contract:");
    expect(ci).toContain("needs: build-site");
    expect(ci).toContain("name: site-dist");
    expect(ci).toContain("run: pnpm test:worker:built");
    expect(ci).toContain("node scripts/verify-worker-dry-run.mjs --skip-build");

    const localGate = read("scripts/run-b4push.sh");
    expect(localGate).toContain("pnpm verify:worker-contract");

    const packageJson = JSON.parse(read("package.json")) as {
      scripts: Record<string, string>;
    };
    expect(packageJson.scripts["verify:worker-contract"]).toContain("pnpm build");
    expect(packageJson.scripts["verify:worker-contract"]).toContain("pnpm test:worker:built");
    expect(packageJson.scripts["verify:worker-contract"]).toContain("--skip-build");
  });
});
