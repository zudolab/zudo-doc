/** @jsxRuntime automatic */
// Package route entrypoint: /[locale]/docs/versions — package-owned equivalent
// of pages/[locale]/docs/versions.tsx (A1 #2361). One route per non-default
// locale; rendered by the shared package `VersionsPageView`.

import type { PageContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import { settings } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Versions" };

export function paths(): Array<{ params: { locale: string } }> {
  return Object.keys(settings.locales).map((locale) => ({ params: { locale } }));
}

interface PageProps {
  params: { locale: string };
}

export default async function LocaleVersionsPage(
  { params }: PageProps,
  { content }: PageContext,
): Promise<Child> {
  const { chrome } = await loadPage(content);
  return <chrome.VersionsPageView locale={params.locale} />;
}
