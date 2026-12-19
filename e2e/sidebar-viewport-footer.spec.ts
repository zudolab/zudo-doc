import { test, expect } from "@playwright/test";
import { expectViewportFilled, readFooterGeometry } from "./viewport-footer-helpers";

/**
 * Viewport-aware footer layout with the sidebar toggle and the sticky desktop
 * TOC (zudolab/zudo-doc#4955). The TOC is capped by max-height, so it cannot
 * stretch a short page past the viewport.
 */

const WITH_TOC = "/docs/guides/toc-space/with-toc";
const SIDEBAR_STORAGE_KEY = "zudo-doc-sidebar-visible";

test.describe("Viewport-aware footer layout (sidebar fixture)", () => {
  for (const viewport of [
    { width: 1440, height: 1200 },
    { width: 1280, height: 1200 },
    { width: 1279, height: 1200 },
  ]) {
    test(`a short TOC page fills one viewport at ${viewport.width}x${viewport.height}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(WITH_TOC, { waitUntil: "load" });
      const geometry = await readFooterGeometry(page);
      expectViewportFilled(geometry, `${WITH_TOC} ${viewport.width}x${viewport.height}`);
      if (viewport.width >= 1280) {
        expect(geometry.tocHeight).not.toBeNull();
        expect(geometry.tocHeight!).toBeLessThan(geometry.footerTop);
      }
    });
  }

  test("a collapsed desktop sidebar still fills one viewport", async ({ page }) => {
    await page.addInitScript((key) => localStorage.setItem(key, "false"), SIDEBAR_STORAGE_KEY);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(WITH_TOC, { waitUntil: "load" });
    await expect(page.locator("html")).toHaveAttribute("data-sidebar-hidden", "");
    expectViewportFilled(await readFooterGeometry(page), "collapsed sidebar");
  });
});
