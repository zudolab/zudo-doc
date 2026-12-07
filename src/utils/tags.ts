// Host thin-stub over @takazudo/zudo-doc/tag-helpers (#4852).
//
// Binds the showcase's `settings.tagVocabulary` / `settings.tagGovernance` and
// the `tagVocabulary` entries from `@/config/tag-vocabulary` to the package's
// tag resolver. Tag IDs are identity; labels are presentation only.

import type { DocPageEntry } from "@takazudo/zudo-doc/doc-page-props";
import { settings } from "@/config/settings";
import { tagVocabulary } from "@/config/tag-vocabulary";
import { createTagResolver } from "@takazudo/zudo-doc/tag-helpers";

export type { ResolvedTag } from "@takazudo/zudo-doc/tag-helpers";

export interface TagInfo {
  /** Tag ID. */
  id: string;
  count: number;
  docs: { slug: string; title: string; description?: string }[];
}

/** The showcase's bound tag resolver. */
export const tags = createTagResolver({
  vocabulary: settings.tagVocabulary ? tagVocabulary : false,
  governance: settings.tagGovernance,
});

/** Validate a tag ID and report whether the vocabulary registers it. */
export function resolveTag(raw: string) {
  return tags.resolve(raw);
}

/** Validate and de-duplicate a page's tag IDs, preserving authored order. */
export function resolvePageTags(rawTags: readonly string[]): string[] {
  return tags.resolvePageTags(rawTags);
}

export function collectTags(
  entries: DocPageEntry[],
  slugFn: (entryId: string, data: { slug?: string }) => string,
): Map<string, TagInfo> {
  const tagMap = new Map<string, TagInfo>();

  for (const entry of entries) {
    const ids = tags.resolvePageTags(entry.data.tags ?? [], `the frontmatter of "${entry.id}"`);
    const slug = slugFn(entry.id, entry.data);
    for (const id of ids) {
      let info = tagMap.get(id);
      if (!info) {
        info = { id, count: 0, docs: [] };
        tagMap.set(id, info);
      }
      info.count++;
      info.docs.push({
        slug,
        title: entry.data.title,
        description: entry.data.description,
      });
    }
  }

  return tagMap;
}
