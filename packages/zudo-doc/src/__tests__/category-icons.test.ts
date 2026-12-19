import { expect, it } from "vitest";
import { DEFAULT_SETTINGS, zudoDoc } from "../config.js";
import { zudoDocPreset } from "../preset.js";
import { headerNavCategoryIcons, normalizeCategoryIcons, resolveCategoryIcons, selectCategoryIcons } from "../category-icons/index.js";
import { assertCategoryIcons } from "../config-assertions/category-icons.js";
import { prepareCategoryIcons } from "../plugins/category-icons.js";
import { toSidebarClientData } from "../sidebar/client-data.js";
import { normalizeSiteTreeNavProps } from "../site-tree-nav/normalize-island-props.js";
import { buildNavTree } from "../site-schema/nav-tree.js";

const style = "rounded";
const bySlug = { start: "rocket", guides: "book-open", page: "components", stale: "rocket" } as const;

it("registers the loader independently of route injection", () => {
  expect(DEFAULT_SETTINGS.categoryIcons).toBe(false);
  const config = zudoDoc({ packageOwnedRoutes: false, categoryIcons: { style, bySlug } });
  expect(config.plugins?.find(p => p.name.endsWith("/plugins/routes"))?.options)
    .toMatchObject({ packageOwnedRoutes: false, settings: { categoryIcons: { style, bySlug } } });
});

it("rejects malformed author settings in both entrypoints before evaluating accessors", () => {
  const getter = { get guides() { throw Error("executed"); } };
  for (const categoryIcons of [
    null, true, { style: "unknown", bySlug }, { style, bySlug, extra: 1 },
    ...[1, "true", null, {}].map(headerNav => ({ style, bySlug, headerNav })),
    ...[[], getter, new Date(), { guides: "unknown" }, { "a/b": "rocket" }, { " ": "rocket" },
      { __link__1: "rocket" }, { constructor: "rocket" }, { ["__proto__"]: "rocket" },
      { [Symbol()]: "rocket" }].map(bySlug => ({ style, bySlug })),
  ]) {
    const settings = { ...DEFAULT_SETTINGS, categoryIcons } as never;
    expect(() => zudoDoc(settings)).toThrow(/categoryIcons/);
    expect(() => zudoDocPreset({ settings } as never)).toThrow(/categoryIcons/);
  }
  expect(() => zudoDoc({ get categoryIcons(): never { throw Error("executed"); } })).toThrow(/categoryIcons/);
});

it("uses canonical source indexes and folders, then keeps only reachable IDs across views", async () => {
  const docs = [
    { id: "translated/index", data: { title: "開始", slug: "start" } },
    { id: "guides/setup", data: { title: "Setup" } },
    { id: "page", data: { title: "Guides" } },
  ];
  const roots = buildNavTree(docs, "ja", undefined, slug => "/base/" + slug);
  const bank = await prepareCategoryIcons({ style, bySlug });
  const eligible = resolveCategoryIcons(bank, docs, roots)!;
  expect(eligible.bySlug).toEqual({ start: "rocket", guides: "book-open" });
  const guide = roots.find(node => node.slug === "guides")!;
  const home = normalizeSiteTreeNavProps({
    tree: [guide], categoryIcons: eligible, categoryOrder: [], locale: "ja",
    dateFormats: { full: "locale", monthDay: "locale", year: "locale", yearMonth: "locale", numericMonthDay: "locale" },
  });
  expect(home.categoryIcons).toEqual({ style, bySlug: { guides: "book-open" } });
  const navigation = { id: "stable", roots: [{ ...guide, slug: "learn", children: roots }], parents: {} };
  const sidebar = toSidebarClientData(guide.children, navigation, eligible);
  expect(sidebar.categoryIcons).toEqual({ style, bySlug: eligible.bySlug });
  expect(sidebar.navigation).toEqual(toSidebarClientData(guide.children, navigation).navigation);
  expect(JSON.parse(JSON.stringify(sidebar))).toStrictEqual(sidebar);
  expect(JSON.parse(JSON.stringify(home))).toStrictEqual(home);
  expect(selectCategoryIcons(eligible, home.categoryIcons, home.categoryIcons)?.leaves).toHaveLength(1);
  expect(selectCategoryIcons(eligible, { style: "pixel", bySlug })).toBeUndefined();
  expect(resolveCategoryIcons({ ...eligible, leaves: [] }, docs, roots)).toBeUndefined();
  expect(toSidebarClientData(roots, undefined, { style, bySlug: { guides: "future" } } as never))
    .not.toHaveProperty("categoryIcons");
  expect(() => toSidebarClientData(roots, undefined, { style, bySlug: { guides: Infinity } } as never)).toThrow();
});

