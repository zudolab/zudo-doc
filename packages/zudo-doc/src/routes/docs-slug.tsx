/** @jsxRuntime automatic */
// Package route entrypoint: /docs/[[...slug]] — package-owned equivalent of
// pages/docs/[[...slug]].tsx (epic Package-First Finale #2356, A1 #2361).
//
// Default-locale (EN) catch-all docs route. `paths(ctx)` enumerates every page in
// the "docs" collection plus auto-generated category index pages — the
// load-bearing route-injection seam, reconstructed entirely from the package
// factories via `_chrome`'s `loadPage(ctx.content)` (no `@/` imports);
// `getStaticProps` prepares the entry's document. Rendering is via the package
// `renderDocPage` chrome. Dormant unless `settings.packageOwnedRoutes`
// is on; even then dropped if the user keeps a `pages/docs/[[...slug]].tsx`
// stub (Decision 6).

import type { PageContext, PathsContext, StaticPropsContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { DocPageBaseProps, DocRouteProps } from "../doc-page-props/index.js";
import { getDocPageStaticProps } from "../route-context/index.js";
import { settings, defaultLocale } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Docs" };

export async function paths({
  content,
}: PathsContext): Promise<Array<{ params: { slug: string[] }; props: DocRouteProps }>> {
  const { routeCtx } = await loadPage(content);
  const locale = defaultLocale;
  const source = routeCtx.resolveNavSource(locale, undefined);
  return routeCtx
    .buildDocRouteEntries({ source, locale, routeSig: `docs;${locale}` })
    .map((item) => ({
      params: { slug: item.slugParams },
      props: item.props as DocRouteProps,
    }));
}

export const getStaticProps = (ctx: StaticPropsContext) => getDocPageStaticProps(ctx, settings);

type PageArgs = DocPageBaseProps & { params: { slug: string[] } };

export default async function DocsPage(props: PageArgs, { content }: PageContext): Promise<Child> {
  const { chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: defaultLocale,
    docHistoryContentDir: settings.docsDir,
  });
}
