/** @jsxRuntime automatic */
// Locked manifest (#2653 Decision 4): a SELF-CONTAINED doc-route stub retained
// for explicit host route ownership. zfb 2.13.1 also serves injected dynamic
// routes in dev. This stub reconstructs the doc route from scratch using ONLY the
// four sanctioned package entrypoints — no `pages/lib`, no `@/config`:
//   1. the `virtual:zudo-doc-route-context` virtual module (serializable
//      settings/translations/tagVocabulary/colorSchemes payload),
//   2. `@takazudo/zudo-doc/route-context` (`getDocPageStaticProps`),
//   3. `@takazudo/zudo-doc/chrome` (`createChromeLoader`), and
//   4. `virtual:zudo-doc-chrome-bindings` (host callables or `{}` fallback).
// Makes `/docs/getting-started/` return 200 in BOTH `zfb dev` and `zfb build`.
// The route-injection build test covers the corresponding package-owned route;
// this kept file remains the explicit host-owned seam.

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

export async function paths({
  content,
}: PathsContext): Promise<Array<{ params: { slug: string[] }; props: DocRouteProps }>> {
  const { routeCtx } = await loadPage(content);
  const locale = routeCtx.defaultLocale;
  const source = routeCtx.resolveNavSource(locale, undefined);
  return routeCtx.buildDocRouteEntries({
    source,
    locale,
    routeSig: `docs;${locale}`,
  }).map((item) => ({
    params: { slug: item.slugParams },
    props: item.props as DocRouteProps,
  }));
}

export const getStaticProps = (ctx: StaticPropsContext) => getDocPageStaticProps(ctx, settings);

type PageArgs = DocPageBaseProps & { params: { slug: string[] } };

export default async function DocsPage(
  props: PageArgs,
  { content }: PageContext,
): Promise<JSX.Element> {
  const { routeCtx, chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: routeCtx.defaultLocale,
    docHistoryContentDir: routeCtx.settings.docsDir,
  });
}
