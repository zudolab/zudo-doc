/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import { createFooterWithDefaults } from "../index.js";
import { makeDocEntry } from "../../__tests__/fixtures/doc-entry.js";
import type { ChromeContext, TagInfo } from "../../factory-context/index.js";

describe("FooterWithDefaults server rendering", () => {
  it("keeps the locale-keyed persist root and resolves locale text and links", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        footer: {
          links: [
            {
              title: "Resources",
              locales: { ja: { title: "リソース" } },
              items: [
                {
                  label: "Guides",
                  href: "/docs/guides",
                  locales: { ja: { label: "ガイド" } },
                },
              ],
            },
          ],
        },
      },
    });
    const FooterWithDefaults = createFooterWithDefaults(ctx);

    const html = render(<FooterWithDefaults lang="ja" />);

    expect(html).toContain('data-zfb-transition-persist="footer-ja"');
    expect(html).toContain('data-footer');
    expect(html).toContain("リソース");
    expect(html).toContain('href="/ja/docs/guides"');
    expect(html).toContain("ガイド");
  });
});

describe("FooterWithDefaults taglist", () => {
  const vocabulary = [
    { id: "ai", label: "AI", group: "topic" },
    { id: "type-guide", label: "Guide", group: "type", locales: { ja: { label: "ガイド" } } },
  ];
  const docs = [
    makeDocEntry("a", { title: "A", tags: ["type-guide", "ai", "free-tag"] }),
    makeDocEntry("b", { title: "B", tags: ["type-guide"] }),
  ];
  const collectTags: ChromeContext["collectTags"] = (entries, slugFn) => {
    const map = new Map<string, TagInfo>();
    for (const entry of entries) {
      for (const id of entry.data.tags ?? []) {
        const info = map.get(id) ?? { id, count: 0, docs: [] };
        info.count++;
        info.docs.push({ slug: slugFn(entry.id, entry.data), title: entry.data.title ?? "" });
        map.set(id, info);
      }
    }
    return map;
  };
  const footer = {
    links: [],
    taglist: {
      enabled: true,
      title: "Tags",
      groupTitles: { topic: "By topic", type: "By type" },
      locales: { ja: { title: "タグ", groupTitles: { type: "種類別" } } },
    },
  };

  function renderFooter(lang: string, tagVocabulary: typeof vocabulary | undefined) {
    const ctx = makeFakeChromeContext({
      settings: { footer },
      collections: { docs },
      collectTags,
      tagVocabulary,
      tagGovernance: "off",
    });
    return render(createFooterWithDefaults(ctx)({ lang }));
  }

  it("groups by explicit vocabulary group even when governance is off", () => {
    const html = renderFooter("en", vocabulary);
    expect(html.indexOf("By topic")).toBeGreaterThan(-1);
    expect(html.indexOf("By type")).toBeGreaterThan(html.indexOf("By topic"));
    // Unregistered valid IDs land in the final flat column.
    expect(html.indexOf("free-tag")).toBeGreaterThan(html.indexOf("By type"));
    expect(html).toContain('href="/docs/tags/type-guide"');
    expect(html).toContain("#</span>Guide");
  });

  it("shows locale labels and titles while hrefs keep the ID", () => {
    const html = renderFooter("ja", vocabulary);
    expect(html).toContain("種類別");
    expect(html).toContain("#</span>ガイド");
    expect(html).toContain('href="/ja/docs/tags/type-guide"');
  });

  it("falls back to a single flat column with ID labels when vocabulary is disabled", () => {
    const html = renderFooter("en", undefined);
    expect(html).not.toContain("By topic");
    expect(html).not.toContain("By type");
    expect(html).toContain("#</span>type-guide");
    expect(html).toContain('href="/docs/tags/type-guide"');
  });
});
