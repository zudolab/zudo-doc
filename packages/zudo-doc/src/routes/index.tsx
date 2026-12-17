/** @jsxRuntime automatic */
// Package route entrypoint: / — package-owned equivalent of pages/index.tsx
// (A1 #2361). Default-locale (EN) site index: site-map grid + optional tag
// count, rendered through the package chrome (`_chrome`). Static route — no
// paths() export.
//
// Thin consumer of `HomePageView` (S3 #2502): this file's only job is
// resolving the default locale and handing the content view's `routeCtx` to
// the shared `prepareHomeData` factory (#2519) for the data-prep sequence,
// then handing the result to the shared home body factory.

import type { PageContext } from "@takazudo/zfb/content";
import type { Child } from "@takazudo/zfb/zudo-react";
import { defaultLocale, settings } from "./_context.js";
import { prepareHomeData } from "../home-page/prepare-home-data.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Home" };

export default async function IndexPage(_props: unknown, { content }: PageContext): Promise<Child> {
  const locale = defaultLocale;
  const { routeCtx, chrome } = await loadPage(content);

  const { tree, categoryIcons, categoryOrder, tagCount, tags } = prepareHomeData(routeCtx, locale);

  return (
    <chrome.HomePageView
      locale={locale}
      tree={tree}
      {...(categoryIcons ? { categoryIcons } : {})}
      categoryOrder={categoryOrder}
      tagCount={tagCount}
      tags={tags}
      wide={settings.home?.wide ?? false}
    />
  );
}
