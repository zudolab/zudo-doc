import assert from "node:assert/strict";
import { cpSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "smol-toml";

import { createPreviewWorkerConfig } from "../../scripts/write-worker-preview-config.mjs";
import { resolveWranglerVersion } from "../../scripts/wrangler-pinned.mjs";

const root = resolve(import.meta.dirname, "../..");
const scratch = realpathSync(process.argv[2]);
assert.notEqual(scratch, root);

const manifestPath = join(import.meta.dirname, "package.json");
const toolManifest = JSON.parse(readFileSync(manifestPath, "utf8"));
assert.equal(toolManifest.devDependencies.wrangler, resolveWranglerVersion());

// Derive and validate the same closed, adapter-only contract as the bootstrap.
// A new route, resource, or setting needs an explicit review before upload.
const source = readFileSync(join(root, "wrangler.toml"), "utf8");
const preview = parse(createPreviewWorkerConfig(source));
const vars = preview.vars;
assert.deepEqual(Object.keys(vars).sort(), [
  "DOCS_SITE_URL",
  "RATE_LIMIT_PER_DAY",
  "RATE_LIMIT_PER_MINUTE",
]);
assert.equal(vars.DOCS_SITE_URL, "https://zudo-doc.zudolab.dev");
for (const value of Object.values(vars)) assert.equal(typeof value, "string");
// TOML tables have no prototype; compare their values and complete key sets.
assert.deepEqual(
  { ...preview, assets: { ...preview.assets }, observability: { ...preview.observability } },
  {
    name: "zudo-doc-preview",
    main: "./worker-preview-entry.ts",
    compatibility_date: "2024-12-01",
    compatibility_flags: ["nodejs_compat"],
    preview_urls: true,
    workers_dev: false,
    observability: { enabled: true },
    assets: {
      directory: "./dist",
      binding: "ASSETS",
      not_found_handling: "404-page",
      run_worker_first: false,
    },
    vars,
  },
);

for (const file of ["worker-preview-entry.ts", "dist"]) {
  cpSync(join(root, file), join(scratch, file), { recursive: true, force: false, errorOnExist: true });
}

// cf discovers the pinned delegate from the scratch project's manifest.
cpSync(manifestPath, join(scratch, "package.json"), { force: false, errorOnExist: true });

const lines = Object.entries(vars).map(
  ([key, value]) => `      ${key}: bindings.text(${JSON.stringify(value)}),`,
);
const config = `import { bindings, defineConfig } from "cf/config";
export default defineConfig({
  worker: {
    name: ${JSON.stringify(preview.name)},
    entrypoint: ${JSON.stringify(preview.main)},
    compatibilityDate: ${JSON.stringify(preview.compatibility_date)},
    compatibilityFlags: ${JSON.stringify(preview.compatibility_flags)},
    workersDev: false,
    previewUrls: true,
    observability: { enabled: true },
    assets: { htmlHandling: "auto-trailing-slash", notFoundHandling: "404-page", runWorkerFirst: false },
    env: {
      ASSETS: bindings.assets(),
${lines.join("\n")}
    },
  },
});
`;
writeFileSync(join(scratch, "cloudflare.config.ts"), config, { flag: "wx" });
writeFileSync(
  join(scratch, "wrangler.config.ts"),
  'export default { assetsDirectory: "./dist", sendMetrics: false };\n',
  { flag: "wx" },
);
