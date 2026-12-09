import { describe, expect, it } from "vitest";

import type { ZfbSetupContext } from "@takazudo/zfb/plugins";

import plugin, {
  ZDTP_DISABLED_MESSAGE_PREFIX,
  ZDTP_LOADER_GATE_SPECIFIER,
} from "../plugins/zdtp-loader.js";

// #4877: the disabled module is the on-disk gate. This plugin runs only when
// zdtp is bundled and replaces the gate with the real loader. It must not
// alias bare `@takazudo/zdtp`.
describe("plugins/zdtp-loader enabled source", () => {
  function captureSource(): string {
    let captured: string | undefined;
    const ctx = {
      addVirtualModule(specifier: string, load: () => string) {
        if (specifier === ZDTP_LOADER_GATE_SPECIFIER) captured = load();
      },
    } as unknown as ZfbSetupContext;

    plugin.setup?.(ctx);

    expect(captured).toBeDefined();
    return captured as string;
  }

  it("replaces the gate specifier, never the real loader or bare @takazudo/zdtp", () => {
    expect(ZDTP_LOADER_GATE_SPECIFIER).toBe("@takazudo/zudo-doc/zdtp-loader-gate");
    const source = captureSource();
    expect(source).toContain('export * from "@takazudo/zudo-doc/zdtp-loader"');
    expect(source).not.toContain("@takazudo/zdtp");
    expect(source).not.toContain("zdtp-loader-gate");
  });

  it("keeps the disabled-message prefix for emitted-bundle searches", () => {
    expect(ZDTP_DISABLED_MESSAGE_PREFIX).toBe("@takazudo/zdtp is not bundled");
  });
});
