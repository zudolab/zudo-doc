import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS } from "../config.js";
import { createRouteContext } from "../route-context/index.js";

function makeContext(tagGovernance: "off" | "warn" | "strict" = "warn") {
  return createRouteContext(
    {
      settings: {
        ...DEFAULT_SETTINGS,
        tagVocabulary: true,
        tagGovernance,
      },
      translations: {},
      tagVocabulary: [
        { id: "type-tutorial", label: "Tutorial", group: "type" },
        { id: "ai", label: "AI", group: "topic" },
      ],
      colorSchemes: null,
      themePackRegistry: null,
    },
    { stableDocs: () => [] },
  );
}

describe("createRouteContext theme-pack registry normalization", () => {
  it("normalizes an OMITTED themePackRegistry to null (upgrade compat — must not stay undefined)", () => {
    // A `packageOwnedRoutes: false` host whose payload predates the field omits
    // it entirely. Leaving it `undefined` slips past head-with-defaults'
    // `!== null` inert-guard and throws at SSR; it must become `null` (inert).
    const ctx = createRouteContext(
      {
        settings: { ...DEFAULT_SETTINGS },
        translations: {},
        tagVocabulary: [],
        colorSchemes: null,
        // themePackRegistry intentionally omitted
      },
      { stableDocs: () => [] },
    );
    expect(ctx.themePackRegistry).toBeNull();
  });
});

describe("createRouteContext asset manifest normalization", () => {
  it("normalizes omission to null without mutating caller settings", () => {
    const settings = { ...DEFAULT_SETTINGS, defaultLocaleOnlyPrefixes: [] };
    const ctx = createRouteContext(
      { settings, translations: {}, tagVocabulary: [], colorSchemes: null },
      { stableDocs: () => [] },
    );
    expect(ctx.assetManifest).toBeNull();
    expect(ctx.settings).toBe(settings);
  });

  it("does not hard-inject the viewer prefix into default-locale-only settings", () => {
    const settings = { ...DEFAULT_SETTINGS, defaultLocaleOnlyPrefixes: ["/private/"] };
    const ctx = createRouteContext(
      {
        settings,
        translations: {},
        tagVocabulary: [],
        colorSchemes: null,
        assetManifest: { dir: "assets", routePrefix: "files", entries: [], excerpts: {} },
      },
      { stableDocs: () => [] },
    );
    expect(ctx.settings).toBe(settings);
    expect(ctx.settings.defaultLocaleOnlyPrefixes).toEqual(["/private/"]);
    expect(settings.defaultLocaleOnlyPrefixes).toEqual(["/private/"]);
  });

  it("localizes the configured viewer prefix unless the host explicitly opts out", () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      assetViewer: true,
      assetViewerRoutePrefix: "media/view",
      trailingSlash: true,
      defaultLocaleOnlyPrefixes: ["/private/"],
    };
    const ctx = createRouteContext(
      {
        settings,
        translations: {},
        tagVocabulary: [],
        colorSchemes: null,
        assetManifest: null,
      },
      { stableDocs: () => [] },
    );
    expect(ctx.assetManifest).toBeNull();
    expect(ctx.settings).toBe(settings);
    expect(ctx.settings.defaultLocaleOnlyPrefixes).toEqual(["/private/"]);
    expect(ctx.isDefaultLocaleOnlyPath("/media/view/example.svg")).toBe(false);
    expect(ctx.navHref("/media/view", "ja", undefined, false)).toBe(
      "/ja/media/view/",
    );
    expect(settings.defaultLocaleOnlyPrefixes).toEqual(["/private/"]);
  });

  it("honors an explicit viewer prefix in defaultLocaleOnlyPrefixes", () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      defaultLocaleOnlyPrefixes: ["/files/"],
    };
    const ctx = createRouteContext(
      {
        settings,
        translations: {},
        tagVocabulary: [],
        colorSchemes: null,
        assetManifest: { dir: "assets", routePrefix: "files", entries: [], excerpts: {} },
      },
      { stableDocs: () => [] },
    );
    expect(ctx.settings).toBe(settings);
    expect(ctx.isDefaultLocaleOnlyPath("/files/example.svg")).toBe(true);
    expect(ctx.navHref("/files/example.svg", "ja", undefined, false)).toBe(
      "/files/example.svg",
    );
  });
});

