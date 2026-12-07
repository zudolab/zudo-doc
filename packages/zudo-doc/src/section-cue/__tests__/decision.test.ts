import { describe, expect, it } from "vitest";
import { getNavSectionForSlug } from "../../nav-scope/index.js";
import { defaultTranslations } from "../../i18n-defaults/index.js";
import { withSectionCues } from "../annotate.js";
import { crossSectionCue, destinationDocSlug, headerSectionLabel } from "../decision.js";
import type { SectionCue, SectionLabelSource } from "../types.js";

const headerNav: SectionLabelSource[] = [
  { label: "Content and data", categoryMatch: "content-data" },
  { label: "Markdown Features", categoryMatch: "markdown-features" },
  { label: "Foo", categoryMatch: "foo" },
  { label: "Foo Bar", categoryMatch: "foo-bar" },
  {
    label: "Atlas",
    categoryMatch: "atlas",
    children: [{ label: "Maps", categoryMatch: "atlas-maps" }],
  },
  { label: "More", categoryMatch: "!" },
];

const sectionFor = (slug: string) => getNavSectionForSlug(slug, headerNav);
const t = (key: string, locale = "en") =>
  defaultTranslations[locale]?.[key] ?? defaultTranslations.en?.[key] ?? key;

function cue(currentSection: string | undefined, destinationSlug: string | undefined, locale = "en") {
  return crossSectionCue({
    currentSection,
    destinationSlug,
    headerNav,
    sectionFor,
    t,
    locale,
  });
}

describe("destinationDocSlug", () => {
  it("keeps a canonical document slug", () => {
    expect(destinationDocSlug("guides/deploying")).toBe("guides/deploying");
  });

  it("rejects structural ids, fragments, external URLs and pathnames", () => {
    expect(destinationDocSlug("__link__https://example.com")).toBeUndefined();
    expect(destinationDocSlug("__category__Recipes")).toBeUndefined();
    expect(destinationDocSlug("#install")).toBeUndefined();
    expect(destinationDocSlug("page#install")).toBeUndefined();
    expect(destinationDocSlug("https://example.com/docs")).toBeUndefined();
    expect(destinationDocSlug("mailto:a@example.com")).toBeUndefined();
    expect(destinationDocSlug("/docs/guides")).toBeUndefined();
    expect(destinationDocSlug("")).toBeUndefined();
  });
});

describe("crossSectionCue", () => {
  it("names the destination header label, not the link title", () => {
    expect(cue("content-data", "markdown-features")).toEqual({
      sectionId: "markdown-features",
      label: "Markdown Features",
      description: 'Move to another category, "Markdown Features"',
    });
  });

  it("uses the Japanese sentence and keeps the header capitalization", () => {
    expect(cue("content-data", "markdown-features", "ja")?.description).toBe(
      "別カテゴリ「Markdown Features」へ移動",
    );
  });

  it("stays quiet for the same section, a satellite, a directory change and an unowned slug", () => {
    expect(cue("content-data", "content-data/alpha")).toBeUndefined();
    expect(cue("content-data", "content-data-extra/alias")).toBeUndefined();
    expect(cue("foo", "foo/nested/page")).toBeUndefined();
    expect(cue(undefined, "markdown-features")).toBeUndefined();
    expect(cue("content-data", "__link__https://example.com")).toBeUndefined();
    expect(crossSectionCue({
      currentSection: "content-data",
      destinationSlug: "missing/nowhere",
      headerNav: headerNav.filter((item) => item.categoryMatch !== "!"),
      sectionFor: (slug) => getNavSectionForSlug(slug, headerNav.filter((item) => item.categoryMatch !== "!")),
      t,
      locale: "en",
    })).toBeUndefined();
  });

  it("treats a longer explicit owner and a dropdown child as their own sections", () => {
    expect(cue("foo", "foo-bar/page")?.sectionId).toBe("foo-bar");
    expect(cue("foo", "foo-bar/page")?.label).toBe("Foo Bar");
    expect(cue("atlas", "atlas-maps/north")?.label).toBe("Maps");
    expect(cue("foo", "foo2/page")?.sectionId).toBe("!");
    expect(cue("foo", "foo2/page")?.label).toBe("More");
  });

  it("skips a section whose display label is blank", () => {
    expect(headerSectionLabel([{ categoryMatch: "x", label: "  " }], "x", t, "en")).toBeUndefined();
    expect(headerSectionLabel([{ categoryMatch: "!", label: "!" }], "!", t, "en")).toBeUndefined();
  });
});

describe("withSectionCues", () => {
  it("copies the marked occurrence and leaves the shared canonical node untouched", () => {
    type Node = {
      slug: string;
      label: string;
      href?: string;
      children: Node[];
      sectionCue?: SectionCue;
    };
    const foreign: Node = {
      slug: "markdown-features",
      label: "Markdown notes",
      href: "/docs/markdown-features/",
      children: [],
    };
    const local: Node = {
      slug: "content-data/alpha",
      label: "Alpha",
      href: "/docs/content-data/alpha/",
      children: [],
    };
    const structural: Node = {
      slug: "__category__Group",
      label: "Group",
      children: [foreign],
    };
    const marked = withSectionCues([structural, local], (slug) => cue("content-data", slug));
    expect(foreign).not.toHaveProperty("sectionCue");
    expect(marked[0]?.children[0]?.sectionCue?.label).toBe("Markdown Features");
    expect(marked[0]?.children[0]).not.toBe(foreign);
    expect(marked[1]).toBe(local);

    const home = withSectionCues([foreign], (slug) => cue("markdown-features", slug));
    expect(home[0]).toBe(foreign);
    expect(foreign).not.toHaveProperty("sectionCue");
  });
});