it("respects direct host opt-out and binds eligibility before a custom tree replacement", async () => {
  const { createRouteContextPayload } = await import("../route-context-payload/index.js");
  const { createRouteContext } = await import("../route-context/index.js");
  const { makeDocEntry } = await import("./fixtures/doc-entry.js");
  const categoryIcons = await prepareCategoryIcons({ style, bySlug });
  const input = { siteTitle: "Example", categoryIcons };
  const docs = [makeDocEntry("start/index")];
  const corpus = { stableDocs: () => docs };
  const disabled = createRouteContextPayload({ ...input, settings: { categoryIcons: false } });
  expect(disabled).not.toHaveProperty("categoryIcons");
  expect(createRouteContext({ ...disabled, categoryIcons }, corpus).resolveCategoryIcons).toBeUndefined();
  for (const setting of [{ style: "pixel", bySlug }, { style, bySlug: {} }] as const) {
    expect(createRouteContextPayload({ ...input, settings: { categoryIcons: setting } }))
      .not.toHaveProperty("categoryIcons");
  }
  const context = createRouteContext(createRouteContextPayload(input), corpus);
  context.buildNavTree = () => [];
  expect(context.resolveCategoryIcons?.(docs, "en", undefined, slug => slug)?.bySlug)
    .toEqual({ start: "rocket" });
});

it("keeps headerNav default-off and resolves header entries only by their own categoryMatch", async () => {
  for (const headerNav of [true, false, undefined]) {
    expect(() => assertCategoryIcons({ categoryIcons: { style, bySlug, ...(headerNav === undefined ? {} : { headerNav }) } })).not.toThrow();
  }
  const docs: { id: string; data: { title: string; slug?: string } }[] = [
    { id: "start/index", data: { title: "Start" } },
    { id: "guides/setup", data: { title: "Setup" } },
  ];
  const roots = buildNavTree(docs, "en", undefined, slug => "/" + slug);
  const off = resolveCategoryIcons(await prepareCategoryIcons({ style, bySlug }), docs, roots);
  expect(off).not.toHaveProperty("headerNav");
  expect(headerNavCategoryIcons(off, ["start", "guides"])).toBeUndefined();
  const on = resolveCategoryIcons(await prepareCategoryIcons({ style, bySlug, headerNav: true }), docs, roots)!;
  expect(on.headerNav).toBe(true);
  expect(headerNavCategoryIcons(on, ["start", "!", "page", undefined, "stale", "start-extra"], "/base"))
    .toEqual({ style, bySlug: { start: "rocket" }, base: "/base" });
  expect(headerNavCategoryIcons(on, ["!"])).toBeUndefined();
  // Explicit settings override a stale bank in both directions.
  expect(normalizeCategoryIcons(on, { style, bySlug })).not.toHaveProperty("headerNav");
  const bank = await prepareCategoryIcons({ style, bySlug });
  expect(normalizeCategoryIcons(bank, { style, bySlug, headerNav: true })?.headerNav).toBe(true);
  expect(JSON.parse(JSON.stringify(on))).toStrictEqual(on);
});
