/** @jsxRuntime automatic */
// Self-contained doc-route stub (#2653/#2660), retained as the showcase's
// explicit host-owned route. zfb 2.13.1 now serves injected dynamic routes in
// dev as well as build; downstream projects do not need a stub for that reason.
//
// Reconstructs the doc route from scratch using the three sanctioned package
// entrypoints — no `pages/lib`, no `@/config`:
//   1. `virtual:zudo-doc-route-context` — the serializable settings/
//      translations/tagVocabulary/colorSchemes payload (from zfb.config.ts's
//      `zudoDoc()` call, materialized by the routes plugin);
//   2. `@takazudo/zudo-doc/route-context` (`getDocPageStaticProps`);
//   3. `@takazudo/zudo-doc/chrome` (`createChromeLoader`, which builds the
//      route context and chrome for each content revision of `ctx.content`).
// Plus the showcase's real host-bound slots (SearchWidget, DocHistory,
// frontmatter renderers, PresetGenerator, …) via a 4th virtual module,
// `virtual:zudo-doc-chrome-bindings` — the `chromeBindingsModule` host-
// callables channel (ADR "Host-callables channel"), sourced from
// `src/chrome-bindings.tsx` and configured in zfb.config.ts. This is what
// makes this showcase's self-contained stub genuinely showcase-featured
// rather than the bare minimal-scaffold form.
//
// `DesignTokenPanelBootstrap` needs NO explicit threading (#2658 gate-2 fix):
// it is the derive-level default inside `createChrome`, reached through the
// static chain route → `createChromeLoader` → `chrome/derive` → the package's own
// `DesignTokenPanelBootstrap` bootstrap island — see
// packages/zudo-doc/CLAUDE.md.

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
  return routeCtx
    .buildDocRouteEntries({
      source,
      locale,
      routeSig: `docs;${locale}`,
    })
    .map((item) => ({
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
