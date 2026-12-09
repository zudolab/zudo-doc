import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { ZfbSetupContext } from "@takazudo/zfb/plugins";

import plugin, { KATEX_LOADER_GATE_SPECIFIER } from "../plugins/katex-loader.js";

const gateSource = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../katex-loader-gate.ts"),
  "utf8",
);

describe("plugins/katex-loader enabled source", () => {
  function captureSource(): string {
    let captured: string | undefined;
    const ctx = {
      addVirtualModule(specifier: string, load: () => string) {
        if (specifier === KATEX_LOADER_GATE_SPECIFIER) captured = load();
      },
    } as unknown as ZfbSetupContext;
    plugin.setup?.(ctx);
    expect(captured).toBeDefined();
    return captured as string;
  }

  it("replaces the gate with the real loader and never aliases bare katex", () => {
    expect(KATEX_LOADER_GATE_SPECIFIER).toBe("@takazudo/zudo-doc/katex-loader-gate");
    const source = captureSource();
    expect(source).toBe(
      'export { katex, katexLoaderGate } from "@takazudo/zudo-doc/katex-loader";\n',
    );
    expect(source).not.toMatch(/from\s*["']katex["']/);
    expect(source).not.toMatch(/import\s*\(\s*["']katex["']/);
  });
});

describe("katex-loader-gate default module", () => {
  it("exports null and does not mention the katex package", async () => {
    expect(gateSource).not.toMatch(/["']katex["']/);
    const gate = await import("../katex-loader-gate.js");
    expect(gate.katex).toBeNull();
    expect(gate.katexLoaderGate).toBe("disabled");
  });
});
