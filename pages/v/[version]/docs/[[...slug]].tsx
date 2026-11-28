/** @jsxRuntime automatic */
// Self-contained doc-route stub (#2653 Decision 4 correction; locked form
// #2660) — retained as the showcase's explicit host-owned route; zfb 2.13.1
// also serves the injected dynamic route in dev. Versioned EN docs route: `paths()` enumerates one
// route per (version, slug) over the `docs-v-${version.slug}` collection.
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
import type { VersionConfig } from "@takazudo/zudo-doc/settings";

const payload = routeContext as unknown as RouteContextPayload;
const { settings } = payload;
const loadPage = createChromeLoader(payload, chromeBindings);

export const frontmatter = { title: "Docs" };

interface VersionedDocPageExtra {
  version: VersionConfig;
}

type DocPageProps = DocRouteProps & VersionedDocPageExtra;

export async function paths({ content }: PathsContext): Promise<
  Array<{
    params: { version: string; slug: string[] };
    props: DocPageProps;
  }>
> {
  if (!settings.versions) return [];
  const { routeCtx } = await loadPage(content);

  const result: Array<{
    params: { version: string; slug: string[] };
    props: DocPageProps;
  }> = [];

  for (const version of settings.versions) {
    const source = routeCtx.resolveNavSource(routeCtx.defaultLocale, version.slug);
    const urlFor = (s: string): string => routeCtx.versionedDocsUrl(s, version.slug);

    for (const item of routeCtx.buildDocRouteEntries({
      source,
      locale: routeCtx.defaultLocale,
      routeSig: `v-docs;${version.slug}`,
      urlFor,
    })) {
      result.push({
        params: { version: version.slug, slug: item.slugParams },
        props: { ...(item.props as DocRouteProps), version },
      });
    }
  }

  return result;
}

export const getStaticProps = (ctx: StaticPropsContext) => getDocPageStaticProps(ctx, settings);

type PageArgs = DocPageBaseProps &
  VersionedDocPageExtra & { params: { version: string; slug: string[] } };

export default async function VersionedDocsPage(
  props: PageArgs,
  { content }: PageContext,
): Promise<JSX.Element> {
  const { routeCtx, chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: routeCtx.defaultLocale,
    version: props.version,
  });
}