describe("createRouteContext canonical tag aggregation", () => {
  it("keeps exact canonical ids and retired ids as separate tag pages", () => {
    const ctx = makeContext();
    const tags = ctx.collectTags(
      [
        {
          id: "guide",
          data: {
            title: "Guide",
            tags: ["type-tutorial", "tutorials", "type-tutorial"],
          },
        },
      ],
      (slug) => slug,
    );

    expect([...tags.keys()]).toEqual(["type-tutorial", "tutorials"]);
    expect(tags.get("type-tutorial")).toMatchObject({ id: "type-tutorial", count: 1 });
    expect(tags.get("tutorials")).toMatchObject({ id: "tutorials", count: 1 });
  });

  it("rejects colon IDs while collecting, naming the page", () => {
    const ctx = makeContext("off");
    expect(() =>
      ctx.collectTags([{ id: "guides/a", data: { title: "A", tags: ["type:guide"] } }], (s) => s),
    ).toThrow(/Invalid tag ID "type:guide".*guides\/a/s);
  });

  it("reports exact vocabulary membership through the bound helper", () => {
    const warn = makeContext("warn");
    expect(warn.resolveTagBound("ai")).toEqual({ canonical: "ai", known: true });
    expect(warn.resolveTagBound("artificial-intelligence")).toEqual({
      canonical: "artificial-intelligence",
      known: false,
    });
    const strict = makeContext("strict");
    expect(strict.resolveTagBound("ai")).toEqual({ canonical: "ai", known: true });
    expect(() => strict.resolveTagBound("artificial-intelligence")).toThrow(
      /artificial-intelligence/,
    );
  });

  it("knows registered IDs even when governance is off", () => {
    expect(makeContext("off").resolveTagBound("ai")).toEqual({ canonical: "ai", known: true });
  });
});

describe("createRouteContext tag views", () => {
  function localizedContext(base: string) {
    return createRouteContext(
      {
        settings: {
          ...DEFAULT_SETTINGS,
          base,
          locales: { ja: { label: "JA", dir: "src/content/docs-ja" } },
          tagVocabulary: true,
          tagGovernance: "off",
        },
        translations: {},
        tagVocabulary: [
          { id: "type-guide", label: "Guide", group: "type", locales: { ja: { label: "ガイド" } } },
        ],
        colorSchemes: null,
        themePackRegistry: null,
      },
      { stableDocs: () => [] },
    );
  }

  it("builds ID-based hrefs under a non-root base for default and other locales", () => {
    const ctx = localizedContext("/sub/");
    expect(ctx.tagView("type-guide", "en")).toEqual({
      id: "type-guide",
      label: "Guide",
      href: "/sub/docs/tags/type-guide",
    });
    expect(ctx.tagView("type-guide", "ja")).toEqual({
      id: "type-guide",
      label: "ガイド",
      href: "/sub/ja/docs/tags/type-guide",
    });
  });

  it("falls back to the ID label for a valid unregistered tag", () => {
    const ctx = localizedContext("/");
    expect(ctx.tagView("unregistered-tag", "ja")).toEqual({
      id: "unregistered-tag",
      label: "unregistered-tag",
      href: "/ja/docs/tags/unregistered-tag",
    });
  });

  it("hides labels when vocabulary metadata is disabled", () => {
    const ctx = createRouteContext(
      {
        settings: { ...DEFAULT_SETTINGS, tagVocabulary: false, tagGovernance: "strict" },
        translations: {},
        tagVocabulary: [{ id: "type-guide", label: "Guide" }],
        colorSchemes: null,
        themePackRegistry: null,
      },
      { stableDocs: () => [] },
    );
    expect(ctx.tags.vocabularyEnabled).toBe(false);
    expect(ctx.tags.label("type-guide", "en")).toBe("type-guide");
    expect(ctx.resolveTagBound("anything-goes")).toEqual({
      canonical: "anything-goes",
      known: false,
    });
  });
});
