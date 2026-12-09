/** @jsxRuntime automatic */
// katex is an optional peer (#4209): math-block must evaluate without it and
// only fail — clearly — when a <MathBlock> is actually rendered.
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderSsr as renderToString } from "../../__tests__/helpers/zudo-react.js";

afterEach(() => {
  vi.doUnmock("katex");
  vi.resetModules();
});

describe("math-block with katex unavailable", () => {
  it("module evaluation succeeds when the disabled gate is in place", async () => {
    vi.resetModules();
    const mod = await import("../index.js");
    expect(typeof mod.MathBlock).toBe("function");
  });

  it("rendering throws a clear error naming the optional peer", async () => {
    vi.resetModules();
    const { MathBlock } = await import("../index.js");
    expect(() => renderToString(<MathBlock latex="x^2" />)).toThrow(
      'MathBlock requires the optional peer "katex": install it and set math: true',
    );
  });

  it("real loader resolves to null when katex cannot be resolved", async () => {
    vi.resetModules();
    vi.doMock("katex", () => {
      throw new Error('Cannot find package "katex"');
    });
    const loader = await import("../../katex-loader.js");
    expect(loader.katex).toBeNull();
  });
});
