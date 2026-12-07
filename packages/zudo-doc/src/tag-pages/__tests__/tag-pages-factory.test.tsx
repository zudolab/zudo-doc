/** @jsxRuntime automatic */
/**
 * Factory tests for createTagPages (epic #2344, S8).
 *
 * Verifies:
 *  1. collectTagMapForLocale returns the correct tag map for default locale.
 *  2. collectTagMapForLocale merges locales for non-default locale.
 *  3. Factory returns the three exports: collectTagMapForLocale, TagDetailPageView,
 *     TagsIndexPageView.
 */

import { describe, expect, it, vi } from "vitest";
import { makeDocEntry } from "../../__tests__/fixtures/doc-entry.js";
import { createTagPages } from "../index.js";
import type { TagPagesDocsEntry, TagInfo } from "../index.js";
import type { ChromeContext } from "../../factory-context/index.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import { renderNav } from "../../nav-indexing/__tests__/helpers.js";
import { createTagResolver } from "../../tag-helpers/index.js";

// This factory test covers tag-page content. Static head serialization is
// covered by the separate head port (#4458), so return only the page children.
vi.mock("../../doclayout/index.js", () => ({
  DocLayoutWithDefaults: ({ children }: { children: unknown }) => children,
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeEntry(
  id: string,
  tags: string[] = [],
  overrides: Partial<TagPagesDocsEntry["data"]> = {},
): TagPagesDocsEntry {
  return makeDocEntry(id, {
    title: `Title ${id}`,
    tags,
    draft: false,
    unlisted: false,
    category_no_page: false,
    ...overrides,
  });
}

function makeCollectTags(
  entries: TagPagesDocsEntry[],
  slugFn: (entryId: string, data: { slug?: string }) => string,
): Map<string, TagInfo> {
  const tagMap = new Map<string, TagInfo>();
  for (const entry of entries) {
    const rawTags = entry.data.tags ?? [];
    const slug = slugFn(entry.id, entry.data);
    for (const tag of rawTags) {
      if (!tagMap.has(tag)) {
        tagMap.set(tag, { id: tag, count: 0, docs: [] });
      }
      const info = tagMap.get(tag)!;
      info.count++;
      info.docs.push({ slug, title: entry.data.title });
    }
  }
  return tagMap;
}

interface MakeDepsOptions {
  /** Active tag vocabulary (labels) for the fake context. */
  tagVocabulary?: { id: string; label: string; locales?: Record<string, { label?: string }> }[];
  /** Docs to use for the "docs" collection. */
  docs?: TagPagesDocsEntry[];
  /** Locale-specific docs collections (key = collection name, e.g. "docs-ja"). */
  collections?: Record<string, TagPagesDocsEntry[]>;
}

// Builds the unified ChromeContext the refactored createTagPages now derives
// from (FACTORIES #2424). The chrome sub-components are rebuilt from the context
// internally, so the fixture supplies stub callables + empty host bindings.
function makeDeps({ docs = [], collections = {}, tagVocabulary }: MakeDepsOptions = {}): ChromeContext {
  return makeFakeChromeContext({
    tagVocabulary,
    settings: { docTags: true, docHistory: false },
    collections: { docs, ...collections },
    collectTags: makeCollectTags as unknown as ChromeContext["collectTags"],
    overrides: {
      docsUrl: (slug, locale = "en") =>
        locale === "en" ? `/docs/${slug}` : `/${locale}/docs/${slug}`,
    },
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createTagPages — API shape", () => {
  it("returns collectTagMapForLocale, TagDetailPageView, TagsIndexPageView", () => {
    const api = createTagPages(makeDeps({}));
    expect(typeof api.collectTagMapForLocale).toBe("function");
    expect(typeof api.TagDetailPageView).toBe("function");
    expect(typeof api.TagsIndexPageView).toBe("function");
  });
});

describe("createTagPages — collectTagMapForLocale", () => {
  it("returns empty map when there are no tagged docs (default locale)", () => {
    const { collectTagMapForLocale } = createTagPages(
      makeDeps({ docs: [makeEntry("doc/intro"), makeEntry("doc/guide")] }),
    );
    const map = collectTagMapForLocale("en");
    expect(map.size).toBe(0);
  });

  it("returns correct tags from the docs collection (default locale)", () => {
    const { collectTagMapForLocale } = createTagPages(
      makeDeps({
        docs: [
          makeEntry("doc/intro", ["typescript", "guide"]),
          makeEntry("doc/setup", ["typescript"]),
        ],
      }),
    );
    const map = collectTagMapForLocale("en");
    expect(map.has("typescript")).toBe(true);
    expect(map.get("typescript")?.count).toBe(2);
    expect(map.has("guide")).toBe(true);
    expect(map.get("guide")?.count).toBe(1);
  });

  it("keys the tag-page map by hyphenated canonical ids", () => {
    const { collectTagMapForLocale } = createTagPages(
      makeDeps({ docs: [makeEntry("doc/tutorial", ["type-tutorial"])] }),
    );
    const map = collectTagMapForLocale("en");
    expect([...map.keys()]).toEqual(["type-tutorial"]);
    expect(map.get("type-tutorial")).toMatchObject({ id: "type-tutorial", count: 1 });
  });

  it("excludes category_no_page docs from tag aggregation (default locale)", () => {
    const { collectTagMapForLocale } = createTagPages(
      makeDeps({
        docs: [
          makeEntry("doc/intro", ["typescript"]),
          makeEntry("doc/index", ["typescript"], { category_no_page: true }),
        ],
      }),
    );
    const map = collectTagMapForLocale("en");
    // category_no_page doc should be excluded, so count is 1 not 2
    expect(map.get("typescript")?.count).toBe(1);
  });

  it("excludes unlisted docs from tag aggregation (default locale)", () => {
    const { collectTagMapForLocale } = createTagPages(
      makeDeps({
        docs: [
          makeEntry("doc/intro", ["typescript"]),
          makeEntry("doc/hidden", ["typescript"], { unlisted: true }),
        ],
      }),
    );
    const map = collectTagMapForLocale("en");
    expect(map.get("typescript")?.count).toBe(1);
  });
});

describe("createTagPages — TagDetailPageView SSR", () => {
  it("renders a tag detail page for the default locale", () => {
    const { TagDetailPageView } = createTagPages(makeDeps({ docs: [makeEntry("intro", ["typescript"])] }));
    const tagInfo: TagInfo = {
      id: "typescript",
      count: 1,
      docs: [{ slug: "intro", title: "Introduction" }],
    };
    const root = renderNav(TagDetailPageView({ locale: "en", id: "typescript", tagInfo }));
    expect(root.querySelector("h1")?.textContent).toContain("typescript");
    expect(root.querySelector('a[href="/docs/intro"]')?.textContent).toContain("Introduction");
  });

  it("renders a tag detail page for a non-default locale", () => {
    const { TagDetailPageView } = createTagPages(makeDeps({ docs: [makeEntry("intro", ["typescript"])] }));
    const tagInfo: TagInfo = {
      id: "typescript",
      count: 1,
      docs: [{ slug: "intro", title: "Introduction" }],
    };
    const root = renderNav(TagDetailPageView({ locale: "ja", id: "typescript", tagInfo }));
    expect(root.querySelector('a[href="/ja/docs/intro"]')?.textContent).toContain("Introduction");
  });
});

describe("createTagPages — localized labels", () => {
  const tagVocabulary = [
    { id: "type-guide", label: "Guide", locales: { ja: { label: "ガイド" } } },
  ];
  const docs = [makeEntry("intro", ["type-guide"])];

  it("titles the detail page with the locale label while the URL keeps the ID", () => {
    const { TagDetailPageView } = createTagPages(makeDeps({ docs, tagVocabulary }));
    const tagInfo: TagInfo = { id: "type-guide", count: 1, docs: [{ slug: "intro", title: "Intro" }] };
    const en = renderNav(TagDetailPageView({ locale: "en", id: "type-guide", tagInfo }));
    expect(en.querySelector("h1")?.textContent).toContain("Guide");
    const ja = renderNav(TagDetailPageView({ locale: "ja", id: "type-guide", tagInfo }));
    expect(ja.querySelector("h1")?.textContent).toContain("ガイド");
    expect(ja.querySelector("h1")?.textContent).not.toContain("type-guide");
  });

  it("links index chips to the ID URL and shows the label", () => {
    const { TagsIndexPageView } = createTagPages(makeDeps({ docs, tagVocabulary }));
    const root = renderNav(TagsIndexPageView({ locale: "en" }));
    const link = root.querySelector('a[href="/docs/tags/type-guide"]');
    expect(link?.textContent).toContain("#Guide");
    expect(link?.getAttribute("aria-label") ?? "").toContain("Guide");
  });

  it("re-validates a cached tag map when the resolver changes", () => {
    const sameDocs = [makeEntry("intro", ["not-registered"])];
    const real = (governance: "off" | "strict") =>
      makeFakeChromeContext({
        collections: { docs: sameDocs },
        tagVocabulary,
        tagGovernance: governance,
        collectTags: (entries, slugFn) => {
          const map = new Map<string, TagInfo>();
          for (const e of entries) {
            for (const id of ctxTags(governance).resolvePageTags(e.data.tags ?? [])) {
              map.set(id, { id, count: 1, docs: [{ slug: slugFn(e.id, e.data), title: "" }] });
            }
          }
          return map;
        },
      });
    const resolvers = new Map<string, ReturnType<typeof createTagResolver>>();
    function ctxTags(governance: "off" | "strict") {
      if (!resolvers.has(governance)) {
        resolvers.set(governance, createTagResolver({ vocabulary: tagVocabulary, governance }));
      }
      return resolvers.get(governance)!;
    }
    const offCtx = real("off");
    const strictCtx = real("strict");
    expect(createTagPages(offCtx).collectTagMapForLocale("en").has("not-registered")).toBe(true);
    expect(() => createTagPages(strictCtx).collectTagMapForLocale("en")).toThrow(/not-registered/);
  });

  it("counts by ID regardless of label changes", () => {
    const relabeled = [{ id: "type-guide", label: "Walkthrough" }];
    const a = createTagPages(makeDeps({ docs, tagVocabulary })).collectTagMapForLocale("en");
    const b = createTagPages(makeDeps({ docs, tagVocabulary: relabeled })).collectTagMapForLocale("en");
    expect([...a.entries()]).toEqual([...b.entries()]);
  });
});

describe("createTagPages — TagsIndexPageView SSR", () => {
  it("renders the all-tags index page", () => {
    const { TagsIndexPageView } = createTagPages(makeDeps({
      docs: [makeEntry("intro", ["typescript"]), makeEntry("setup", ["api"])],
    }));
    const root = renderNav(TagsIndexPageView({ locale: "en" }));
    expect(root.querySelector('a[href="/docs/tags/api"]')?.textContent).toContain("#api");
    expect(root.querySelector('a[href="/docs/tags/typescript"]')?.textContent).toContain("#typescript");
  });
});
