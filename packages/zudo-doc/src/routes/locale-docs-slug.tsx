/** @jsxRuntime automatic */
// Package route entrypoint: /[locale]/docs/[[...slug]] — package-owned
// equivalent of pages/[locale]/docs/[[...slug]].tsx (A1 #2361).
//
// Non-default-locale catch-all docs route. The dynamic `[locale]` pattern is
// injected ONCE; `paths(ctx)` enumerates one route per (non-default locale, slug)
// with the locale-first + base-EN-fallback merge — reconstructed via `loadPage(ctx.content)`.

import type { PageContext, PathsContext, StaticPropsContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { DocPageBaseProps, DocRouteProps } from "../doc-page-props/index.js";
import { getDocPageStaticProps } from "../route-context/index.js";
import { settings } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Docs" };

interface LocaleDocPageExtra {
  contentDir: string;
  isFallback: boolean;
}

export async function paths({ content }: PathsContext): Promise<
  Array<{
    params: { locale: string; slug: string[] };
    props: DocRouteProps & LocaleDocPageExtra;
  }>
> {
  const { routeCtx } = await loadPage(content);
  const result: Array<{
    params: { locale: string; slug: string[] };
    props: DocRouteProps & LocaleDocPageExtra;
  }> = [];

  for (const locale of Object.keys(settings.locales)) {
    const contentDir = routeCtx.getLocaleConfig(locale)?.dir ?? settings.docsDir;
    const source = routeCtx.resolveNavSource(locale, undefined, {
      applyDefaultLocaleOnlyFilter: true,
      keepUnlisted: true,
    });

    for (const item of routeCtx.buildDocRouteEntries({
      source,
      locale,
      routeSig: `locale-docs;${locale}`,
    })) {
      const extra: LocaleDocPageExtra = {
        contentDir: item.isFallback ? settings.docsDir : contentDir,
        isFallback: item.isFallback,
      };
      result.push({
        params: { locale, slug: item.slugParams },
        props: { ...(item.props as DocRouteProps), ...extra },
      });
    }
  }

  return result;
}

export const getStaticProps = (ctx: StaticPropsContext) => getDocPageStaticProps(ctx, settings);

type PageArgs = DocPageBaseProps &
  LocaleDocPageExtra & { params: { locale: string; slug: string[] } };

export default async function LocaleDocsPage(
  props: PageArgs,
  { content }: PageContext,
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: props.params.locale,
    isFallback: props.isFallback,
    docHistoryContentDir: props.contentDir,
  });
}
