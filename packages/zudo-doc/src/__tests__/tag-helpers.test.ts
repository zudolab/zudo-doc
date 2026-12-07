import { describe, expect, it } from "vitest";

import {
  assertValidTagVocabulary,
  compareTagViews,
  createTagResolver,
  isValidTagId,
  resolvePageTags,
  resolveTag,
  tagIndexPath,
  tagPagePath,
  tagVocabularyProblems,
} from "../tag-helpers/index.js";
import type { TagVocabularyEntry } from "../settings.js";

const vocabulary: readonly TagVocabularyEntry[] = [
  { id: "type-tutorial", label: "Tutorial", group: "type", locales: { ja: { label: "チュートリアル" } } },
  { id: "ai", label: "AI", description: "AI features", group: "topic" },
];

describe("tag ID grammar", () => {
  it("accepts lowercase ASCII words joined by single hyphens", () => {
    for (const id of ["a", "ai", "type-guide", "level-2", "x1-y2-z3", "i18n"]) {
      expect(isValidTagId(id)).toBe(true);
    }
  });

  it("rejects colons, case, whitespace, underscores, Unicode and malformed hyphens", () => {
    for (const id of [
      "",
      "type:guide",
      "Type-Guide",
      "AI",
      " ai",
      "ai ",
      "a b",
      "a_b",
      "-a",
      "a-",
      "a--b",
      "日本",
      "café",
      "a/b",
      "a.b",
    ]) {
      expect(isValidTagId(id)).toBe(false);
    }
  });
});

describe("vocabulary validation", () => {
  it("accepts duplicate labels but rejects duplicate IDs", () => {
    expect(
      tagVocabularyProblems([
        { id: "a", label: "Same" },
        { id: "b", label: "Same" },
      ]),
    ).toEqual([]);
    expect(tagVocabularyProblems([{ id: "a", label: "A" }, { id: "a", label: "B" }]).join("\n")).toMatch(
      /duplicate/i,
    );
  });

  it("rejects invalid IDs, missing or blank labels, and unknown keys", () => {
    const problems = tagVocabularyProblems([
      { id: "type:guide", label: "Guide" },
      { id: "no-label" },
      { id: "blank", label: "   " },
      { id: "alias", label: "Alias", aliases: ["x"] },
      { id: "bad-locale", label: "L", locales: { ja: { label: "" } } },
    ]).join("\n");
    expect(problems).toMatch(/type:guide/);
    expect(problems).toMatch(/no-label/);
    expect(problems).toMatch(/blank/);
    expect(problems).toMatch(/aliases/);
    expect(problems).toMatch(/locales\.ja/);
    expect(() => assertValidTagVocabulary([{ id: "type:guide", label: "Guide" }])).toThrow(
      /Invalid tag vocabulary/,
    );
  });

  it("allows colons, spaces and Unicode in labels", () => {
    expect(
      tagVocabularyProblems([
        { id: "type-guide", label: "Type: Guide", locales: { ja: { label: "種類：ガイド 📘" } } },
      ]),
    ).toEqual([]);
  });
});

describe("createTagResolver", () => {
  it("resolves labels: locale override, then base label, then the ID", () => {
    const tags = createTagResolver({ vocabulary, governance: "warn" });
    expect(tags.label("type-tutorial", "ja")).toBe("チュートリアル");
    expect(tags.label("type-tutorial", "en")).toBe("Tutorial");
    expect(tags.label("type-tutorial")).toBe("Tutorial");
    expect(tags.label("ai", "ja")).toBe("AI");
    expect(tags.label("not-registered", "ja")).toBe("not-registered");
  });

  it("reads group only from explicit metadata, never from the ID shape", () => {
    const tags = createTagResolver({
      vocabulary: [{ id: "type-guide", label: "Guide" }, ...vocabulary],
      governance: "off",
    });
    expect(tags.group("type-guide")).toBeUndefined();
    expect(tags.group("type-tutorial")).toBe("type");
  });

  it("keeps vocabulary metadata available when governance is off", () => {
    const tags = createTagResolver({ vocabulary, governance: "off" });
    expect(tags.vocabularyEnabled).toBe(true);
    expect(tags.resolve("ai")).toEqual({ canonical: "ai", known: true });
    expect(tags.resolve("other")).toEqual({ canonical: "other", known: false });
  });

  it("strict rejects unregistered IDs; an active empty vocabulary rejects any tag", () => {
    const strict = createTagResolver({ vocabulary, governance: "strict" });
    expect(strict.resolve("ai").known).toBe(true);
    expect(() => strict.resolve("other", "page x")).toThrow(/other.*page x/s);
    const empty = createTagResolver({ vocabulary: [], governance: "strict" });
    expect(empty.resolvePageTags([])).toEqual([]);
    expect(() => empty.resolvePageTags(["anything"])).toThrow(/anything/);
  });

  it("strict with vocabulary disabled has no membership check", () => {
    const tags = createTagResolver({ vocabulary: false, governance: "strict" });
    expect(tags.vocabularyEnabled).toBe(false);
    expect(tags.resolve("anything")).toEqual({ canonical: "anything", known: false });
    expect(tags.label("anything", "ja")).toBe("anything");
  });

  it("throws on invalid IDs in every mode", () => {
    for (const governance of ["off", "warn", "strict"] as const) {
      for (const vocab of [vocabulary, false] as const) {
        const tags = createTagResolver({ vocabulary: vocab, governance });
        expect(() => tags.resolve("type:tutorial")).toThrow(/Invalid tag ID "type:tutorial"/);
      }
    }
  });

  it("rejects an invalid vocabulary at construction", () => {
    expect(() =>
      createTagResolver({ vocabulary: [{ id: "a", label: "A" }, { id: "a", label: "A" }] }),
    ).toThrow(/Invalid tag vocabulary/);
  });
});

describe("wrappers", () => {
  it("recognizes exact ids and treats retired aliases as unknown", () => {
    expect(resolveTag("type-tutorial", vocabulary, "warn")).toEqual({
      canonical: "type-tutorial",
      known: true,
    });
    expect(resolveTag("tutorials", vocabulary, "warn")).toEqual({
      canonical: "tutorials",
      known: false,
    });
  });

  it("deduplicates exact repeats in authored order", () => {
    expect(
      resolvePageTags(["tutorials", "type-tutorial", "tutorials", "type-tutorial"], vocabulary, "warn"),
    ).toEqual(["tutorials", "type-tutorial"]);
  });
});

describe("paths and ordering", () => {
  it("uses the ID verbatim as the URL segment", () => {
    expect(tagPagePath("type-guide", "en", "en")).toBe("/docs/tags/type-guide");
    expect(tagPagePath("type-guide", "ja", "en")).toBe("/ja/docs/tags/type-guide");
    expect(tagIndexPath("en", "en")).toBe("/docs/tags");
    expect(tagIndexPath("ja", "en")).toBe("/ja/docs/tags");
    expect(() => tagPagePath("type:guide", "en", "en")).toThrow(/Invalid tag ID/);
  });

  it("sorts by label in the locale, with the ID as the tie-breaker", () => {
    const views = [
      { id: "b", label: "Same", href: "" },
      { id: "c", label: "Alpha", href: "" },
      { id: "a", label: "Same", href: "" },
    ];
    expect([...views].sort(compareTagViews("en")).map((v) => v.id)).toEqual(["c", "a", "b"]);
  });
});
