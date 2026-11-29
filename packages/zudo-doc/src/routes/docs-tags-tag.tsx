/** @jsxRuntime automatic */
// Package route entrypoint: /docs/tags/[tag] — package-owned equivalent of
// pages/docs/tags/[tag].tsx (A1 #2361). One route per unique tag in the
// default-locale collection.

import type { PageContext, PathsContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { TagInfo } from "../tag-pages/index.js";
import { defaultLocale } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Tag" };

export async function paths({
  content,
}: PathsContext): Promise<Array<{ params: { tag: string }; props: { tagInfo: TagInfo } }>> {
  const { chrome } = await loadPage(content);
  const tagMap = chrome.collectTagMapForLocale(defaultLocale);
  return [...tagMap.entries()].map(([tag, tagInfo]) => ({
    params: { tag },
    props: { tagInfo },
  }));
}

interface PageProps {
  params: { tag: string };
  tagInfo: TagInfo;
}

export default async function DocTagPage(
  { params, tagInfo }: PageProps,
  { content }: PageContext,
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return <chrome.TagDetailPageView locale={defaultLocale} tag={params.tag} tagInfo={tagInfo} />;
}
