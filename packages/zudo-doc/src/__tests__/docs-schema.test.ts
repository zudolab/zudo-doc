import { describe, it, expect } from "vitest";
import { buildDocsSchema } from "../docs-schema/index.js";
import type { PresetTagVocabularyEntry } from "../preset.js";

const vocabulary: PresetTagVocabularyEntry[] = [
  { id: "type:guide", label: "Guide", group: "type" },
  { id: "topic:ai" },
];

// @ts-expect-error canonical vocabulary entries do not accept migration aliases
const aliasEntry: PresetTagVocabularyEntry = { id: "type:guide", aliases: ["guide"] };
// @ts-expect-error canonical vocabulary entries do not accept deprecation state
const deprecatedEntry: PresetTagVocabularyEntry = { id: "old", deprecated: true };
void aliasEntry;
void deprecatedEntry;

describe("buildDocsSchema", () => {
  it("requires title and allows a bare minimal frontmatter", () => {
    const schema = buildDocsSchema();
    expect(schema.safeParse({ title: "Hello" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
  });

  it("passes through custom/unknown frontmatter keys", () => {
    const schema = buildDocsSchema();
    const result = schema.safeParse({ title: "Hello", author: "someone", status: "wip" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toMatchObject({ author: "someone", status: "wip" });
    }
  });

  it("accepts every documented optional field with a representative value", () => {
    const schema = buildDocsSchema();
    const fixture = {
      title: "Hello",
      description: "A description.",
      category: "guides",
      sidebar_position: 1,
      sidebar_label: "Hello",
      tags: ["anything"],
      search_exclude: true,
      copy_markdown: true,
      pagination_next: "/docs/next",
      pagination_prev: null,
      draft: false,
      unlisted: false,
      hide_sidebar: false,
      hide_toc: false,
      reserve_toc_space: false,
      wide: false,
      doc_history: true,
      standalone: false,
      slug: "custom-slug",
      generated: false,
      category_no_page: true,
      category_sort_order: "asc" as const,
      category_shape: "note-tray" as const,
      note_tray_dated: true,
      note_tray_sidebar: "month" as const,
      date: "2026-08-22",
      updated: "2026-08-23",
    };
    expect(schema.safeParse(fixture).success).toBe(true);
  });

  it("preserves reserve_toc_space in both directions and rejects non-booleans", () => {
    const schema = buildDocsSchema();
    expect(schema.parse({ title: "Hello" }).reserve_toc_space).toBeUndefined();
    expect(schema.parse({ title: "Hello", reserve_toc_space: false }).reserve_toc_space).toBe(false);
    expect(schema.parse({ title: "Hello", reserve_toc_space: true }).reserve_toc_space).toBe(true);
    for (const reserve_toc_space of ["false", "true", 0, null]) {
      expect(schema.safeParse({ title: "Hello", reserve_toc_space }).success).toBe(false);
    }
  });

  it("preserves inheritance and rejects coerced Copy Markdown values", () => {
    const schema = buildDocsSchema();
    expect(schema.parse({ title: "Hello" }).copy_markdown).toBeUndefined();
    expect(schema.parse({ title: "Hello", copy_markdown: false }).copy_markdown).toBe(false);
    for (const copy_markdown of ["true", 0, null]) {
      expect(schema.safeParse({ title: "Hello", copy_markdown }).success).toBe(false);
    }
  });

  it("accepts a root-absolute og_image and rejects other values", () => {
    const schema = buildDocsSchema();
    expect(schema.safeParse({ title: "T", og_image: "/img/page.png" }).success).toBe(true);
    for (const og_image of ["https://example.com/a.png", "img/a.png", "//cdn/a.png", 1]) {
      expect(schema.safeParse({ title: "T", og_image }).success).toBe(false);
    }
  });

  it("rejects an invalid category_sort_order value", () => {
    const schema = buildDocsSchema();
    const result = schema.safeParse({ title: "Hello", category_sort_order: "random" });
    expect(result.success).toBe(false);
  });

  it("rejects date strings that are not YYYY-MM-DD", () => {
    const schema = buildDocsSchema();
    expect(schema.safeParse({ title: "Hello", date: "2026-8-22" }).success).toBe(false);
    expect(schema.safeParse({ title: "Hello", updated: "August 22, 2026" }).success).toBe(false);
  });

  describe("tags governance", () => {
    it("accepts any string tags when opts is omitted (governance off)", () => {
      const schema = buildDocsSchema();
      expect(
        schema.safeParse({ title: "Hello", tags: ["not-in-any-vocabulary"] }).success,
      ).toBe(true);
    });

    it("accepts any string tags when tagGovernance is 'warn' (vocabulary consulted, not enforced)", () => {
      const schema = buildDocsSchema({ tagGovernance: "warn", tagVocabulary: vocabulary });
      expect(
        schema.safeParse({ title: "Hello", tags: ["not-in-any-vocabulary"] }).success,
      ).toBe(true);
    });

    it("restricts to exact canonical ids when tagGovernance is 'strict'", () => {
      const schema = buildDocsSchema({ tagGovernance: "strict", tagVocabulary: vocabulary });
      expect(schema.safeParse({ title: "Hello", tags: ["type:guide"] }).success).toBe(true);
      expect(schema.safeParse({ title: "Hello", tags: ["topic:ai"] }).success).toBe(true);
      expect(schema.safeParse({ title: "Hello", tags: ["guide"] }).success).toBe(false);
      expect(schema.safeParse({ title: "Hello", tags: ["unknown-tag"] }).success).toBe(false);
    });

    it("falls back to permissive when tagGovernance is 'strict' but tagVocabulary is empty/absent", () => {
      const strictNoVocab = buildDocsSchema({ tagGovernance: "strict" });
      expect(
        strictNoVocab.safeParse({ title: "Hello", tags: ["anything-goes"] }).success,
      ).toBe(true);

      const strictEmptyVocab = buildDocsSchema({ tagGovernance: "strict", tagVocabulary: [] });
      expect(
        strictEmptyVocab.safeParse({ title: "Hello", tags: ["anything-goes"] }).success,
      ).toBe(true);
    });
  });

  // Formerly also parity-checked against the `create-zudo-doc` base
  // template's `docs-schema.ts` (#2654's port source). That template file
  // was deleted by the minimal-scaffold cutover (epic #2651, Wave 6
  // #2660) — this module is now the sole source of truth for the schema
  // field list, so a template-comparison test no longer has anything
  // meaningful to compare against (found stale during the #2667
  // final-confirm gate — see the same note in i18n-defaults.test.ts for why
  // no earlier wave caught this). The behavioral tests above already cover
  // every documented field via "accepts every documented optional field
  // with a representative value".
});


it("validates the optional author disclosure mode", () => {
  const schema = buildDocsSchema();
  for (const sidebar_initial_expansion of ["collapsed", "expanded"]) {
    expect(schema.safeParse({ title: "Hello", sidebar_initial_expansion }).success).toBe(true);
  }
  expect(schema.safeParse({ title: "Hello", sidebar_initial_expansion: "closed" }).success).toBe(false);
});
