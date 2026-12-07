/**
 * Default docs-frontmatter zod schema builder.
 *
 * Ported (and parameterized) from the `create-zudo-doc` base template's
 * `src/config/docs-schema.ts` `buildDocsSchema` export (epic
 * zudolab/zudo-doc#2651, S4 #2654).
 *
 * Unlike the template original — which read the host `settings` and
 * `tag-vocabulary` singletons directly — this package default NEVER imports
 * host singletons: governance mode and the vocabulary entries are passed in
 * as `opts`. `zudoDoc()` (#2657) calls this with the project's merged
 * governance config; a project may also override `buildDocsSchema` entirely
 * via `ZudoDocConfig.buildDocsSchema`.
 */

import { z } from "zod";
import { isRootAbsoluteSitePath } from "../config-assertions/index.js";
import type { PresetTagVocabularyEntry } from "../preset.js";
import {
  assertValidTagVocabulary,
  invalidTagIdMessage,
  isValidTagId,
  TAG_ID_PATTERN,
  unregisteredTagIdMessage,
} from "../tag-helpers/index.js";

export interface BuildDocsSchemaOptions {
  tagGovernance?: "off" | "warn" | "strict";
  /**
   * Vocabulary entries, or `false` / omitted when vocabulary metadata is
   * disabled (`tagVocabulary: false`). An array — even an empty one — is an
   * enabled vocabulary: under `"strict"` an enabled empty vocabulary permits
   * omitted/empty `tags` and rejects any nonempty tag reference.
   */
  tagVocabulary?: readonly PresetTagVocabularyEntry[] | false;
}

// ---------------------------------------------------------------------------
// Tags schema builder — ID grammar always, membership under strict.
// ---------------------------------------------------------------------------

/**
 * Build the `tags` schema. Every tag must match the tag ID grammar in every
 * governance mode (IDs are URL segments; nothing is trimmed or slugified).
 * `"strict"` with an enabled vocabulary additionally requires membership.
 *
 * Every constraint is JSON-Schema-expressible (`pattern`, `enum`, `maxItems`)
 * because the preset hands zfb `z.toJSONSchema(...)` — a zod `.refine` would
 * silently vanish from the content validation zfb actually runs.
 */
function buildTagsSchema(opts?: BuildDocsSchemaOptions) {
  const id = z.string().regex(TAG_ID_PATTERN, {
    error: (issue) => invalidTagIdMessage(String(issue.input)),
  });
  const vocabulary = opts?.tagVocabulary;
  if (opts?.tagGovernance !== "strict" || !Array.isArray(vocabulary)) {
    return z.array(id).optional();
  }
  assertValidTagVocabulary(vocabulary);
  const [first, ...rest] = vocabulary.map((entry) => entry.id);
  if (first === undefined) {
    return z
      .array(id)
      .max(0, {
        error: (issue) =>
          `Tag vocabulary is empty under strict governance, so no tags are allowed (got ${JSON.stringify(issue.input)})`,
      })
      .optional();
  }
  const member = z.enum([first, ...rest] as [string, ...string[]], {
    error: (issue) =>
      isValidTagId(issue.input)
        ? unregisteredTagIdMessage(String(issue.input))
        : invalidTagIdMessage(issue.input),
  });
  return z.array(member).optional();
}

// ---------------------------------------------------------------------------
// Schema builder — single source of truth for the default docs frontmatter
// shape.
// ---------------------------------------------------------------------------

/**
 * Build the docs frontmatter zod schema.
 *
 * Returns a single `z.object(...).passthrough()` reused for every docs
 * collection (default + per-locale + per-version + per-version-per-locale).
 * The `tags` field always validates the tag ID grammar; with
 * `opts.tagGovernance: "strict"` and an enabled `opts.tagVocabulary` it also
 * rejects IDs the vocabulary does not register.
 *
 * `.passthrough()` keeps custom frontmatter keys (e.g. `author`, `status`)
 * available downstream — the frontmatter-preview UI relies on this to
 * surface arbitrary keys without declaring each one here.
 */
export function buildDocsSchema(opts?: BuildDocsSchemaOptions) {
  return z
    .object({
      title: z.string(),
      description: z.string().optional(),
      category: z.string().optional(),
      sidebar_position: z.number().optional(),
      sidebar_label: z.string().optional(),
      sidebar_initial_expansion: z.enum(["collapsed", "expanded"]).optional(),
      tags: buildTagsSchema(opts),
      search_exclude: z.boolean().optional(),
      copy_markdown: z.boolean().optional(),
      pagination_next: z.string().nullable().optional(),
      pagination_prev: z.string().nullable().optional(),
      draft: z.boolean().optional(),
      unlisted: z.boolean().optional(),
      hide_sidebar: z.boolean().optional(),
      hide_toc: z.boolean().optional(),
      // Desktop column reservation for a doc with no eligible TOC headings.
      // Omitted inherits `reserveTocSpace` (default true). Explicit false is
      // preserved, and true overrides a project-level false.
      reserve_toc_space: z.boolean().optional(),
      wide: z.boolean().optional(),
      doc_history: z.boolean().optional(),
      standalone: z.boolean().optional(),
      slug: z.string().optional(),
      generated: z.boolean().optional(),
      // Provenance written by docSources: source id, mapping id, source-relative path.
      doc_source: z.string().optional(),
      doc_source_mapping: z.string().optional(),
      doc_source_path: z.string().optional(),
      // Home-grid card picture for a top-level category's index page, a root-absolute site path.
      cover: z
        .string()
        .refine(isRootAbsoluteSitePath, {
          message: 'cover must be a root-absolute site path such as "/img/guides.png"',
        })
        .optional(),
      // Page link-preview image (og:image / twitter:image), a root-absolute site path.
      og_image: z
        .string()
        .refine(isRootAbsoluteSitePath, {
          message: 'og_image must be a root-absolute site path such as "/img/page.png"',
        })
        .optional(),
      // Category metadata expressed as a directory index.mdx's frontmatter — the
      // frontmatter form of `_category_.json`. `category_no_page` makes the index
      // a non-linked sidebar header excluded from routes/sitemap/search;
      // `category_sort_order` sets the child sort direction. Frontmatter wins
      // over the sidecar.
      category_no_page: z.boolean().optional(),
      category_sort_order: z.enum(["asc", "desc"]).optional(),
      category_shape: z.enum(["note-tray"]).optional(),
      note_tray_dated: z.boolean().optional(),
      note_tray_sidebar: z.enum(["index", "year", "month"]).optional(),
      // zfb keeps scalar frontmatter values as strings whether quoted or not;
      // the regex below validates those strings' YYYY-MM-DD format. Quoting is
      // optional here and only aids interoperability with YAML 1.1 tooling,
      // such as js-yaml, that consumes these fields and would coerce a bare
      // date into a Date object (#3642).
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    })
    .passthrough();
}

// ---------------------------------------------------------------------------
// Inferred type — single source of truth for the default docs data shape.
// ---------------------------------------------------------------------------

/**
 * TypeScript type inferred from the default docs frontmatter zod schema.
 * A project overriding `buildDocsSchema` via `ZudoDocConfig` should derive
 * its own `DocsData` type from its own builder instead of this one.
 */
export type DocsData = z.infer<ReturnType<typeof buildDocsSchema>>;
