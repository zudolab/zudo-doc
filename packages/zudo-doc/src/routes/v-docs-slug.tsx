/** @jsxRuntime automatic */
// Package route entrypoint: /v/[version]/docs/[[...slug]] — package-owned
// equivalent of pages/v/[version]/docs/[[...slug]].tsx (A1 #2361).
//
// Versioned EN docs route. The dynamic `[version]` pattern is injected ONCE;
// `paths()` enumerates one route per (version, slug) over the
// `docs-v-${version.slug}` collection, with versioned URL closures.

import type { PageContext, PathsContext, StaticPropsContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { VersionConfig } from "../settings.js";
import type { DocPageBaseProps, DocRouteProps } from "../doc-page-props/index.js";
import { getDocPageStaticProps } from "../route-context/index.js";
import { settings } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Docs" };

interface VersionedDocPageExtra {
  version: VersionConfig;
}

export async function paths({ content }: PathsContext): Promise<
  Array<{
    params: { version: string; slug: string[] };
    props: DocRouteProps & VersionedDocPageExtra;
  }>
> {
  if (!settings.versions) return [];
  const { routeCtx } = await loadPage(content);

  const result: Array<{
    params: { version: string; slug: string[] };
    props: DocRouteProps & VersionedDocPageExtra;
  }> = [];

  for (const version of settings.versions) {
    const source = routeCtx.resolveNavSource(settings.defaultLocale, version.slug);
    const urlFor = (s: string): string => routeCtx.versionedDocsUrl(s, version.slug);

    for (const item of routeCtx.buildDocRouteEntries({
      source,
      locale: settings.defaultLocale,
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
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return chrome.renderDocPage(props, {
    locale: settings.defaultLocale,
    version: props.version,
  });
}
