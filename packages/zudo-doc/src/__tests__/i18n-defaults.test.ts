import { describe, it, expect } from "vitest";
import { defaultTranslations } from "../i18n-defaults/index.js";

// Formerly parity-checked against the `create-zudo-doc` base template's
// `i18n.ts` (#2654's port source). That template file was deleted by the
// minimal-scaffold cutover (epic #2651, Wave 6 #2660) — the package module
// is now the SOLE source of truth for these translations, so a
// template-comparison test no longer has anything meaningful to compare
// against (found stale during the #2667 final-confirm gate: Wave 3 #2654
// wrote this parity guard before Wave 6 deleted its target file, and no
// wave ran this package's full test suite together with the generator
// changes to catch the drift). Replaced with self-contained assertions that
// don't depend on the now-gone template.
describe("defaultTranslations", () => {
  it("ships exactly the locale set: en, ja, de", () => {
    expect(Object.keys(defaultTranslations).sort()).toEqual(["de", "en", "ja"]);
  });

  // NOT asserting all locales carry the exact same key set: `de` is a
  // documented partial locale. This is a supported, functioning pattern by
  // design — package features may add EN/JA defaults without requiring an
  // immediate complete German table because the `t()` helper falls back through
  // `translations[locale]?.[key] ?? translations[defaultLocale]?.[key] ??
  // translations.en?.[key] ?? key` (see this module's header comment), not a
  // bug to guard against.

  it("spot-checks representative translated values", () => {
    expect(defaultTranslations.en?.["doc.allTags"]).toBe("All Tags");
    expect(defaultTranslations.en?.["nav.gettingStarted"]).toBe("Getting Started");
    expect(defaultTranslations.ja?.["nav.gettingStarted"]).toBe("はじめに");
    expect(defaultTranslations.de?.["nav.gettingStarted"]).toBe("Erste Schritte");
    expect(defaultTranslations.en?.["asset.badge"]).toBe("Asset");
    expect(defaultTranslations.en?.["language.switcher.label"]).toBe("Language");
    expect(defaultTranslations.ja?.["language.switcher.label"]).toBe("言語");
    expect(defaultTranslations.de?.["language.switcher.label"]).toBe("Sprache");
    expect(defaultTranslations.ja?.["asset.noPreview"]).toBe(
      "このファイル形式はプレビューできません。ダウンロードしてローカルで開いてください。",
    );
    expect(defaultTranslations.en?.["docSources.codex.description"]).toBe(
      "OpenAI Codex configuration reference.",
    );
    expect(defaultTranslations.ja?.["docSources.codex.description"]).toBe(
      "OpenAI Codex の設定リファレンス。",
    );
    expect(defaultTranslations.en?.["asset.enlarge"]).toBe("Enlarge image");
    expect(defaultTranslations.ja?.["asset.enlarge"]).toBe("画像を拡大");
    expect(defaultTranslations.de?.["asset.badge"]).toBeUndefined();
  });

  it("ships the complete HtmlPreview key seam in English and Japanese", () => {
    const keys = [
      "htmlPreview.viewport.mobile",
      "htmlPreview.viewport.tablet",
      "htmlPreview.viewport.full",
      "htmlPreview.viewport.label",
      "htmlPreview.source.show",
      "htmlPreview.source.hide",
      "htmlPreview.iframe.title",
      "htmlPreview.playback.run",
      "htmlPreview.playback.stop",
      "htmlPreview.playback.loading",
      "htmlPreview.playback.ready",
      "htmlPreview.playback.stopped",
    ];

    expect(keys.every((key) => defaultTranslations.en?.[key])).toBe(true);
    expect(keys.every((key) => defaultTranslations.ja?.[key])).toBe(true);
    expect(defaultTranslations.en).toMatchObject({
      "htmlPreview.viewport.mobile": "Mobile",
      "htmlPreview.viewport.tablet": "Tablet",
      "htmlPreview.viewport.full": "Full",
      "htmlPreview.viewport.label": "Viewport size",
      "htmlPreview.source.show": "Show code",
      "htmlPreview.source.hide": "Hide code",
      "htmlPreview.iframe.title": "Preview",
      "htmlPreview.playback.run": "Run",
      "htmlPreview.playback.stop": "Stop",
      "htmlPreview.playback.loading": "Loading…",
      "htmlPreview.playback.ready": "Ready to run",
      "htmlPreview.playback.stopped": "Stopped",
    });
    expect(defaultTranslations.ja).toMatchObject({
      "htmlPreview.viewport.mobile": "モバイル",
      "htmlPreview.viewport.tablet": "タブレット",
      "htmlPreview.viewport.full": "フル",
      "htmlPreview.viewport.label": "ビューポートサイズ",
      "htmlPreview.source.show": "コードを表示",
      "htmlPreview.source.hide": "コードを非表示",
      "htmlPreview.iframe.title": "プレビュー",
      "htmlPreview.playback.run": "実行",
      "htmlPreview.playback.stop": "停止",
      "htmlPreview.playback.loading": "読み込み中…",
      "htmlPreview.playback.ready": "実行できます",
      "htmlPreview.playback.stopped": "停止しました",
    });
  });

  it("keeps the complete English and Japanese key sets in parity", () => {
    expect(Object.keys(defaultTranslations.ja ?? {}).sort()).toEqual(
      Object.keys(defaultTranslations.en ?? {}).sort(),
    );
  });

  it("is a plain serializable Record<string, Record<string, string>> (route-context virtual-module rule)", () => {
    for (const table of Object.values(defaultTranslations)) {
      for (const value of Object.values(table)) {
        expect(typeof value).toBe("string");
      }
    }
    expect(() => JSON.parse(JSON.stringify(defaultTranslations))).not.toThrow();
  });
});
