/** @jsxRuntime automatic */
// Page module for the locale-prefixed site index route.
//
// Non-default-locale site index. paths() emits one route per locale defined
// in settings.locales (never the default locale — that is handled by
// pages/index.tsx, because the default locale is served unprefixed).
//
// paths() contract:
//   params: { locale: string }   — e.g. "ja"
//   props:  { locale }           — resolved locale passed to component
//
// Data flow (inside component):
//   loadPage(ctx.content)     route context + chrome for the request's content view
//   → prepareHomeData()       nav tree, category order, tag count
//   → HomePageView            renders hero + SiteTreeNav grid + tag section
//
// Thin consumer of `HomePageView` (S3 #2502) and `prepareHomeData` (#2519):
// this file's only job is `paths()` (a locale-routing concern) and threading
// the showcase-specific `extras` — mirroring the package route's shape
// (`packages/zudo-doc/src/routes/locale-index.tsx`). The locale-specific data
// prep — `resolveNavSource` with the locale-home filter options,
// `loadCategoryMeta`, and the locale-config guard — now lives in
// `prepareHomeData`. The `@Takazudo` brand link is showcase-specific (#1453)
// and is threaded via the `extras` prop rather than baked into the shared
// hero.

import { settings } from "@/config/settings";
import { prepareHomeData } from "@takazudo/zudo-doc/home-page";
import type { PageContext } from "@takazudo/zfb/content";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { loadPage } from "../lib/_chrome";

export const frontmatter = { title: "Home" };

// ---------------------------------------------------------------------------
// paths()
// ---------------------------------------------------------------------------

/** Emit one route per non-default locale. */
export function paths(): Array<{
  params: { locale: string };
  props: { locale: string };
}> {
  return Object.keys(settings.locales).map((locale) => ({
    params: { locale },
    props: { locale },
  }));
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

interface PageArgs {
  params: { locale: string };
  props: { locale: string };
}

export default async function LocaleIndexPage(
  { params }: PageArgs,
  { content }: PageContext,
): Promise<JSX.Element> {
  const {
    routeCtx,
    chrome: { HomePageView },
  } = await loadPage(content);
  const locale = params.locale;

  const { tree, categoryIcons, categoryOrder, tagCount, tags } = prepareHomeData(routeCtx, locale);

  return (
    <HomePageView
      locale={locale}
      tree={tree}
      {...(categoryIcons ? { categoryIcons } : {})}
      categoryOrder={categoryOrder}
      tagCount={tagCount}
      tags={tags}
      // Showcase opts into the wide layout (mirrors pages/index.tsx) so the
      // locale-prefixed home page also fills the viewport.
      wide={true}
      // Overrides the default overview link (issue #3012) — identical to
      // pages/index.tsx; the view applies the `/ja`-style prefix internally.
      heroLink={{ path: "/docs/getting-started/introduction/", labelKey: "nav.introduction" }}
      extras={
        // @Takazudo link — ported from pages/index.tsx (refs #1453).
        // Kept out of the shared hero (package HomePageView), threaded here
        // through the extras seam instead. HomePageView renders `extras`
        // INLINE at the end of the links row (`/`-separated), not as a
        // standalone line after it (#3012).
        <a
          href="https://x.com/Takazudo"
          class="text-fg underline hover:text-accent"
          target="_blank"
          rel="noopener noreferrer"
        >
          @Takazudo
        </a>
      }
    />
  );
}
