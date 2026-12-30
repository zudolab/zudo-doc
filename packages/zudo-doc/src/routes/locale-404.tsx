// Explicit error documents for configured additional locales.
import type { PageContext } from "@takazudo/zfb/content";
import { settings } from "./_context.js";
import { renderNotFound } from "./404.js";

export const frontmatter = { title: "404" };

export function paths() {
  return Object.keys(settings.locales).map((locale) => ({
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
