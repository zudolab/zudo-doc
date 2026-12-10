import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const [root, scratch] = process.argv.slice(2).map((arg) => resolve(arg));
const out = join(scratch, ".cloudflare/output/v1/workers/default");
const internal = new Set([".assetsignore", "_worker.js", "_zfb_inner.mjs"]);

function inventory(directory, relative = "", exclude = new Set()) {
  return Object.fromEntries(
    readdirSync(join(directory, relative), { withFileTypes: true }).flatMap((entry) => {
      const path = join(relative, entry.name);
      if (exclude.has(path)) return [];
      if (entry.isDirectory()) return Object.entries(inventory(directory, path, exclude));
      assert(entry.isFile(), `Unexpected asset entry: ${path}`);
      return [[path, createHash("sha256").update(readFileSync(join(directory, path))).digest("hex")]];
    }),
  );
}

const original = inventory(join(root, "dist"), "", internal);
for (const required of ["index.html", "404.html", "_headers", "_redirects"]) {
  assert(Object.hasOwn(original, required), `Missing required asset: ${required}`);
}
const assets = inventory(join(out, "assets"));
const mismatches = [...new Set([...Object.keys(original), ...Object.keys(assets)])].filter(
  (path) => original[path] !== assets[path],
);
assert.equal(mismatches.length, 0, `Preview asset mismatches: ${mismatches.slice(0, 10).join(", ")}`);
const worker = JSON.parse(readFileSync(join(out, "worker.config.json"), "utf8"));
const { manifest, ...settings } = worker;
assert.deepEqual(settings, {
  name: "zudo-doc-preview",
  compatibilityDate: "2024-12-01",
  compatibilityFlags: ["nodejs_compat"],
  assets: { htmlHandling: "auto-trailing-slash", notFoundHandling: "404-page", runWorkerFirst: false },
  observability: { enabled: true },
  workersDev: false,
  previewUrls: true,
  env: {
    ASSETS: { type: "assets" },
    DOCS_SITE_URL: { type: "text", value: "https://zudo-doc.zudolab.dev" },
    RATE_LIMIT_PER_DAY: { type: "text", value: "100" },
    RATE_LIMIT_PER_MINUTE: { type: "text", value: "10" },
  },
});
assert.deepEqual(manifest, {
  type: "complete",
  mainModule: "worker-preview-entry.js",
  modules: {
    "worker-preview-entry.js": { type: "esm" },
    "worker-preview-entry.js.map": { type: "sourcemap" },
  },
});
console.log(`Verified isolated Preview worker and ${Object.keys(original).length} identical assets`);
