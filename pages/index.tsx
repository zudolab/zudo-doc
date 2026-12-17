/** @jsxRuntime automatic */
// Page module for the site index route.
//
// Default-locale (EN) site index. Static route — no paths() export needed.
// Hands the resolved locale to the shared `prepareHomeData` factory (#2519)
// — which now owns the nav-tree / tag-count data-prep sequence — and passes
// the result to the shared HomePageView body (epic #2499, S4 #2503).
//
// Data flow:
//   loadPage(ctx.content)     route context + chrome for the request's content view
//   → prepareHomeData()       nav tree, category order, tag count
//   → HomePageView            renders hero + SiteTreeNav grid + tag section
//
// Thin consumer of `HomePageView` (S3 #2502) and `prepareHomeData` (#2519):
// this file's only job is resolving the default locale and threading the
// showcase-specific `extras` — mirroring the package route's shape
// (`packages/zudo-doc/src/routes/index.tsx`). The `@Takazudo` brand link is
// showcase-specific (#1453) and is threaded via the `extras` prop rather than
// baked into the shared hero.

import { prepareHomeData } from "@takazudo/zudo-doc/home-page";
import type { PageContext } from "@takazudo/zfb/content";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { loadPage } from "./lib/_chrome";

export const frontmatter = { title: "Home" };

export default async function IndexPage(
  _props: unknown,
  { content }: PageContext,
): Promise<JSX.Element> {
  const {
    routeCtx,
    chrome: { HomePageView },
  } = await loadPage(content);
  const locale = routeCtx.defaultLocale;

  const { tree, categoryIcons, categoryOrder, tagCount, tags } = prepareHomeData(routeCtx, locale);

  return (
    <HomePageView
      locale={locale}
      tree={tree}
      {...(categoryIcons ? { categoryIcons } : {})}
      categoryOrder={categoryOrder}
      initiallyCollapsedCategorySlugs={["changelog"]}
      tagCount={tagCount}
      tags={tags}
      // Showcase opts into the wide layout so the category grid fills the
      // viewport (better readability for the multi-column sitemap). Downstream
      // projects keep the narrower default unless they pass `wide` too.
      wide={true}
      // Overrides the default overview link (issue #3012) so the hero reads
      // "Introduction / GitHub / @Takazudo" instead of "Overview / GitHub".
      heroLink={{ path: "/docs/getting-started/introduction/", labelKey: "nav.introduction" }}
      extras={
        // @Takazudo link — established in #1453 (project-specific brand
        // link). Kept out of the shared hero (package HomePageView), threaded
        // here through the extras seam instead. HomePageView renders `extras`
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
