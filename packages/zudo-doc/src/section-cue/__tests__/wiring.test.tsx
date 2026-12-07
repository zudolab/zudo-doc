/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import { deriveNavDataPrep } from "../../chrome/derive.js";
import { toSidebarClientData } from "../../sidebar/client-data.js";
import { createCategoryNavWrapper } from "../../category-nav/index.js";
import type { CategoryNavNode } from "../../category-nav/index.js";
import { createDocCardNavWrapper, resolveDocCards } from "../../doc-card-nav/index.js";
import { createDocPager } from "../../doc-pager/index.js";
import { CategoryTreeNav } from "../../nav-indexing/category-tree-nav.js";
import { NavCardGrid } from "../../nav-indexing/nav-card-grid.js";
import { getNavSectionForSlug } from "../../nav-scope/index.js";
import { defaultTranslations } from "../../i18n-defaults/index.js";
import type { SidebarNavNode } from "../../sidebar/types.js";
import { crossSectionCue } from "../decision.js";

const headerNav = [
  { label: "Content and data", path: "/docs/content-data", categoryMatch: "content-data" },
  { label: "Markdown Features", path: "/docs/markdown-features", categoryMatch: "markdown-features" },
];

const t = (key: string, locale = "en") =>
  defaultTranslations[locale]?.[key] ?? defaultTranslations.en?.[key] ?? key;

const sectionFor = (slug: string) => getNavSectionForSlug(slug, headerNav);

const foreign: CategoryNavNode = {
  slug: "markdown-features",
  label: "Markdown notes",
  description: "Notes that live in another section.",
  href: "/docs/markdown-features/",
  hasPage: true,
  children: [],
};
const alpha: CategoryNavNode = {
  slug: "content-data/alpha",
  label: "Alpha",
  href: "/docs/content-data/alpha/",
  hasPage: true,
  children: [],
};
const child: CategoryNavNode = {
  slug: "content-data/unrouted/child",
  label: "Routed child",
  href: "/docs/content-data/unrouted/child/",
  hasPage: true,
  children: [],
};
const unrouted: CategoryNavNode = {
  slug: "content-data/unrouted",
  label: "Unrouted group",
  hasPage: false,
  children: [child],
};
const alias: CategoryNavNode = {
  slug: "content-data-extra/alias",
  label: "Same owner alias",
  href: "/docs/content-data-extra/alias/",
  hasPage: true,
  children: [],
};

function findNode(tree: CategoryNavNode[], slug: string): CategoryNavNode | undefined {
  for (const node of tree) {
    if (node.slug === slug) return node;
    const found = findNode(node.children, slug);
    if (found) return found;
  }
  return undefined;
}

function firstRoutedHref(node: CategoryNavNode): string | undefined {
  for (const entry of node.children) {
    if (entry.hasPage && entry.href) return entry.href;
    const nested = firstRoutedHref(entry);
    if (nested) return nested;
  }
  return undefined;
}

