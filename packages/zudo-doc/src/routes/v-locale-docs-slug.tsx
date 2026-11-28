/** @jsxRuntime automatic */
// Package route entrypoint: /v/[version]/[locale]/docs/[[...slug]] —
// package-owned equivalent of pages/v/[version]/[locale]/docs/[[...slug]].tsx
// (A1 #2361).
//
// Versioned non-default-locale docs route. The dynamic `[version]`/`[locale]`
// patterns are injected ONCE; `paths()` cross-products versions × non-default
// locales with a locale-first merge over the version's EN base.

import type { PageContext, PathsContext, StaticPropsContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { VersionConfig } from "../settings.js";
import type { DocPageBaseProps, DocRouteProps } from "../doc-page-props/index.js";
import { getDocPageStaticProps } from "../route-context/index.js";
import { settings } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Docs" };

interface VersionedLocaleDocPageExtra {
  version: VersionConfig;
  contentDir: string;
  isFallback: boolean;
}

export async function paths({ content }: PathsContext): Promise<
  Array<{
    params: { version: string; locale: string; slug: string[] };
    props: DocRouteProps & VersionedLocaleDocPageExtra;
  }>
> {
  if (!settings.versions) return [];
  const { routeCtx } = await loadPage(content);

  const result: Array<{
    params: { version: string; locale: string; slug: string[] };
    props: DocRouteProps & VersionedLocaleDocPageExtra;
  }> = [];

  for (const version of settings.versions) {
    for (const locale of Object.keys(settings.locales)) {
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
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: props.params.locale,
    version: props.version,
    isFallback: props.isFallback,
    docHistoryContentDir: props.contentDir,
  });
}
