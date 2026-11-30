/** @jsxRuntime automatic */
// footer-with-defaults — factory for the locale-aware Footer wrapper
// (epic #2344, S5).
//
// The host's `pages/lib/_footer-with-defaults.tsx` previously imported
// host singletons (`@/config/settings`, `@/config/i18n`, `@/config/tag-vocabulary`,
// `@/utils/base`, `@/utils/tags`, `@takazudo/zudo-doc/slug`). This factory receives those
// as arguments so the logic lives in the package while the host stub keeps
// the singleton imports.

import type { Child } from "@takazudo/zfb/zudo-react";
import { Footer } from "../footer/index.js";
import type { FooterLinkColumn, FooterTagColumn, FooterTagItem } from "../footer/index.js";
import type { ChromeContext } from "../factory-context/index.js";
import type { Settings } from "../settings.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";
import { compareTagViews } from "../tag-helpers/index.js";
import { createTagMapForLocale } from "../tag-map/index.js";

/** The `settings.footer` subset the factory reads. */
export interface FooterConfig {
  links: Array<{
    title: string;
    locales?: Record<string, { title: string } | undefined>;
    items: Array<{
      label: string;
      href: string;
      locales?: Record<string, { label: string } | undefined>;
    }>;
  }>;
  copyright?: string;
  taglist?: {
    enabled?: boolean;
    groupBy?: "flat" | "group";
    title?: string;
    groupTitles?: Record<string, string>;
    locales?: Record<string, { title?: string; groupTitles?: Record<string, string> } | undefined>;
  };
}

/** Settings subset read by {@link createFooterWithDefaults}. */
export interface FooterWithDefaultsSettings {
  footer?: FooterConfig | false | null;
}

/**
 * Create a `FooterWithDefaults` component from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 *
 * Derives its old deps bag from the context: `settings`/`defaultLocale` and the
 * `isExternal`/`resolveHref` URL helpers read directly. Tag columns use the
 * same per-locale tag map as the tag pages and the bound tag resolver for
 * labels, groups and hrefs (#4852).
 */
export function createFooterWithDefaults<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: { lang?: string }) => Child {
  assertChromeContext(ctx, "createFooterWithDefaults");
  const settings = ctx.settings as unknown as FooterWithDefaultsSettings;
  const defaultLocale = ctx.defaultLocale;
  const isExternal = ctx.isExternal;
  const resolveHref = ctx.resolveHref;
  const tags = ctx.tags;
  const collectTagMapForLocale = createTagMapForLocale(ctx);

  /**
   * Prefix an internal href with the locale path for non-default locales,
   * then apply the configured base prefix. External hrefs pass through.
   */
  function localizeHref(href: string, lang: string): string {
    if (isExternal(href)) return href;
    if (lang !== defaultLocale) {
      const path = href.startsWith("/") ? href : `/${href}`;
      return resolveHref(`/${lang}${path}`);
    }
    return resolveHref(href);
  }

  /**
   * Locale-aware Footer wrapper.
   *
   * Reads settings.footer and assembles the linkColumns / tagColumns /
   * copyright props expected by the presentational `<Footer>` shell.
   */
  function FooterWithDefaults({
    lang = defaultLocale,
  }: {
    lang?: string;
  }): Child {
    const footer = settings.footer;

    const persistKey = `footer-${lang}`;

    if (!footer) {
      return <Footer persistKey={persistKey} />;
    }

    const { links, copyright, taglist } = footer;

    // ── Link columns ────────────────────────────────────────────────────────

    const linkColumns: FooterLinkColumn[] = links.map((column) => ({
      title: (column.locales as Record<string, { title: string }> | undefined)?.[lang]?.title ?? column.title,
      items: column.items.map((item) => ({
        label: (item.locales as Record<string, { label: string }> | undefined)?.[lang]?.label ?? item.label,
        href: localizeHref(item.href, lang),
        isExternal: isExternal(item.href),
      })),
    }));

    // ── Tag columns (optional) ───────────────────────────────────────────────

    let tagColumns: FooterTagColumn[] = [];

    if (taglist?.enabled) {
      // Every tag of the locale as view data, sorted by localized label with
      // the ID as tie-breaker. Identity (grouping, keys) stays on the ID.
      const allTags: FooterTagItem[] = [...collectTagMapForLocale(lang).values()]
        .map(({ id, count }) => ({ ...ctx.tagView(id, lang), count }))
        .sort(compareTagViews(lang));

      // Grouping needs vocabulary metadata, not enforcement: governance "off"
      // still groups when the vocabulary is enabled.
      const requestedGroupBy = taglist.groupBy ?? "group";
      const effectiveGroupBy = tags.vocabularyEnabled ? requestedGroupBy : "flat";

      const localeOverrides = (taglist.locales as Record<string, { title?: string; groupTitles?: Record<string, string> }> | undefined)?.[lang];
      const groupTitles: Record<string, string> = {
        ...taglist.groupTitles,
        ...localeOverrides?.groupTitles,
      };
      const flatTitle = localeOverrides?.title ?? taglist.title ?? "Tags";

      if (effectiveGroupBy === "flat") {
        if (allTags.length > 0) {
          tagColumns = [{ group: "__flat__", title: flatTitle, tags: allTags }];
        }
      } else {
        // Grouped mode: one column per explicit vocabulary group, in
        // declaration order. The group is never parsed from the ID.
        const groupOrder: string[] = [];
        for (const entry of tags.entries()) {
          if (entry.group && !groupOrder.includes(entry.group)) groupOrder.push(entry.group);
        }

        const buckets = new Map<string, FooterTagItem[]>();
        for (const group of groupOrder) buckets.set(group, []);
        const ungrouped: FooterTagItem[] = [];

        for (const item of allTags) {
          const group = tags.group(item.id);
          const bucket = group === undefined ? undefined : buckets.get(group);
          if (bucket) bucket.push(item);
          else ungrouped.push(item);
        }

        tagColumns = groupOrder
          .filter((g) => (buckets.get(g)?.length ?? 0) > 0)
          .map((g) => ({
            group: g,
            title: groupTitles[g] ?? g.charAt(0).toUpperCase() + g.slice(1),
            tags: buckets.get(g)!,
          }));

        if (ungrouped.length > 0) {
          tagColumns.push({ group: "__flat__", title: flatTitle, tags: ungrouped });
        }
      }
    }

    return (
      <Footer
        linkColumns={linkColumns}
        tagColumns={tagColumns}
        copyright={copyright}
        persistKey={persistKey}
      />
    );
  }

  return FooterWithDefaults;
}
