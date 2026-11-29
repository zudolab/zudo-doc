/** @jsxRuntime automatic */
// Self-contained doc-route stub (#2653 Decision 4 correction; locked form
// #2660) — retained as the showcase's explicit host-owned route; zfb 2.13.1
// also serves the injected dynamic route in dev. Non-default-locale catch-all: `paths()` emits one
// route per (non-default locale, slug) with the locale-first + base-EN-
// fallback merge.
//
// Same three sanctioned package entrypoints as the default-locale stub, plus
// the `virtual:zudo-doc-chrome-bindings` host-callables channel for the
// showcase's real chrome slots — no `pages/lib`, no `@/config`.

import type { PageContext, PathsContext, StaticPropsContext } from "@takazudo/zfb/content";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { routeContext } from "virtual:zudo-doc-route-context";
import {
  getDocPageStaticProps,
  type RouteContextPayload,
} from "@takazudo/zudo-doc/route-context";
import { createChromeLoader } from "@takazudo/zudo-doc/chrome";
import { chromeBindings } from "virtual:zudo-doc-chrome-bindings";
import type { DocPageBaseProps, DocRouteProps } from "@takazudo/zudo-doc/doc-page-props";

const payload = routeContext as unknown as RouteContextPayload;
const { settings } = payload;
const loadPage = createChromeLoader(payload, chromeBindings);

export const frontmatter = { title: "Docs" };

interface LocaleDocPageExtra {
  contentDir: string;
  isFallback: boolean;
}

type DocPageProps = DocRouteProps & LocaleDocPageExtra;

export async function paths({ content }: PathsContext): Promise<
  Array<{
    params: { locale: string; slug: string[] };
    props: DocPageProps;
  }>
> {
  const { routeCtx } = await loadPage(content);
  const result: Array<{
    params: { locale: string; slug: string[] };
    props: DocPageProps;
  }> = [];

  for (const locale of Object.keys(routeCtx.settings.locales)) {
    const contentDir = routeCtx.getLocaleConfig(locale)?.dir ?? routeCtx.settings.docsDir;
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
        contentDir: item.isFallback ? routeCtx.settings.docsDir : contentDir,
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
): Promise<JSX.Element> {
  const { chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: props.params.locale,
    isFallback: props.isFallback,
    docHistoryContentDir: props.contentDir,
  });
}
