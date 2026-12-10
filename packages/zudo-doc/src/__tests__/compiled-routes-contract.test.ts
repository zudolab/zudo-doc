import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve, join } from "node:path";

const pkgRoot = resolve(__dirname, "../..");

describe("compiled routes preserve the canonical boundary after source retirement (#4837)", () => {
  it("keeps the public bootstrap and its sole source definition", () => {
    const manifest = JSON.parse(readFileSync(join(pkgRoot, "package.json"), "utf8"));
    expect(manifest.exports["./routes/design-token-panel-bootstrap"]).toEqual({
      types: "./dist/routes/_design-token-panel-bootstrap.d.ts",
      default: "./dist/routes/_design-token-panel-bootstrap.js",
    });
    expect(manifest.exports).not.toHaveProperty("./routes-src/*");
    expect(manifest.files).not.toContain("routes-src");
    const canonical = readFileSync(join(pkgRoot, "src/routes/_design-token-panel-bootstrap.tsx"), "utf8");
    expect(canonical).toContain('from "virtual:zudo-doc-design-token-panel-config"');
    expect(canonical).toContain("export function ConfiguredDesignTokenPanelBootstrap()");
    expect(canonical).toContain("scope.abortSignal");
    expect(readFileSync(join(pkgRoot, "src/routes/docs-slug.tsx"), "utf8")).toContain("export async function paths");
    expect(readFileSync(join(pkgRoot, "src/routes/_chrome.tsx"), "utf8")).toContain('from "./_design-token-panel-bootstrap.js"');
  });
});
