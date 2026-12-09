import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const gatePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../zdtp-loader-gate.ts",
);

describe("zdtp-loader-gate default module", () => {
  const source = readFileSync(gatePath, "utf8");

  it("does not mention @takazudo/zdtp or the real loader", () => {
    expect(source).not.toContain("@takazudo/zdtp");
    expect(source).not.toContain("zdtp-loader.js");
    expect(source).not.toMatch(/from\s+["']\.\/zdtp-loader(?:\.js)?["']/);
  });

  it("throws the bundleZdtp diagnostic when evaluated", async () => {
    await expect(import("../zdtp-loader-gate.js")).rejects.toThrow(/bundleZdtp/);
    await expect(import("../zdtp-loader-gate.js")).rejects.toThrow(/plugins: \[\]/);
  });
});