describe("sidebar context", () => {
  it("marks only the foreign occurrence and keeps the canonical node plain", () => {
    const shared: SidebarNavNode = {
      slug: "markdown-features",
      label: "Markdown notes",
      href: "/docs/markdown-features/",
      hasPage: true,
      position: 0,
      children: [],
    };
    const tree: SidebarNavNode[] = [
      { slug: "content-data/local-sibling", label: "Local sibling", href: "/docs/content-data/local-sibling/", hasPage: true, position: 0, children: [] },
      shared,
      { slug: "content-data-extra/alias", label: "Same owner alias", href: "/docs/content-data-extra/alias/", hasPage: true, position: 0, children: [] },
    ];
    const ctx = makeFakeChromeContext({
      settings: { headerNav },
      overrides: {
        buildNavTree: () => tree,
        getNavSectionForSlug: sectionFor,
        t,
        hostBindings: {
          sidebarsConfig: {
            "content-data": [
              "content-data/local-sibling",
              { type: "doc", id: "markdown-features", label: "Signposted page" },
              "content-data-extra/alias",
              { type: "link", label: "External reference", href: "https://example.com/docs" },
              { type: "doc", id: "missing/nowhere", label: "Missing page" },
            ],
          },
        },
      } as never,
    });
    const prepared = deriveNavDataPrep(ctx).buildSidebarContext("en", "content-data", undefined, false);
    const marked = prepared.nodes.find((node) => node.slug === "markdown-features");
    expect(marked?.label).toBe("Signposted page");
    expect(marked?.sectionCue).toMatchObject({
      sectionId: "markdown-features",
      label: "Markdown Features",
      description: 'Move to another category, "Markdown Features"',
    });
    expect(prepared.nodes.find((node) => node.slug === "content-data/local-sibling")?.sectionCue).toBeUndefined();
    expect(prepared.nodes.find((node) => node.slug === "content-data-extra/alias")?.sectionCue).toBeUndefined();
    expect(prepared.nodes.some((node) => node.slug.startsWith("__link__"))).toBe(true);
    expect(prepared.nodes.find((node) => node.slug.startsWith("__link__"))?.sectionCue).toBeUndefined();
    expect(prepared.nodes.some((node) => node.label === "Missing page")).toBe(false);
    expect(prepared.navigation?.roots.find((node) => node.slug === "markdown-features")?.sectionCue?.label).toBe("Markdown Features");
    expect(toSidebarClientData(prepared.nodes, prepared.navigation).nodes[1]?.sectionCue?.description).toContain("Markdown Features");
    expect(shared).not.toHaveProperty("sectionCue");

    const home = deriveNavDataPrep(ctx).buildSidebarContext("ja", "markdown-features", undefined, false);
    expect(home.nodes.find((node) => node.slug === "markdown-features")?.sectionCue).toBeUndefined();
    expect(shared).not.toHaveProperty("sectionCue");
  });
});

describe("CategoryNav", () => {
  const CategoryNav = createCategoryNavWrapper({
    defaultLocale: "en",
    resolveNavSource: () => ({ navDocs: [], categoryMeta: new Map() }),
    buildNavTree: () => [alpha, unrouted, foreign, alias],
    findNode,
    firstRoutedHref,
    versionedDocsUrl: (slug, version, lang) => `/v/${version}/${lang}/docs/${slug}/`,
    crossSection: (currentSlug, destination, locale) => crossSectionCue({
      currentSection: currentSlug?.trim() ? sectionFor(currentSlug) : undefined,
      destinationSlug: destination,
      headerNav,
      sectionFor,
      t,
      locale,
    }),
  });

  it("marks one explicit card, keeps the unrouted descendant and the alias plain, and preserves the versioned href", () => {
    const html = render(
      <CategoryNav
        categories={["content-data/alpha", "content-data/unrouted", "content-data-extra/alias", "markdown-features", "missing/nowhere"]}
        currentSlug="content-data"
        currentVersion="1.0"
        lang="en"
      />,
    );
    expect(html.match(/data-zd-section-cue=/g)).toHaveLength(1);
    expect(html).toContain('Move to another category, "Markdown Features"');
    expect(html).toContain('d="M9 3v2m0 9v7M4 5h12l5 4.5-5 4.5H4z"');
    expect(html).toContain("Notes that live in another section.");
    expect(html).toContain('href="/v/1.0/en/docs/markdown-features/"');
    expect(html).toContain('href="/v/1.0/en/docs/content-data/unrouted/child/"');
    expect(html).not.toContain("Missing page");
    const plain = render(<CategoryNav categories={["markdown-features"]} />);
    expect(plain).not.toContain("data-zd-section-cue");
  });
});

