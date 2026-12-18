import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { DEMO_IDS, SECRETS } from "../demos/config.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const read = (name: string) => readFileSync(resolve(ROOT, ".github/workflows", name), "utf8");
const verify = read("demos-verify.yml");
const deploy = read("demos-deploy.yml");

/** The `- 'item'` list directly under the first `<key>:` line, by indentation. */
function listUnder(source: string, key: string): string[] {
  const lines = source.split("\n");
  const start = lines.findIndex((line) => line.trim() === `${key}:`);
  expect(start, `${key}: not found`).toBeGreaterThan(-1);
  const items: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("#")) continue;
    const match = trimmed.match(/^- '?([^']+)'?$/);
    if (!match) break;
    items.push(match[1]!);
  }
  return items;
}

describe("starter demo workflows", () => {
  it("trigger on the same paths", () => {
    const paths = listUnder(verify, "paths");
    expect(paths).toContain("packages/create-zudo-doc/**");
    expect(paths).toContain("scripts/demos/**");
    expect(listUnder(deploy, "paths")).toEqual(paths);
  });

  it("offer all plus every template from scripts/demos/config.mjs as dispatch input", () => {
    expect(listUnder(deploy, "options")).toEqual(["all", ...DEMO_IDS]);
  });

  it("keep PR verification credential-free", () => {
    expect(verify).not.toMatch(/secrets\./);
    expect(verify).toMatch(/permissions:\n {2}contents: read\n/);
  });

  it("reference the demo secrets once and never the production token", () => {
    expect(deploy).not.toContain("secrets.CLOUDFLARE_API_TOKEN");
    const refs = [...deploy.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((match) => match[1]);
    expect(refs.sort()).toEqual([SECRETS.accountId, SECRETS.apiToken].sort());
    expect(deploy).toMatch(/permissions:\n {2}contents: read\n/);
  });

  it("deploy per template independently, never cancelling a running deploy", () => {
    expect(deploy).toMatch(/fail-fast: false/);
    expect(deploy).toMatch(/group: starter-demo-deploy-\$\{\{ matrix\.template \}\}\n\s+cancel-in-progress: false/);
    expect(deploy).toMatch(/branches:\n\s+- main\n/);
    expect(deploy).not.toMatch(/group: production-deploy/);
  });

  it("deploy only after the same leg verified", () => {
    const order = ["demos:generate", "demos:build", "demos:verify", "demos:deploy"].map((step) =>
      deploy.indexOf(`pnpm ${step}`),
    );
    expect(order.every((index) => index > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});
