/** @jsxRuntime automatic */
import "../../__tests__/fixtures/install-island-metadata.js";
/**
 * Desktop TOC column reservation. Geometry is separate from the real-TOC
 * predicate: an empty page can reserve `.zd-toc-col` without a landmark,
 * list, title, mobile disclosure, or toggle.
 */

import { describe, expect, it } from "vitest";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { createDocPageShell } from "../index.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";

const SCRIPT_SET_ATTR = `setAttribute('data-toc-hidden','')`;

const HEADING = { depth: 2, slug: "intro", text: "Intro" };

function page(overrides: Record<string, unknown> = {}) {
  return {
    kind: "entry" as const,
    locale: "en",
    slug: "guides/section",
    title: "Section",
    breadcrumbs: [],
    prev: null,
    next: null,
    headings: [] as Array<{ depth: number; slug: string; text: string }>,
    navSection: "guides",
    sidebarPersistKey: "sidebar-en-guides",
    currentPath: "/docs/guides/section",
    versionSwitcher: null,
    ...overrides,
  };
}

function htmlFor(
  props: Record<string, unknown>,
  settings: Record<string, unknown> = {},
  hostBindings?: { Toc?: () => JSX.Element },
) {
  const ctx = makeFakeChromeContext({
    settings,
    overrides: hostBindings ? { hostBindings } : {},
  });
  const DocPageShell = createDocPageShell(ctx);
  return render(<DocPageShell {...page(props)} />);
}

describe("createDocPageShell — reserved desktop TOC column", () => {
  it("reserves the column on a headingless doc when the preference is omitted", () => {
    const html = htmlFor({});
    expect(html).toContain("zd-toc-col");
    expect(html).toContain("data-zd-toc-reserve");
    expect(html).not.toContain('aria-label="Table of contents"');
    expect(html).not.toContain("On this page");
    expect(html).not.toContain("data-zd-mobile-toc");
    expect(html).not.toContain('data-zfb-island="DesktopTocToggle"');
    expect(html).not.toContain(SCRIPT_SET_ATTR);
  });

  it("reserves a generated index and an authored page through the same shell", () => {
    const generated = htmlFor({ kind: "autoIndex", autoIndexLabel: "Section", autoIndexChildren: [] });
    const authored = htmlFor({ kind: "entry", locale: "ja" });
    for (const html of [generated, authored]) {
      expect(html).toContain("data-zd-toc-reserve");
      expect(html).not.toContain('aria-label="Table of contents"');
      expect(html).not.toContain("目次");
    }
  });

  it("uses the available width when reservation is disabled", () => {
    const html = htmlFor({ reserveTocSpace: false });
    expect(html).not.toContain("zd-toc-col");
    expect(html).not.toContain("data-zd-toc-reserve");
    expect(html).not.toContain('aria-label="Table of contents"');
  });

  it("still renders a real TOC when reservation is disabled and headings exist", () => {
    const html = htmlFor({ reserveTocSpace: false, headings: [HEADING] });
    expect(html).toContain("zd-toc-col");
    expect(html).toContain('aria-label="Table of contents"');
    expect(html).toContain("On this page");
    expect(html).toContain("data-zd-mobile-toc");
    expect(html).not.toContain("data-zd-toc-reserve");
  });

  it("suppresses the column for hide_toc even when reservation is on", () => {
    const html = htmlFor({ hideToc: true, reserveTocSpace: true, headings: [HEADING] });
    expect(html).not.toContain("zd-toc-col");
    expect(html).not.toContain("data-zd-toc-reserve");
    expect(html).not.toContain('aria-label="Table of contents"');
    expect(html).not.toContain("data-zd-mobile-toc");
  });

  it("keeps wide independent of the reserved column", () => {
    const html = htmlFor({ contentWide: true, reserveTocSpace: true });
    expect(html).toContain("data-zd-wide");
    expect(html).toContain("data-zd-toc-reserve");
  });

  it("does not insert a package column beside a custom Toc slot", () => {
    function CustomToc() {
      return <nav data-custom-toc>custom</nav>;
    }
    const empty = htmlFor({ reserveTocSpace: true }, {}, { Toc: CustomToc });
    expect(empty).not.toContain("zd-toc-col");
    expect(empty).not.toContain("data-zd-toc-reserve");
    expect(empty).not.toContain("data-custom-toc");

    const withHeadings = htmlFor(
      { reserveTocSpace: false, headings: [HEADING] },
      { tocToggle: true },
      { Toc: CustomToc },
    );
    expect(withHeadings).toContain("data-custom-toc");
    expect(withHeadings).not.toContain("zd-toc-col");
    expect(withHeadings).not.toContain("data-zd-toc-reserve");
    expect(withHeadings).not.toContain(SCRIPT_SET_ATTR);
    expect(withHeadings).not.toContain('data-zfb-island="DesktopTocToggle"');
  });

  it("restores the reader preference for a reserved column without a toggle button", () => {
    const html = htmlFor({ reserveTocSpace: true }, { tocToggle: true });
    expect(html).toContain("data-zd-toc-reserve");
    expect(html).toContain(SCRIPT_SET_ATTR);
    expect(html).not.toContain('data-zfb-island="DesktopTocToggle"');
    expect(html).not.toContain('aria-label="Table of contents"');
  });

  it("ignores stale storage when tocToggle is disabled", () => {
    const html = htmlFor({ reserveTocSpace: true }, { tocToggle: false });
    expect(html).toContain("data-zd-toc-reserve");
    expect(html).not.toContain(SCRIPT_SET_ATTR);
    expect(html).not.toContain('data-zfb-island="DesktopTocToggle"');
  });

  it("keeps the toggle on a real TOC when reservation is disabled", () => {
    const html = htmlFor(
      { reserveTocSpace: false, headings: [HEADING] },
      { tocToggle: true },
    );
    expect(html).toContain('aria-label="Table of contents"');
    expect(html).toContain(SCRIPT_SET_ATTR);
    expect(html).toContain('data-zfb-island="DesktopTocToggle"');
    expect(html).not.toContain("data-zd-toc-reserve");
  });
});
