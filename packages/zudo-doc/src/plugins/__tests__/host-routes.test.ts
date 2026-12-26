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

function check(routes?: ZfbRouteEntry[], ids = ["start"], packageOwnedRoutes = false, adapter?: string) {
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  warnIfNoHostPages(
    { config: { adapter }, options: { packageOwnedRoutes }, routes: routes && { routes }, logger },
    { entries: ids.map((id) => ({ id, title: id, body: "", description: "", url: "/" + id })) },
  );
  return logger.warn;
}

describe("host-owned document routes (#4998)", () => {
  it("warns once for indexed documents and no pages", () => {
    const warn = check([], ["one", "two"]);
    expect(check([], ["start"], false, "none")).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Add host pages"));
    expect(check([{ ...page, extension: "xml", url: "/feed.xml" }])).toHaveBeenCalledOnce();
  });

  it("does not guess what a custom, dynamic or server-rendered page serves", () => {
    expect(check([{ ...page, url: "/", source: "pages/index.tsx" }])).not.toHaveBeenCalled();
    expect(check([page])).not.toHaveBeenCalled();
    expect(check([{ ...page, prerender: false, extension: "" }])).not.toHaveBeenCalled();
    expect(check([], ["start"], false, "@takazudo/zfb-adapter-cloudflare")).not.toHaveBeenCalled();
    expect(check()).not.toHaveBeenCalled();
  });

  it("ignores empty content, asset-only indexes and package-owned routing", () => {
    expect(check([], [])).not.toHaveBeenCalled();
    expect(check([], ["asset:files/example.txt"])).not.toHaveBeenCalled();
    expect(check([], ["start"], true)).not.toHaveBeenCalled();
  });
});
