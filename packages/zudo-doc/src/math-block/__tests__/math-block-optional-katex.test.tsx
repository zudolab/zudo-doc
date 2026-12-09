/** @jsxRuntime automatic */
// katex is an optional peer (#4209): the public entry fails clearly when the
// peer cannot be loaded, and the MDX binding fails clearly when the loader
// plugin never replaced the disabled gate (#4877).
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderSsr as renderToString } from "../../__tests__/helpers/zudo-react.js";
import {
  KATEX_GATE_DISABLED_MESSAGE,
  KATEX_MISSING_PEER_MESSAGE,
} from "../render.js";

afterEach(() => {
  vi.doUnmock("katex");
  vi.resetModules();
});

describe("math-block with katex unavailable", () => {
  it("public entry evaluates and names the missing peer when katex cannot be loaded", async () => {
    vi.resetModules();
    vi.doMock("katex", () => {
      throw new Error('Cannot find package "katex"');
    });
    const { MathBlock } = await import("../index.js");
    expect(typeof MathBlock).toBe("function");
    expect(() => renderToString(<MathBlock latex="x^2" />)).toThrow(KATEX_MISSING_PEER_MESSAGE);
  });

  it("MDX binding names the dropped loader plugin while the gate stays disabled", async () => {
    vi.resetModules();
    const { MathBlock } = await import("../bundled.js");
    expect(typeof MathBlock).toBe("function");
    expect(() => renderToString(<MathBlock latex="x^2" />)).toThrow(KATEX_GATE_DISABLED_MESSAGE);
  });

  it("real loader resolves to null when katex cannot be resolved", async () => {
    vi.resetModules();
    vi.doMock("katex", () => {
      throw new Error('Cannot find package "katex"');
    });
    const loader = await import("../../katex-loader.js");
    expect(loader.katex).toBeNull();
    expect(loader.katexLoaderGate).toBe("active");
  });
});
