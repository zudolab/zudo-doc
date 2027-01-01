import type { ClientRouterProps } from "@takazudo/zfb-runtime";
import { describe, expect, expectTypeOf, it } from "vitest";
import { DEFAULT_SETTINGS, zudoDoc, type ZudoDocConfig } from "../config.js";
import { createRouteContextPayload } from "../route-context-payload/index.js";
import type { Settings } from "../settings.js";

function routeSettings(input: ZudoDocConfig) {
  const routes = zudoDoc(input).plugins?.find(
    (plugin) => plugin.name === "@takazudo/zudo-doc/plugins/routes",
  );
  return (routes?.options as { settings: Settings }).settings;
}

describe("clientRouterFallback settings", () => {
  it("uses the public runtime type and rejects unsupported strings", () => {
    type Fallback = ClientRouterProps["fallback"];
    expectTypeOf<Settings["clientRouterFallback"]>().toEqualTypeOf<Fallback>();
    expectTypeOf<ZudoDocConfig["clientRouterFallback"]>().toEqualTypeOf<Fallback>();
    // @ts-expect-error Arbitrary metadata is not a fallback mode.
    const invalid: ZudoDocConfig = { clientRouterFallback: "custom" };
    expect(() => zudoDoc(invalid)).toThrow(/clientRouterFallback/);
  });

  it("leaves the router off and the fallback absent by default", () => {
    for (const settings of [DEFAULT_SETTINGS, routeSettings({})]) {
      expect(settings.dynamicPageTransition).toBe(false);
      expect(settings).not.toHaveProperty("clientRouterFallback");
    }
  });

  it("does not materialize a fallback when enabling transitions", () => {
    const settings = routeSettings({ dynamicPageTransition: true });
    expect(settings.dynamicPageTransition).toBe(true);
    expect(settings).not.toHaveProperty("clientRouterFallback");
  });

  it.each(["animate", "swap", "none"] as const)("preserves %s without activating routing", (clientRouterFallback) => {
    const settings = { clientRouterFallback };
    const payload = createRouteContextPayload({ siteTitle: "Docs", settings });
    for (const source of [routeSettings(settings), payload.settings]) {
      expect(JSON.parse(JSON.stringify(source))).toMatchObject({
        clientRouterFallback,
        dynamicPageTransition: false,
      });
    }
  });

  it.each([
    ["null", null],
    ["boolean", false],
    ["number", 0],
    ["empty string", ""],
    ["uppercase", "SWAP"],
    ["extra whitespace", " swap "],
    ["array", ["swap"]],
    ["object with toJSON", { toJSON: () => "swap" }],
  ])("rejects %s before serialization", (_, clientRouterFallback) => {
    const input = { clientRouterFallback } as ZudoDocConfig;
    expect(() => zudoDoc(input)).toThrow(/clientRouterFallback/);
  });
});
