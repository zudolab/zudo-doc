import { describe, it, expect, beforeAll } from "vitest";
import { resolveTag, resolvePageTags, tags } from "../tags";
import { settings } from "@/config/settings";

// Guard: these tests rely on the showcase shipping `tagVocabulary: true`
// with a non-strict, non-"off" governance mode (unknown IDs allowed).
beforeAll(() => {
  expect(settings.tagVocabulary).toBe(true);
  expect(settings.tagGovernance).toBe("warn");
});

describe("resolveTag", () => {
  it("treats a retired alias as unknown when the host does not declare it", () => {
    expect(resolveTag("tutorials")).toEqual({
      canonical: "tutorials",
      known: false,
    });
  });

  it("passes through a canonical id unchanged", () => {
    expect(resolveTag("type-tutorial")).toEqual({
      canonical: "type-tutorial",
      known: true,
    });
  });

  it("passes through an unknown tag with known: false", () => {
    expect(resolveTag("this-tag-does-not-exist")).toEqual({
      canonical: "this-tag-does-not-exist",
      known: false,
    });
  });
});

describe("tag ID grammar", () => {
  it("rejects colon IDs and other invalid IDs instead of normalizing them", () => {
    expect(() => resolveTag("type:tutorial")).toThrow(/Invalid tag ID "type:tutorial"/);
    expect(() => resolveTag("Type-Tutorial")).toThrow(/Invalid tag ID/);
    expect(() => resolveTag("")).toThrow(/Invalid tag ID/);
    expect(() => resolvePageTags(["ai", " ai"])).toThrow(/Invalid tag ID/);
  });
});

describe("showcase labels", () => {
  it("resolves English and Japanese labels for the same type-guide identity", () => {
    expect(tags.label("type-guide", "en")).toBe("Guide");
    expect(tags.label("type-guide", "ja")).toBe("ガイド");
    expect(tags.label("type-guide")).toBe("Guide");
    // No ja label override → base label; unregistered → the ID.
    expect(tags.label("seo", "ja")).toBe("SEO");
    expect(tags.label("not-registered", "ja")).toBe("not-registered");
  });
});

describe("resolvePageTags", () => {
  it("preserves canonical ids and deduplicates exact repeats", () => {
    expect(resolvePageTags(["type-tutorial", "type-tutorial", "ai"])).toEqual([
      "type-tutorial",
      "ai",
    ]);
  });

  it("preserves retired ids as unknown strings instead of rewriting or dropping", () => {
    expect(resolvePageTags(["tutorials", "type-tutorial"])).toEqual([
      "tutorials",
      "type-tutorial",
    ]);
  });
});
