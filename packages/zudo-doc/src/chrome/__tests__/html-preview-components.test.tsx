/** @jsxRuntime automatic */
import "../../__tests__/fixtures/install-island-metadata.js";
import { describe, expect, it } from "vitest";
import { h } from "@takazudo/zfb/zudo-react";
import { Window } from "happy-dom";
import type { Component } from "@takazudo/zfb/zudo-react";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";

import { defaultTranslations } from "../../i18n-defaults/index.js";
import type { ChromeContext } from "../../factory-context/index.js";
import type { HtmlPreviewLabels } from "../../html-preview-wrapper/index.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import { deriveMdxComponents } from "../derive.js";

type HtmlPreviewProps = {
  html: string;
  defaultOpen?: boolean;
  loading?: "eager" | "visible" | "manual";
  lang?: string;
  labels?: Partial<HtmlPreviewLabels>;
};

function renderBoundPreview(
  ctx: ChromeContext,
  lang: string,
  props: HtmlPreviewProps,
): string {
  const { createMdxComponentsBound } = deriveMdxComponents(ctx);
  const components = createMdxComponentsBound(lang);
  const HtmlPreview = components.HtmlPreview as Component<HtmlPreviewProps>;
  // Strip only zudo-react hydration comments so exact button-markup checks
  // continue to inspect the authored controls.
  return render(h(HtmlPreview, props)).replace(/<!--.*?-->/gs, "");
}

function defaultTableT(key: string, locale = "en"): string {
  return (
    defaultTranslations[locale]?.[key] ?? defaultTranslations.en?.[key] ?? key
  );
}

function expectSrcdocMetadata(
  rendered: string,
  expectedLang: string,
  expectedTitle: string,
): void {
  // Native iframe SSR and exact language/title transport props are required.
  const host = new Window().document.createElement("div");
  host.innerHTML = rendered;
  const wrapper = host.querySelector("[data-zfb-island]");
  expect(wrapper?.getAttribute("data-zfb-transport")).toBe("json/1");
  expect(wrapper?.getAttribute("data-zfb-build")).toBe("4464-doc-composition-test");
  expect(host.querySelector("iframe[srcdoc]")).not.toBeNull();
  const props = JSON.parse(wrapper?.getAttribute("data-props") ?? "{}") as {
    lang?: string;
    labels?: { preview?: string };
  };
  expect(props.lang).toBe(expectedLang);
  expect(props.labels?.preview).toBe(expectedTitle);
}

