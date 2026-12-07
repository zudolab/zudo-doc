/** @jsxRuntime automatic */
// doc-pager — factory for the shared prev/next pager <nav> (epic #2344, S7).
//
// The host's `pages/lib/_doc-pager.tsx` previously read the `t` function
// from `@/config/i18n` at module scope. This factory receives `t` as an
// injected dependency so the logic lives in the package while the host stub
// keeps the singleton imports.

import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { ChevronLeft, ChevronRight, Signpost } from "../icons/index.js";
import { crossSectionCue } from "../section-cue/decision.js";
import { sectionCueAttrs, sectionCueElementId } from "../section-cue/dom.js";
import type { SectionCue } from "../section-cue/types.js";
import type { ChromeContext } from "../factory-context/index.js";
import type { Settings } from "../settings.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";
import { deriveDateFormats } from "../chrome/derive.js";
import { formatDate } from "../format-date/index.js";

// NavNode is a superset; we only need the fields the pager uses.
interface PagerNode {
  slug?: string;
  href?: string;
  label: string;
  shape?: "note-tray";
  noteTrayDated?: boolean;
  noteTraySidebar?: "index" | "year" | "month";
  date?: string;
  updated?: string;
  rank?: number;
}

export interface DocPagerProps {
  /** Previous page node (null = no previous page → renders placeholder). */
  prev: PagerNode | null;
  /** Next page node (null = no next page → renders placeholder). */
  next: PagerNode | null;
  /** Active locale for translated "Previous" / "Next" labels. */
  locale: string;
  /**
   * Canonical slug of the page that owns the pager. Optional so existing
   * callers keep the plain pager. The cue uses this page's section and the
   * resolved prev/next document, including an explicit pagination override.
   */
  currentSlug?: string;
}

/**
 * Create a `DocPager` component from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 * Reads only the `t` translator off the context.
 */
export function createDocPager<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: DocPagerProps) => JSX.Element {
  assertChromeContext(ctx, "createDocPager");
  const t = ctx.t;
  const dateFormatsFor = deriveDateFormats(ctx);

  /**
   * Prev/next pagination nav shared by all four doc-route page components.
   *
   * Renders a two-column grid: prev card on the left, next card on the right.
   * When a node is absent its slot is filled with an empty `<div>` to maintain
   * the two-column layout. Placement: immediately after MDX content, before
   * `DocHistoryArea` (Astro reference order — content → pager → utilities,
   * per #1535).
   */
  function cueFor(node: PagerNode | null, currentSlug: string | undefined, locale: string): SectionCue | undefined {
    if (!currentSlug?.trim() || !node?.slug) return undefined;
    return crossSectionCue({
      currentSection: ctx.getNavSectionForSlug(currentSlug),
      destinationSlug: node.slug,
      headerNav: ctx.settings.headerNav,
      sectionFor: (slug) => ctx.getNavSectionForSlug(slug),
      t: (key, loc) => ctx.t(key, loc),
      locale,
    });
  }

  function PagerLink({
    node,
    cue,
    locale,
    side,
  }: {
    node: PagerNode;
    cue: SectionCue | undefined;
    locale: string;
    side: "prev" | "next";
  }): JSX.Element {
    const id = sectionCueElementId(`pager-${side}`, node.slug ?? node.href ?? node.label);
    const link = (
      <a
        href={node.href}
        class={`group block w-full border border-muted rounded-lg p-hsp-lg hover:border-accent${side === "next" ? " text-right" : ""}`}
        {...sectionCueAttrs(cue, id)}
      >
        <div class={`flex items-center gap-hsp-xs text-caption text-muted mb-vsp-2xs group-hover:text-accent group-focus-visible:text-accent${side === "next" ? " justify-end" : ""}`}>
          {side === "prev" ? <ChevronLeft class="h-[1.125rem] w-[1.125rem]" /> : null}
          <span class="no-underline">{t(side === "prev" ? "nav.previous" : "nav.next", locale)}</span>
          {side === "next" ? <ChevronRight class="h-[1.125rem] w-[1.125rem]" /> : null}
        </div>
        <p class="text-small font-semibold text-fg group-hover:text-accent group-hover:underline group-focus-visible:text-accent group-focus-visible:underline">
          {node.label}
          {cue ? <Signpost /> : null}
        </p>
        {node.date && (
          <p class="text-caption text-muted">
            {formatDate(node.date, locale, dateFormatsFor(locale).full)}
          </p>
        )}
      </a>
    );
    if (!cue) return link;
    return (
      <div class="zd-section-cue-card">
        {link}
        <span id={id} class="zd-section-cue-desc">{cue.description}</span>
      </div>
    );
  }

  function DocPager({ prev, next, locale, currentSlug }: DocPagerProps): JSX.Element {
    return (
      <nav class="mt-vsp-2xl grid grid-cols-2 gap-hsp-xl" data-doc-pager>
        {prev ? <PagerLink node={prev} cue={cueFor(prev, currentSlug, locale)} locale={locale} side="prev" /> : <div />}
        {next ? <PagerLink node={next} cue={cueFor(next, currentSlug, locale)} locale={locale} side="next" /> : <div />}
      </nav>
    );
  }

  return DocPager;
}
