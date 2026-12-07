// tag-map — the one per-locale tag aggregation shared by the tag pages and the
// footer taglist (#4852), so every tag surface agrees on membership and counts.
//
// Data path (unchanged from the former tag-pages implementation):
//   - Default locale: the "docs" collection, filtered unlisted/draft/
//     category_no_page before tag collection.
//   - Non-default locale: locale-first merge with base fallback — draft-filtered
//     inputs, unlisted dropped by the merge default, category_no_page filtered
//     AFTER the merge so a locale override carrying the flag first wins the
//     merge (suppressing the base doc).
//
// The map holds IDs, counts and docs only. Labels are resolved at render time
// from the route context's tag resolver, so a memoized map can never carry a
// stale label or translation.

import type { DocPageEntry } from "../doc-page-props/index.js";
import type { TagInfo } from "../factory-context/index.js";
import { mergeLocaleDocs } from "../locale-merge/index.js";
import { memoizeDerived } from "../nav-source-cache/index.js";
import { toRouteSlug } from "../slug/index.js";
import type { TagResolver } from "../tag-helpers/index.js";

/** Context subset the per-locale tag aggregation reads. */
export interface TagMapContext {
  defaultLocale: string;
  stableDocs(collectionName: string): DocPageEntry[];
  isDefaultLocaleOnlyPath(path: string): boolean;
  /** The bound resolver; part of the cache key so a new vocabulary or
   *  governance mode re-runs `collectTags`' validation. */
  tags: TagResolver;
  collectTags(
    entries: DocPageEntry[],
    slugFn: (entryId: string, data: { slug?: string }) => string,
  ): Map<string, TagInfo>;
}

/** Build the memoized `locale → (tag ID → TagInfo)` aggregation. */
export function createTagMapForLocale(
  ctx: TagMapContext,
): (locale: string) => Map<string, TagInfo> {
  const slugFn = (id: string, data: { slug?: string }) => data.slug ?? toRouteSlug(id);
  return function collectTagMapForLocale(locale: string): Map<string, TagInfo> {
    const baseDocs = ctx.stableDocs("docs");
    if (locale === ctx.defaultLocale) {
      return memoizeDerived([baseDocs, ctx.tags], "tagMap;default", () =>
        ctx.collectTags(
          baseDocs.filter(
            (doc) => !doc.data.unlisted && !doc.data.draft && !doc.data.category_no_page,
          ),
          slugFn,
        ),
      );
    }
    const localeDocs = ctx.stableDocs(`docs-${locale}`);
    return memoizeDerived([baseDocs, localeDocs, ctx.tags], `tagMap;${locale}`, () => {
      const { docs } = mergeLocaleDocs({
        baseDocs: baseDocs.filter((d) => !d.data.draft),
        localeDocs: localeDocs.filter((d) => !d.data.draft),
        applyDefaultLocaleOnlyFilter: true,
        isDefaultLocaleOnlyPath: ctx.isDefaultLocaleOnlyPath,
      });
      return ctx.collectTags(
        docs.filter((d) => !d.data.category_no_page),
        slugFn,
      );
    });
  };
}
