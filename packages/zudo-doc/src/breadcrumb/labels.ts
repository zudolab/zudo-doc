import type { BreadcrumbLabels } from "./types.js";

export function breadcrumbLabels(
  t: (key: string, locale: string) => string,
  locale: string,
): BreadcrumbLabels {
  return { nav: t("breadcrumb.label", locale), home: t("breadcrumb.home", locale) };
}
