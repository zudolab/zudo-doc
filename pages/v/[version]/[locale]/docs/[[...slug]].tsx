/** @jsxRuntime automatic */
// Self-contained doc-route stub (#2653 Decision 4 correction; locked form
// #2660) — retained as the showcase's explicit host-owned route; zfb 2.13.1
// also serves the injected dynamic route in dev. Versioned non-default-locale docs route:
// `paths()` cross-products `settings.versions` × configured per-version
// locales with a locale-first merge over the version's EN base.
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

interface VersionedLocaleDocPageExtra {
  version: VersionConfig;
  contentDir: string;
  isFallback: boolean;
}

type DocPageProps = DocRouteProps & VersionedLocaleDocPageExtra;

export async function paths({ content }: PathsContext): Promise<
  Array<{
    params: { version: string; locale: string; slug: string[] };
    props: DocPageProps;
  }>
> {
  if (!settings.versions) return [];
  const { routeCtx } = await loadPage(content);

  const result: Array<{
    params: { version: string; locale: string; slug: string[] };
    props: DocPageProps;
  }> = [];

  for (const version of settings.versions) {
    for (const locale of Object.keys(routeCtx.settings.locales)) {
      const localeDir = version.locales?.[locale]?.dir;

      const source = routeCtx.resolveVersionedLocaleSource(
        version.slug,
        version.docsDir,
        locale,
        localeDir,
        { applyDefaultLocaleOnlyFilter: true, keepUnlisted: true },
      );
      const urlFor = (s: string): string => routeCtx.versionedDocsUrl(s, version.slug, locale);

      for (const item of routeCtx.buildDocRouteEntries({
        source,
        locale,
        routeSig: `v-locale-docs;${version.slug};${locale}`,
        urlFor,
      })) {
        const extra: VersionedLocaleDocPageExtra = {
          version,
          contentDir: item.isFallback ? version.docsDir : (localeDir ?? version.docsDir),
          isFallback: item.isFallback,
        };
        result.push({
          params: { version: version.slug, locale, slug: item.slugParams },
          props: { ...(item.props as DocRouteProps), ...extra },
        });
      }
    }
  }

  return result;
}

export const getStaticProps = (ctx: StaticPropsContext) => getDocPageStaticProps(ctx, settings);

type PageArgs = DocPageBaseProps &
  VersionedLocaleDocPageExtra & {
    params: { version: string; locale: string; slug: string[] };
  };

export default async function VersionedLocaleDocsPage(
  props: PageArgs,
  { content }: PageContext,
): Promise<JSX.Element> {
  const { chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: props.params.locale,
    version: props.version,
    isFallback: props.isFallback,
  });
}
