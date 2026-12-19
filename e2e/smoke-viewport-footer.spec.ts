import { test, expect } from "@playwright/test";
import { spaClick } from "./nav-helpers";
import { expectFooterAfterContent, expectViewportFilled, readFooterGeometry } from "./viewport-footer-helpers";

/**
 * Viewport-aware footer layout (zudolab/zudo-doc#4955): short pages fill one
 * viewport with the footer on its bottom edge; long pages keep the footer in
 * flow after their content. Short-page viewports are tall enough for this
 * fixture's footer; both sides of the lg (1024px) and xl (1280px) layout
 * breakpoints are covered.
 */

const SHORT = "/docs/guides/page-1";
const HIDDEN_SIDEBAR = "/docs/guides/hidden-sidebar";
const LONG = "/docs/footer-scroll-long";
const MISSING = "/docs/no-such-page-viewport-footer";

const SHORT_VIEWPORTS = [
  { width: 1440, height: 1200 },
  { width: 1280, height: 1100 },
  { width: 1279, height: 1100 },
  { width: 1024, height: 1100 },
  { width: 1023, height: 1100 },
  { width: 390, height: 1200 },
];

const LONG_VIEWPORTS = [
  { width: 1440, height: 1000 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];

test.describe("Viewport-aware footer layout", () => {
  for (const viewport of SHORT_VIEWPORTS) {
    test(`short pages fill one viewport at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      for (const path of [SHORT, HIDDEN_SIDEBAR]) {
        await page.goto(path, { waitUntil: "load" });
        expectViewportFilled(await readFooterGeometry(page), `${path} ${viewport.width}x${viewport.height}`);
      }
      const response = await page.goto(MISSING, { waitUntil: "load" });
      expect(response?.status()).toBe(404);
      await expect(page.locator("h1", { hasText: "404" })).toBeVisible();
      expectViewportFilled(await readFooterGeometry(page), `404 ${viewport.width}x${viewport.height}`);
    });
  }

  for (const viewport of LONG_VIEWPORTS) {
    test(`a long page keeps the footer in flow at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(LONG, { waitUntil: "load" });
      expectFooterAfterContent(await readFooterGeometry(page), LONG);
    });
  }

  test("short → long → short client navigation and resizes keep the layout", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1200 });
    await page.goto(SHORT, { waitUntil: "load" });
    expectViewportFilled(await readFooterGeometry(page), "initial short");

    expect(await spaClick(page, LONG)).toBe(true);
    await expect(page.locator("main h1", { hasText: "Footer Scroll Long" })).toBeVisible();
    expectFooterAfterContent(await readFooterGeometry(page), "SPA long");

    expect(await spaClick(page, SHORT)).toBe(true);
    await expect(page.locator("main h1", { hasText: "Writing Docs" })).toBeVisible();
    expectViewportFilled(await readFooterGeometry(page), "SPA short");

    await page.setViewportSize({ width: 1600, height: 1400 });
    expectViewportFilled(await readFooterGeometry(page), "resized taller");

    await page.setViewportSize({ width: 1024, height: 500 });
    expectFooterAfterContent(await readFooterGeometry(page), "resized shorter than the content");
  });
});
