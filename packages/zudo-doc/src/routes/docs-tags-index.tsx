/** @jsxRuntime automatic */
// Package route entrypoint: /docs/tags — package-owned equivalent of
// pages/docs/tags/index.tsx (A1 #2361). Default-locale "All Tags" index.

import type { PageContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import { defaultLocale } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "All Tags" };

export default async function DocsTagsIndexPage(
  _props: unknown,
  { content }: PageContext,
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return <chrome.TagsIndexPageView locale={defaultLocale} />;
}
