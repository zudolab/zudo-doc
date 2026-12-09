import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { ZfbSetupContext } from "@takazudo/zfb/plugins";

import plugin, { DIFF_LOADER_GATE_SPECIFIER } from "../plugins/diff-loader.js";

const gateSource = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../diff-loader-gate.ts"),
  "utf8",
);

describe("plugins/diff-loader enabled source", () => {
  function captureSource(): string {
    let captured: string | undefined;
    const ctx = {
      addVirtualModule(specifier: string, load: () => string) {
        if (specifier === DIFF_LOADER_GATE_SPECIFIER) captured = load();
      },
    } as unknown as ZfbSetupContext;
    plugin.setup?.(ctx);
    expect(captured).toBeDefined();
    return captured as string;
  }

  it("replaces the gate with the real loader and never aliases bare diff", () => {
    expect(DIFF_LOADER_GATE_SPECIFIER).toBe("@takazudo/zudo-doc/diff-loader-gate");
    const source = captureSource();
    expect(source).toBe(
      'export { diffLines, diffLoaderGate } from "@takazudo/zudo-doc/diff-loader";\n',
    );
    expect(source).not.toMatch(/from\s*["']diff["']/);
    expect(source).not.toMatch(/import\s*\(\s*["']diff["']/);
  });
});

describe("diff-loader-gate default module", () => {
  it("exports null and does not mention the diff package", async () => {
    expect(gateSource).not.toMatch(/["']diff["']/);
    const gate = await import("../diff-loader-gate.js");
    expect(gate.diffLines).toBeNull();
    expect(gate.diffLoaderGate).toBe("disabled");
  });
});
