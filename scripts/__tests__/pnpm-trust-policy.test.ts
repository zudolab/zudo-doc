import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");

it("limits the workspace downgrade exemption to first-party packages", () => {
  const setting = (key: string) =>
    execFileSync("pnpm", ["config", "get", key, "--json"], { cwd: root, encoding: "utf8" }).trim();
  expect(JSON.parse(setting("trustPolicy"))).toBe("no-downgrade");
  expect(JSON.parse(setting("trustPolicyExclude"))).toEqual(["@takazudo/*"]);
});

it("keeps both Darwin carriers in the resolved ZFB family", () => {
  const { dependencies } = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  const version = dependencies["@takazudo/zfb"];
  const lock = readFileSync(resolve(root, "pnpm-lock.yaml"), "utf8");
  for (const arch of ["arm64", "x64"]) {
    const name = `@takazudo/zfb-darwin-${arch}`;
    expect(lock).toContain(`  '${name}@${version}':\n    resolution: {integrity: sha512-`);
    expect(lock).toContain(`      '${name}': ${version}\n`);
  }
});
