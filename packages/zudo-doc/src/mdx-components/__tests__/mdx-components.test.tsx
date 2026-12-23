/** @jsxRuntime automatic */
import { h } from "@takazudo/zfb/zudo-react";
import type { Component } from "@takazudo/zfb/zudo-react";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { describe, expect, it } from "vitest";
import type { AssetManifest } from "../../route-context-payload/types.js";
import { createMdxComponents } from "../index.js";

const manifest: AssetManifest = {
  dir: "media",
  routePrefix: "view",
  entries: [
    {
      path: "images/diagram.png",
      name: "diagram.png",
      dir: "images",
      kind: "image",
      mime: "image/png",
      bytes: 400,
      width: 800,
      height: 600,
    },
  ],
  excerpts: {},
};

const nav = () => null;

function makeComponents(assetManifest: AssetManifest | null, imageEnlarge = true, assetViewerLocale?: string, t?: (key: string) => string) {
  return createMdxComponents({
    ...(t ? { t } : {}),
    settings: {
      base: "/project",
      imageEnlarge,
      assetViewerDir: "media",
      assetViewerRoutePrefix: "view",
    },
    assetManifest,
    assetViewerLocale,
    locale: "en",
    currentSlug: "test",
    navData: {
      CategoryNav: nav,
      CategoryTreeNav: nav,
      SiteTreeNav: nav,
      NoteTrayIndex: nav,
    },
  });
}

function renderImageParagraph(
  assetManifest: AssetManifest | null,
  props: Record<string, unknown>,
  imageEnlarge = true,
) {
  const components = makeComponents(assetManifest, imageEnlarge);
  const Img = components.img as Component<Record<string, unknown>>;
  const Paragraph = components.p as Component<Record<string, unknown>>;
  return render(h(Paragraph, null, h(Img, props)));
}

describe("manifest image captions", () => {
  it("maps both SiteTreeNav MDX names to the same configured wrapper", () => {
    const components = makeComponents(manifest);
    expect(components.SiteTreeNavDemo).toBe(components.SiteTreeNav);
  });
  it("adds the caption and base-prefixed viewer link to an enlargeable image", () => {
    const html = renderImageParagraph(manifest, {
      src: "/media/images/diagram.png",
      alt: "Architecture diagram",
    });
    expect(html).toContain('class="zd-enlargeable p-hsp-lg"');
    expect(html).toContain("Architecture diagram");
    expect(html).toContain("⤢ Open asset page · 800 × 600");
    expect(html).toContain('href="/project/view/images/diagram.png/"');
    expect(html).toContain('src="/project/media/images/diagram.png"');
  });

  it("styles the caption viewer link as a chrome link, not a prose link", () => {
    const html = renderImageParagraph(manifest, {
      src: "/media/images/diagram.png",
      alt: "Architecture diagram",
    });
    const classes = [...html.matchAll(/<a\b[^>]*\bclass="([^"]*)"[^>]*>⤢ Open asset page/g)].map((m) => m[1]!);
    expect(classes).toEqual(["text-fg hover:text-accent focus-visible:text-accent hover:underline focus-visible:underline"]);
    const tokens = classes[0]!.split(/\s+/);
    expect(tokens).not.toContain("text-accent");
    expect(tokens).not.toContain("underline");
  });

  it("preserves the active locale in the image-caption viewer link", () => {
    const components = makeComponents(manifest, true, "ja");
    const Img = components.img as Component<Record<string, unknown>>;
    const Paragraph = components.p as (props: Record<string, unknown>) => unknown;
    const html = render(Paragraph({
      children: h(Img, { src: "/media/images/diagram.png", alt: "Diagram" }),
    }) as never);
    expect(html).toContain('href="/project/ja/view/images/diagram.png/"');
  });

  it("keeps a default-only image caption on the unprefixed viewer route", () => {
    const components = createMdxComponents({
      settings: {
        base: "/project",
        imageEnlarge: true,
        assetViewerDir: "media",
        assetViewerRoutePrefix: "view",
      },
      assetManifest: manifest,
      assetViewerLocale: "ja",
      isDefaultLocaleOnlyPath: (path) => path.startsWith("/view/"),
      locale: "ja",
      currentSlug: "test",
      navData: {
        CategoryNav: nav,
        CategoryTreeNav: nav,
        SiteTreeNav: nav,
        NoteTrayIndex: nav,
      },
    });
    const Img = components.img as Component<Record<string, unknown>>;
    const Paragraph = components.p as (props: Record<string, unknown>) => unknown;
    const html = render(Paragraph({
      children: h(Img, { src: "/media/images/diagram.png", alt: "Diagram" }),
    }) as never);
    expect(html).toContain('href="/project/view/images/diagram.png/"');
    expect(html).not.toContain("/project/ja/view/");
  });

  it("keeps title=no-enlarge while retaining the asset-page caption", () => {
    const html = renderImageParagraph(manifest, {
      src: "/media/images/diagram.png",
      alt: "Diagram",
      title: "no-enlarge",
    });
    expect(html).not.toContain("zd-enlarge-btn");
    expect(html).toContain('class="p-hsp-lg"');
    expect(html).not.toContain("zd-enlargeable");
    expect(html).not.toContain('title="no-enlarge"');
    expect(html).toContain("Open asset page");
  });

  it("adds the caption when image enlargement is globally disabled", () => {
    const html = renderImageParagraph(
      manifest,
      { src: "/media/images/diagram.png", alt: "Diagram" },
      false,
    );
    expect(html).not.toContain("zd-enlarge-btn");
    expect(html).toContain('class="p-hsp-lg"');
    expect(html).not.toContain("zd-enlargeable");
    expect(html).toContain("Open asset page");
  });

  it("keeps the existing enlargeable class without an inset for a non-manifest image", () => {
    const html = renderImageParagraph(
      manifest,
      { src: "/media/images/missing.png", alt: "Missing" },
    );
    expect(html).toContain('class="zd-enlargeable"');
    expect(html).not.toContain("p-hsp-lg");
  });

  it("leaves a non-manifest image unchanged when enlargement is disabled", () => {
    const html = renderImageParagraph(
      manifest,
      { src: "/media/images/missing.png", alt: "Missing" },
      false,
    );
    expect(html).not.toContain("<figcaption");
    expect(html).not.toContain("p-hsp-lg");
    expect(html).not.toContain("Open asset page");
  });

  it("keeps null-manifest behavior unchanged", () => {
    const html = renderImageParagraph(
      null,
      { src: "/media/images/diagram.png", alt: "Diagram" },
      false,
    );
    expect(html).not.toContain("<figure");
    expect(html).not.toContain("p-hsp-lg");
    expect(html).toContain('src="/project/media/images/diagram.png"');
  });

  it("keeps a null-manifest enlargeable image unpadded", () => {
    const html = renderImageParagraph(null, {
      src: "/media/images/diagram.png",
      alt: "Diagram",
    });
    expect(html).toContain('class="zd-enlargeable"');
    expect(html).not.toContain("p-hsp-lg");
  });
});