describe("DocCardNav and pager", () => {
  const docs = [
    { id: "content-data/alpha", data: { title: "Alpha", description: "Local" } },
    { id: "markdown-features", data: { title: "Markdown notes", description: "Elsewhere" } },
    { id: "content-data/alpha", data: { title: "Alpha again" } },
  ];

  it("keeps order and de-dup, and adds a cue only when the page context asks", () => {
    const plain = resolveDocCards(["markdown-features", "not a slug", "content-data/alpha", "content-data/alpha"], {
      docs,
      locale: "en",
      toRouteSlug: (id) => id,
      docsUrl: (slug) => `/docs/${slug}/`,
    });
    expect(plain.items.map((item) => item.title)).toEqual(["Markdown notes", "Alpha"]);
    expect(plain.items.every((item) => item.sectionCue === undefined)).toBe(true);
    expect(plain.diagnostics.map((item) => item.reason)).toEqual(["invalid", "duplicate"]);

    const marked = resolveDocCards(["content-data/alpha", "markdown-features"], {
      docs,
      locale: "en",
      toRouteSlug: (id) => id,
      docsUrl: (slug) => `/docs/${slug}/`,
      currentVersion: "1.0",
      versionedDocsUrl: (slug, version) => `/v/${version}/docs/${slug}/`,
      sectionCueFor: (slug) => crossSectionCue({
        currentSection: "content-data",
        destinationSlug: slug,
        headerNav,
        sectionFor,
        t,
        locale: "en",
      }),
    });
    expect(marked.items[0]?.sectionCue).toBeUndefined();
    expect(marked.items[1]?.sectionCue?.label).toBe("Markdown Features");
    expect(marked.items[1]?.href).toBe("/v/1.0/docs/markdown-features/");
  });

  it("renders DocCardNav without a current page as a plain grid", () => {
    const DocCardNav = createDocCardNavWrapper({
      defaultLocale: "en",
      resolveNavSource: () => ({ navDocs: docs }),
      toRouteSlug: (id) => id,
      docsUrl: (slug) => `/docs/${slug}/`,
    });
    const html = render(<DocCardNav docs={["markdown-features"]} />);
    expect(html).toContain("Markdown notes");
    expect(html).not.toContain("data-zd-section-cue");
  });

  it("marks an explicit cross-section pager target and leaves a same-section neighbor plain", () => {
    const ctx = makeFakeChromeContext({
      settings: { headerNav },
      overrides: { getNavSectionForSlug: sectionFor, t },
    });
    const DocPager = createDocPager(ctx);
    const foreign = render(
      <DocPager
        prev={{ slug: "content-data/alpha", href: "/docs/content-data/alpha/", label: "Alpha" }}
        next={{ slug: "markdown-features", href: "/docs/markdown-features/", label: "Front matter" }}
        locale="ja"
        currentSlug="content-data/syntax"
      />,
    );
    expect(foreign.match(/data-zd-section-cue=/g)).toHaveLength(1);
    expect(foreign).toContain("別カテゴリ「Markdown Features」へ移動");
    expect(foreign).toContain("Front matter");
    expect(foreign).toContain(">Alpha<");

    const local = render(
      <DocPager
        prev={null}
        next={{ slug: "content-data/frontmatter", href: "/docs/content-data/frontmatter/", label: "Front matter" }}
        locale="ja"
        currentSlug="content-data/syntax"
      />,
    );
    expect(local).not.toContain("data-zd-section-cue");
    expect(local).toContain("Front matter");
  });
});

describe("adjacent renderers", () => {
  it("marks a confirmed tree or card target and leaves a structural row plain", () => {
    const cue = crossSectionCue({
      currentSection: "content-data",
      destinationSlug: "markdown-features",
      headerNav,
      sectionFor,
      t,
      locale: "en",
    });
    const tree = render(
      <CategoryTreeNav
        children={[
          { label: "Group", hasPage: false, children: [
            { ...alpha, sectionCue: undefined },
          ] },
          { ...foreign, sectionCue: cue },
        ]}
      />,
    );
    expect(tree.match(/data-zd-section-cue=/g)).toHaveLength(1);
    expect(tree).toContain(">Group<");
    const cards = render(
      <NavCardGrid children={[{ ...alpha }, { ...foreign, sectionCue: cue }]} />,
    );
    expect(cards.match(/data-zd-section-cue=/g)).toHaveLength(1);
  });
});
