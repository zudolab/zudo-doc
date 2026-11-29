/** @jsxRuntime automatic */
// Package route entrypoint: /docs/versions — package-owned equivalent of
// pages/docs/versions.tsx (A1 #2361). Default-locale versions index; rendered
// by the package `VersionsPageView` (`_chrome`).

import type { PageContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import { defaultLocale } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Versions" };

export default async function VersionsPage(
  _props: unknown,
  { content }: PageContext,
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return <chrome.VersionsPageView locale={defaultLocale} />;
}
