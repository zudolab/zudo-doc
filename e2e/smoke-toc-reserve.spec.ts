import { test, expect } from "./fixtures";

/**
 * `tocToggle` is off in the smoke fixture. A stored collapsed preference must
 * not release the reserved desktop column or hide a real TOC.
 */

const HEADINGLESS = "/docs/guides/toc-reserve-headingless";
const WITH_TOC = "/docs/guides/toc-test";
const TOC_STORAGE_KEY = "zudo-doc-toc-visible";
const DESKTOP = { width: 1440, height: 900 };

test.describe("TOC reservation with the reader toggle disabled", () => {
  test("stale collapsed storage does not override the reserved column or a real TOC", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.addInitScript((key) => {
      localStorage.setItem(key, "false");
    }, TOC_STORAGE_KEY);

    await page.goto(HEADINGLESS, { waitUntil: "load" });
    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), TOC_STORAGE_KEY))
      .toBe("false");
    await expect
      .poll(() => page.evaluate(() => document.documentElement.hasAttribute("data-toc-hidden")))
      .toBe(false);
    await expect(page.locator("[data-zd-toc-reserve]")).toHaveCount(1);
    await expect(page.locator("nav[data-zd-toc]")).toHaveCount(0);
    await expect(page.locator("[data-zd-mobile-toc]")).toHaveCount(0);
    await expect(page.locator(".zd-desktop-toc-toggle")).toHaveCount(0);
    const reservedWidth = await page.locator(".zd-toc-col").evaluate((el) => el.getBoundingClientRect().width);
    console.log("toggle-disabled reserved width", reservedWidth);
    expect(reservedWidth).toBeGreaterThan(200);

    await page.goto(WITH_TOC, { waitUntil: "load" });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.hasAttribute("data-toc-hidden")))
      .toBe(false);
    await expect(page.locator("nav[data-zd-toc]")).toHaveCount(1);
    await expect(page.locator("[data-zd-toc-reserve]")).toHaveCount(0);
    await expect(page.locator(".zd-desktop-toc-toggle")).toHaveCount(0);
    const tocWidth = await page.locator(".zd-toc-col").evaluate((el) => el.getBoundingClientRect().width);
    console.log("toggle-disabled real TOC width", tocWidth);
    expect(tocWidth).toBeGreaterThan(200);
    expect(Math.abs(tocWidth - reservedWidth)).toBeLessThanOrEqual(1);
  });
});
