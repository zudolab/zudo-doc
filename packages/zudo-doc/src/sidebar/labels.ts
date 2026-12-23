import type { SidebarLabels } from "./types.js";

/** Resolve labels before island serialization so host translation overrides apply. */
export function sidebarLabels(
  t: (key: string, locale: string) => string,
  locale: string,
): SidebarLabels {
  return {
    open: t("sidebar.open", locale),
    close: t("sidebar.close", locale),
    filter: t("sidebar.filter", locale),
    filterLabel: t("sidebar.filterLabel", locale),
    expand: t("sidebar.expand", locale),
    collapse: t("sidebar.collapse", locale),
    backToTree: t("sidebar.backToTree", locale),
  };
}
