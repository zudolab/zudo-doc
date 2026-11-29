/** @jsxRuntime automatic */
// Package route entrypoint: /[locale]/docs/tags/[tag] — package-owned
// equivalent of pages/[locale]/docs/tags/[tag].tsx (A1 #2361). One route per
// (non-default locale, tag) pair.

import type { PageContext, PathsContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { TagInfo } from "../tag-pages/index.js";
import { settings } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Tag" };

export async function paths({ content }: PathsContext): Promise<
  Array<{
    params: { locale: string; tag: string };
    props: { tagInfo: TagInfo };
  }>
> {
  const { chrome } = await loadPage(content);
  const result: Array<{
    params: { locale: string; tag: string };
    props: { tagInfo: TagInfo };
  }> = [];

  for (const locale of Object.keys(settings.locales)) {
    const tagMap = chrome.collectTagMapForLocale(locale);
    for (const [tag, tagInfo] of tagMap.entries()) {
      result.push({ params: { locale, tag }, props: { tagInfo } });
    }
  }
  return result;
}

interface PageProps {
  params: { locale: string; tag: string };
  tagInfo: TagInfo;
}

export default async function LocaleDocTagPage(
  { params, tagInfo }: PageProps,
  { content }: PageContext,
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return <chrome.TagDetailPageView locale={params.locale} tag={params.tag} tagInfo={tagInfo} />;
}
