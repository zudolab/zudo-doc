/** @jsxRuntime automatic */
// doc-tags-area — factory for the locale-aware DocTags area wrapper
// (epic #2344, S7).
//
// The host's `pages/lib/_doc-tags-area.tsx` previously read
// `settings.docTags`, `defaultLocale`, and called `resolvePageTags`
// (which itself read `settings.tagVocabulary/tagGovernance` at module scope).
// This factory receives all these as injected dependencies.

import type { Child } from "@takazudo/zfb/zudo-react";
import { DocTags } from "../metainfo/index.js";
import type { TagGovernanceMode, Settings } from "../settings.js";
import type { ChromeContext } from "../factory-context/index.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";

/** Settings subset read by the DocTagsArea factory. */
export interface DocTagsAreaSettings {
  docTags: boolean;
  tagVocabulary: boolean;
  tagGovernance: TagGovernanceMode;
}

export interface DocTagsAreaProps {
  /** Page slug, e.g. "guides/sidebar". */
  slug: string;
  /** Active locale string, e.g. "en", "ja". */
  locale: string;
  /** Tag IDs from the page frontmatter (entry.data.tags). */
  tags: readonly string[] | undefined;
}

/**
 * Create a `DocTagsArea` component from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 *
 * Reads `settings`/`t` and the bound tag resolver off the context: chips keep
 * authored order, use the tag ID as key/URL segment and the locale label as
 * visible and accessible text.
 */
export function createDocTagsArea<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: DocTagsAreaProps) => Child {
  assertChromeContext(ctx, "createDocTagsArea");
  const settings = ctx.settings as unknown as DocTagsAreaSettings;
  const t = ctx.t;

  function DocTagsArea({ slug, locale, tags }: DocTagsAreaProps): Child {
    if (!settings.docTags) return null;

    const ids = ctx.tags.resolvePageTags(tags ?? [], `the frontmatter of "${slug}"`);
    if (ids.length === 0) return null;

    const resolvedTags = ids.map((id) => ctx.tagView(id, locale));

    return (
      <DocTags
        placement="after-title"
        tags={resolvedTags}
        tagsLabel={t("doc.tags", locale)}
        taggedWithLabel={t("doc.taggedWith", locale)}
      />
    );
  }

  return DocTagsArea;
}
