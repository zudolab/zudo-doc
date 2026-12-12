/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { defaultTranslations } from "../../i18n-defaults/index.js";
import { SearchWidget } from "../index.js";

describe("SearchWidget server rendering", () => {
  it("keeps spellcheck disabled and emits the trusted static custom-element script", () => {
    const html = render(
      <SearchWidget
        base="/"
        placeholderText="Search docs"
        shortcutHint="to open search from anywhere"
        resultCountTemplate="{count} results"
        searchLabel="Open search"
        searchUnavailableText="Search unavailable"
        loadingIndexText="Loading search index"
        noResultsText="No results found"
      />,
    );

    expect(html).toContain('<input');
    expect(html).toContain('type="search"');
    expect(html).toContain('autocapitalize="off"');
    expect(html).toContain('autocomplete="off"');
    expect(html).toContain('spellcheck="false"');
    expect(html).toContain('data-search-input');
    expect(html.slice(0, html.indexOf(">"))).not.toContain(
      "data-disable-built-in-shortcut",
    );
    expect(html).toContain('customElements.define("site-search"');
  });

  it("renders the shortcut opt-out only when the host disables the built-in shortcut", () => {
    const html = render(
      <SearchWidget
        base="/"
        placeholderText="Search docs"
        shortcutHint="to open search from anywhere"
        resultCountTemplate="{count} results"
        searchLabel="Open search"
        searchUnavailableText="Search unavailable"
        loadingIndexText="Loading search index"
        noResultsText="No results found"
        translate={(key) => defaultTranslations.ja?.[key] ?? key}
        localePrefixes={["ja", "fr"]}
        disableBuiltInShortcut
      />,
    );

    expect(html).toContain("data-disable-built-in-shortcut");
    expect(html).toContain('data-search-locales="ja fr"');
    for (const text of ["すべて", "文書", "コンポーネント", "アセット", "変更履歴", "AI 設定", "移動", "開く", "閉じる"]) {
      expect(html).toContain(text);
    }
  });
});
