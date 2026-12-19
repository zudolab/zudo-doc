import { expect, type Page } from "@playwright/test";

/**
 * Geometry helpers for the viewport-aware footer layout (zudolab/zudo-doc#4955):
 * a short page fills exactly one viewport with the footer on its bottom edge,
 * and a long page keeps the footer in normal flow after its content.
 */

export interface FooterGeometry {
  scrollHeight: number;
  clientHeight: number;
  footerTop: number;
  footerBottom: number;
  contentBottom: number;
  tocHeight: number | null;
}

export async function readFooterGeometry(page: Page): Promise<FooterGeometry> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const scroller = document.scrollingElement;
    const footer = document.querySelector("footer[data-footer]");
    const article = document.querySelector("main article");
    if (!scroller || !footer || !article) throw new Error("doc layout is missing the scroller, footer, or article");
    const toc = document.querySelector("nav[data-zd-toc]");
    const tocRect = toc?.getBoundingClientRect();
    const footerRect = footer.getBoundingClientRect();
    return {
      scrollHeight: scroller.scrollHeight,
      clientHeight: scroller.clientHeight,
      footerTop: footerRect.top + window.scrollY,
      footerBottom: footerRect.bottom + window.scrollY,
      contentBottom: article.getBoundingClientRect().bottom + window.scrollY,
      tocHeight: tocRect && tocRect.height > 0 ? tocRect.height : null,
    };
  });
}

export function expectViewportFilled(geometry: FooterGeometry, label: string): void {
  expect(geometry.scrollHeight, `${label}: no scroll range`).toBeLessThanOrEqual(geometry.clientHeight + 1);
  expect(Math.abs(geometry.footerBottom - geometry.clientHeight), `${label}: footer bottom on viewport bottom`).toBeLessThanOrEqual(1);
  expect(geometry.contentBottom, `${label}: content ends above the footer`).toBeLessThanOrEqual(geometry.footerTop + 1);
}

export function expectFooterAfterContent(geometry: FooterGeometry, label: string): void {
  expect(geometry.scrollHeight, `${label}: page scrolls`).toBeGreaterThan(geometry.clientHeight + 1);
  expect(geometry.contentBottom, `${label}: content ends above the footer`).toBeLessThanOrEqual(geometry.footerTop + 1);
  expect(Math.abs(geometry.footerBottom - geometry.scrollHeight), `${label}: footer ends the document`).toBeLessThanOrEqual(1);
}
