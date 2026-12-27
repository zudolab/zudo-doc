import { describe, expect, it, vi } from "vitest";
import type { ZfbRouteEntry } from "@takazudo/zfb/plugins";
import { warnIfNoHostPages } from "../internal/host-routes.js";

const page = {
  url: "/guide/start/",
  output: "guide/start/index.html",
  source: "pages/[...path].tsx",
  extension: "html",
  prerender: true,
  params: { path: ["guide", "start"] },
};

function check(routes?: ZfbRouteEntry[], documentCount = 1, packageOwnedRoutes = false, adapter?: string) {
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  warnIfNoHostPages(
    { config: { adapter }, options: { packageOwnedRoutes }, routes: routes && { routes }, logger },
    { documentCount },
  );
  return logger.warn;
}

describe("host-owned document routes (#4998)", () => {
  it("warns once for indexed documents and no pages", () => {
    const warn = check([], 2);
    expect(check([], 1, false, "none")).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Add host pages"));
    expect(check([{ ...page, extension: "xml", url: "/feed.xml" }])).toHaveBeenCalledOnce();
  });

  it("does not guess what a custom, dynamic or server-rendered page serves", () => {
    expect(check([{ ...page, url: "/", source: "pages/index.tsx" }])).not.toHaveBeenCalled();
    expect(check([page])).not.toHaveBeenCalled();
    expect(check([{ ...page, prerender: false, extension: "" }])).not.toHaveBeenCalled();
    expect(check([], 1, false, "@takazudo/zfb-adapter-cloudflare")).not.toHaveBeenCalled();
    expect(check()).not.toHaveBeenCalled();
  });

  it("ignores empty content and package-owned routing", () => {
    expect(check([], 0)).not.toHaveBeenCalled();
    expect(check([], 1, true)).not.toHaveBeenCalled();
  });
});
