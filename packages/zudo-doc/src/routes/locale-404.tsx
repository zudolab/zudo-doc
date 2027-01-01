// Explicit error documents for configured additional locales.
import type { PageContext } from "@takazudo/zfb/content";
import { ctx, settings } from "./_context.js";
import { renderNotFound } from "./404.js";

export const frontmatter = { title: "404" };

export function paths() {
  const { hostErrorLocales = [] }: typeof ctx & { hostErrorLocales?: string[] } = ctx;
  return Object.keys(settings.locales)
    .filter((locale) => !hostErrorLocales.includes(locale))
    .map((locale) => ({
      params: { locale },
      props: { locale },
    }));
}

export default function LocaleNotFoundPage(
  { params }: { params: { locale: string } },
  { content }: PageContext,
) {
  return renderNotFound(params.locale, content);
}