describe("MDX component map SSR fixture", () => {
  it("composes resumed and default lists, task inputs, and a table", () => {
    const components = makeComponents(null);
    const Ol = components.ol as Component<Record<string, unknown>>;
    const Ul = components.ul as Component<Record<string, unknown>>;
    const Table = components.table as Component<Record<string, unknown>>;
    const html = render(h("article", null,
      h(Ol, { start: 3, class: "chapter" }, h("li", null, "Third")),
      h(Ol, {}, h("li", null, "First")),
      h(Ul, {}, h("li", null, h("input", { type: "checkbox", checked: true, disabled: true }), " Done")),
      h(Table, {}, h("tbody", null, h("tr", null, h("td", null, "Cell")))),
    ));
    expect(html).toContain('<ol start="3" class="chapter"');
    expect(html).toContain('<ol style=');
    expect(html).toContain('<input type="checkbox" checked disabled>');
    expect(html).toContain('<tbody><tr><td>Cell</td></tr></tbody>');
    expect(html).not.toContain('rawHtml');
  });

  it("renders a code-group MDX fence with native pre text and tab buttons", () => {
    const components = makeComponents(null);
    const CodeGroup = components.CodeGroup as Component<Record<string, unknown>>;
    const html = render(h(CodeGroup, { tabs: ["TS", "JS"], name: "lang" },
      h("pre", { "data-lang": "ts" }, "\nconst x = 1;"),
      h("pre", { "data-lang": "js" }, "\nconst x = 2;"),
    ));
    expect(html).toContain('data-tabs');
    expect(html).toContain('data-group-id="lang"');
    expect(html).toContain('data-tab-btn="TS-0"');
    expect(html).toContain('data-tab-btn="JS-1"');
    expect(html).toContain('<pre data-lang="ts">\n\nconst x = 1;</pre>');
  });
});

describe("localized admonition titles and heading anchors (#4950)", () => {
  const ja: Record<string, string> = {
    "admonition.note": "メモ",
    "heading.directLink": "「{label}」への直接リンク",
  };
  const translated = makeComponents(null, true, undefined, (key) => ja[key] ?? key);
  const anchor = { href: "#x", class: "hash-link", "aria-label": "Direct link to $& Setup" };

  it("uses the translated default title, and keeps an authored one", () => {
    const Note = translated.Note as Component<Record<string, unknown>>;
    expect(render(h(Note, {}, "body"))).toContain("メモ");
    const authored = render(h(Note, { title: "Custom" }, "body"));
    expect(authored).toContain("Custom");
    expect(authored).not.toContain("メモ");
  });

  it("translates the heading anchor name without interpreting the heading text", () => {
    const A = translated.a as Component<Record<string, unknown>>;
    expect(render(h(A, anchor))).toContain("「$&amp; Setup」への直接リンク");
    expect(render(h(A, { href: "/docs/x/", "aria-label": "Direct link to X" }, "X"))).toContain(
      'aria-label="Direct link to X"',
    );
  });

  it("stays English without a translation lookup", () => {
    const plain = makeComponents(null);
    expect(render(h(plain.Note as Component<Record<string, unknown>>, {}, "body"))).toContain("Note");
    expect(render(h(plain.a as Component<Record<string, unknown>>, anchor))).toContain("Direct link to");
  });
});
