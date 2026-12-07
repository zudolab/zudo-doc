/** @jsxRuntime automatic */
import type { Child } from "@takazudo/zfb/zudo-react";

/**
 * A single resolved tag: its ID, display label and navigation href. The
 * caller resolves all three so the component has no upward dependency on
 * project routing utilities or the tag vocabulary.
 */
export interface ResolvedTag {
  /** Stable tag ID (e.g. `"type-guide"`) — the component key. */
  id: string;
  /** Display label resolved for the page locale (e.g. `"Guide"`). */
  label: string;
  /** Pre-computed href for the tag page. */
  href: string;
}

/**
 * Controls vertical spacing: matches the `placement` prop on the
 * legacy `doc-tags` component.
 *
 * - `"after-title"` — tight top margin, bottom margin to separate from
 *   the body (`mt-0 mb-vsp-md`).
 * - `"before-footer"` — extra top space, no bottom margin
 *   (`mt-vsp-xl mb-0`).
 */
export type TagPlacement = "after-title" | "before-footer";

export interface DocTagsProps {
  /**
   * Resolved tags with pre-computed hrefs. Pass an empty array (or
   * omit) to suppress rendering — mirrors the legacy
   * `resolvedTags.length > 0` guard.
   */
  tags?: ResolvedTag[];
  /**
   * Placement context — controls the outer container spacing class.
   */
  placement: TagPlacement;
  /**
   * Label shown before the tag list (e.g. `"Tags:"`). Pass the
   * i18n-resolved `t("doc.tags", locale)` string from upstream.
   * Defaults to `"Tags"`.
   */
  tagsLabel?: string;
  /**
   * Used in each tag's `aria-label` (`"Tagged with: <label>"`). Defaults
   * to `"Tagged with"`.
   */
  taggedWithLabel?: string;
}

export const DEFAULT_TAGS_LABEL = "Tags";
export const DEFAULT_TAGGED_WITH_LABEL = "Tagged with";

/**
 * Page-level tag chips — JSX port of `src/components/doc-tags`
 * (page-variant rendering from `src/components/tag-nav`).
 *
 * Returns `null` when the `tags` array is empty, matching the original
 * `resolvedTags.length > 0` guard.
 *
 * The pointed-chip shape is reproduced verbatim from the page-variant
 * branch of `tag-nav` using the same `clip-path` values.
 */
export function DocTags(props: DocTagsProps): Child {
  const {
    tags = [],
    placement,
    tagsLabel = DEFAULT_TAGS_LABEL,
    taggedWithLabel = DEFAULT_TAGGED_WITH_LABEL,
  } = props;

  if (tags.length === 0) return null;

  const spacingClass =
    placement === "after-title" ? "mt-0 mb-vsp-md" : "mt-vsp-xl mb-0";

  return (
    <div class={spacingClass}>
      <div class="flex flex-wrap items-center gap-x-hsp-xs gap-y-vsp-xs">
        <span class="text-caption text-muted">{tagsLabel}:</span>
        {tags.map(({ id, label, href }) => (
          <a
            key={id}
            href={href}
            aria-label={`${taggedWithLabel}: ${label}`}
            data-zd-tag-chip
            class="group relative inline-flex no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span
              data-zd-tag-chip-outline
              class="absolute inset-0 bg-muted group-hover:bg-fg"
              style="clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)"
            />
            <span
              data-zd-tag-chip-label
              class="relative inline-flex items-center text-caption text-fg bg-bg pl-hsp-sm pr-hsp-lg py-vsp-2xs group-hover:text-bg group-hover:bg-fg"
              style="clip-path: polygon(1px 1px, calc(100% - 13px) 1px, calc(100% - 1px) 50%, calc(100% - 13px) calc(100% - 1px), 1px calc(100% - 1px))"
            >
              <span aria-hidden="true">#</span>{label}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
