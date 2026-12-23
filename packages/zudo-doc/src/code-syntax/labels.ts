/** Resolved strings for the script-created code-block buttons. */
export interface CodeBlockLabels {
  copy: string;
  copied: string;
  wrap: string;
}

export function codeBlockLabels(
  t: (key: string, locale: string) => string,
  locale: string,
): CodeBlockLabels {
  return { copy: t("code.copy", locale), copied: t("code.copied", locale), wrap: t("code.wrapToggle", locale) };
}
