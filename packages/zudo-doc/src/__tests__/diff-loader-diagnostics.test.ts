import { describe, expect, it } from "vitest";
import {
  DIFF_GATE_DISABLED_MESSAGE,
  DIFF_MISSING_PEER_MESSAGE,
  requireActiveDiffLines,
} from "../diff-loader-diagnostics.js";

describe("diff loader diagnostics", () => {
  it("names the dropped plugin when the disabled gate is still in place", async () => {
    const gate = await import("../diff-loader-gate.js");
    expect(gate.diffLoaderGate).toBe("disabled");
    expect(() => requireActiveDiffLines(gate)).toThrow(DIFF_GATE_DISABLED_MESSAGE);
    expect(DIFF_GATE_DISABLED_MESSAGE).toContain("plugins/diff-loader");
    expect(DIFF_GATE_DISABLED_MESSAGE).toContain("plugins: []");
  });

  it("names the missing peer when the real loader ran and returned null", () => {
    expect(() =>
      requireActiveDiffLines({ diffLines: null, diffLoaderGate: "active" as const }),
    ).toThrow(DIFF_MISSING_PEER_MESSAGE);
  });

  it("returns diffLines once the real loader is active", () => {
    const diffLines = () => [];
    expect(
      requireActiveDiffLines({ diffLines, diffLoaderGate: "active" as const }),
    ).toBe(diffLines);
  });
});