describe("HtmlPreview MDX binding", () => {
  it("binds all visible and ARIA labels to the active Japanese route locale", () => {
    const ctx = makeFakeChromeContext({
      overrides: { t: defaultTableT },
    });

    const html = renderBoundPreview(ctx, "ja", {
      html: "<p>hello</p>",
      defaultOpen: true,
    });

    expect(html).toContain('aria-label="ビューポートサイズ"');
    expect(html).toContain(">モバイル</button>");
    expect(html).toContain(">タブレット</button>");
    expect(html).toContain(">フル</button>");
    expect(html).toContain(">コードを非表示</button>");
    expectSrcdocMetadata(html, "ja", "プレビュー");
  });

  it("merges a partial per-call override over locale labels without erasing peers", () => {
    const ctx = makeFakeChromeContext({
      overrides: { t: defaultTableT },
    });

    const html = renderBoundPreview(ctx, "ja", {
      html: "<p>hello</p>",
      defaultOpen: true,
      labels: {
        mobile: "スマホ",
        tablet: undefined,
        preview: "カスタムプレビュー",
      },
    });

    expect(html).toContain(">スマホ</button>");
    expect(html).toContain(">タブレット</button>");
    expect(html).toContain(">フル</button>");
    expect(html).toContain('aria-label="ビューポートサイズ"');
    expect(html).toContain(">コードを非表示</button>");
    expectSrcdocMetadata(html, "ja", "カスタムプレビュー");
  });

  it("lets an explicit document language differ from the Japanese route locale", () => {
    const ctx = makeFakeChromeContext({
      overrides: { t: defaultTableT },
    });

    const html = renderBoundPreview(ctx, "ja", {
      html: "<p>hello</p>",
      lang: "  zh-Hant-x-preview  ",
      defaultOpen: true,
    });

    // The document language preserves the authored nonblank bytes, including
    // surrounding whitespace, while route controls remain Japanese.
    expect(html).toContain(">モバイル</button>");
    expect(html).toContain(">タブレット</button>");
    expect(html).toContain(">フル</button>");
    expectSrcdocMetadata(html, "  zh-Hant-x-preview  ", "プレビュー");
  });

  it("falls back from a blank document language to the active route locale", () => {
    const ctx = makeFakeChromeContext({
      overrides: { t: defaultTableT },
    });

    const html = renderBoundPreview(ctx, "ja", {
      html: "<p>hello</p>",
      lang: " \t\n",
      defaultOpen: true,
    });

    expect(html).toContain(">モバイル</button>");
    expectSrcdocMetadata(html, "ja", "プレビュー");
  });

  it("passes arbitrary configured locales through requested, configured-default, and English fallbacks", () => {
    const values: Record<string, Record<string, string>> = {
      en: {
        "htmlPreview.viewport.mobile": "English mobile",
        "htmlPreview.viewport.tablet": "English tablet",
        "htmlPreview.viewport.full": "English full",
        "htmlPreview.viewport.label": "English viewport",
        "htmlPreview.source.show": "English show",
        "htmlPreview.source.hide": "English hide",
        "htmlPreview.iframe.title": "English preview",
      },
      ja: {
        "htmlPreview.viewport.tablet": "日本語タブレット",
      },
      de: {
        "htmlPreview.viewport.mobile": "Deutsch mobil",
      },
    };
    const ctx = makeFakeChromeContext({
      settings: {
        defaultLocale: "ja",
        locales: { de: { dir: "src/content/docs-de", label: "Deutsch" } },
      },
      overrides: {
        defaultLocale: "ja",
        locales: ["ja", "de"],
        i18n: {
          defaultLocale: "ja",
          locales: ["ja", "de"],
          getLocaleLabel: (locale: string) => locale,
        },
        t: (key: string, locale = "ja") =>
          values[locale]?.[key] ?? values.ja?.[key] ?? values.en?.[key] ?? key,
      },
    });

    const html = renderBoundPreview(ctx, "de", {
      html: "<p>hello</p>",
      defaultOpen: true,
    });

    expect(html).toContain(">Deutsch mobil</button>");
    expect(html).toContain(">日本語タブレット</button>");
    expect(html).toContain(">English full</button>");
    expect(html).toContain('aria-label="English viewport"');
    expect(html).toContain(">English hide</button>");
    expectSrcdocMetadata(html, "de", "English preview");
  });

  it("uses the English document metadata defaults for the default route locale", () => {
    const ctx = makeFakeChromeContext({
      overrides: { t: defaultTableT },
    });

    const html = renderBoundPreview(ctx, "en", {
      html: "<p>hello</p>",
    });

    expectSrcdocMetadata(html, "en", "Preview");
  });

  it("uses localized manual controls for the site default and respects per-use overrides", () => {
    const ctx = makeFakeChromeContext({
      settings: { htmlPreview: { loading: "manual" } },
      overrides: { t: defaultTableT },
    });
    const props = { html: "<p>hello</p>" };
    const manual = renderBoundPreview(ctx, "ja", props);
    expect(manual).not.toContain("<iframe");
    expect(manual).toContain(">実行</button>");
    expect(manual).toContain("実行できます");
    expect(manual).toContain("停止しました");
    expect(manual).toContain("読み込み中…");
    const custom = renderBoundPreview(ctx, "ja", { ...props, labels: { run: "開始" } });
    expect(custom).toContain(">開始</button>");
    expect(custom).toContain(">モバイル</button>");
    const eager = renderBoundPreview(ctx, "ja", { ...props, loading: "eager" });
    expectSrcdocMetadata(eager, "ja", "プレビュー");
    expect(eager).not.toContain("data-zd-html-preview-playback");
    const visible = renderBoundPreview(ctx, "ja", { ...props, loading: "visible" });
    expect(visible).toContain("data-zfb-island-skip-ssr");
  });

  it("retains global iframe CSS/head/JS in the package binding", () => {
    const ctx = makeFakeChromeContext({
      settings: {
        htmlPreview: {
          css: ".global-css-marker{color:red}",
          head: '<meta name="global-head-marker">',
          js: "window.globalJsMarker = true;",
        },
      },
      overrides: { t: defaultTableT },
    });

    const html = renderBoundPreview(ctx, "en", {
      html: "<p>hello</p>",
    });

    expect(html).toContain("global-css-marker");
    expect(html).toContain("global-head-marker");
    expect(html).toContain("globalJsMarker");
  });

  it("keeps an intentional host mdxExtras.HtmlPreview override", () => {
    const HostHtmlPreview = () => "host preview";
    const ctx = makeFakeChromeContext({
      overrides: {
        hostBindings: { mdxExtras: { HtmlPreview: HostHtmlPreview } },
      } as Partial<ChromeContext>,
    });

    const { createMdxComponentsBound } = deriveMdxComponents(ctx);
    const components = createMdxComponentsBound("ja");

    expect(components.HtmlPreview).toBe(HostHtmlPreview);
  });
});
