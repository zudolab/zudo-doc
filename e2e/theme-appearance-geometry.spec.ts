import { test, expect } from "./fixtures";
import { appearanceDialog, appearanceTriggers, openAppearanceDialog } from "./theme-helpers";
import {
  classicScrollbarGutter,
  expectNaturalFit,
  measureAppearanceDialog,
  readScrollState,
  visibleAppearanceTrigger,
} from "./appearance-geometry";

// Playwright's headless Chromium hides scrollbars by default; drop that flag so
// the popup and page render real space-taking scrollbars (#4567). launchOptions
// is worker-scoped, so it must be set at the file top level.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

test.describe("Appearance popup geometry with classic scrollbars", () => {
  for (const locale of ["en", "ja"] as const) {
    for (const [width, height] of [[1440, 900], [390, 844], [320, 568], [568, 320]] as const) {
      for (const scheme of ["light", "dark"] as const) {
        test(`${locale} ${width}x${height} ${scheme}: segments fit without clipping and pack controls stay reachable`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          await page.emulateMedia({ colorScheme: scheme });
          await page.goto(`${locale === "ja" ? "/ja" : ""}/docs/getting-started`, { waitUntil: "load" });
          expect(await classicScrollbarGutter(page)).toBeGreaterThan(0);
          await expect(appearanceTriggers(page).first()).not.toHaveAttribute("aria-disabled", "true", { timeout: 10000 });

          const trigger = await visibleAppearanceTrigger(page);
          const before = await readScrollState(page);
          await openAppearanceDialog(page, trigger, locale);
          const pack = appearanceDialog(page, locale).locator("[data-switcher-card]");
          await expect(pack).toBeVisible();
          const geometry = await measureAppearanceDialog(appearanceDialog(page, locale), trigger);
          expectNaturalFit(geometry, locale === "ja" ? (scheme === "dark" ? "ダーク" : "ライト") : (scheme === "dark" ? "Dark" : "Light"));
          const { dialog, viewport } = geometry;
          expect(Math.abs(dialog.left + dialog.right - viewport.width)).toBeLessThanOrEqual(1);
          expect(Math.abs(dialog.top + dialog.bottom - viewport.height)).toBeLessThanOrEqual(1);
          const lastControl = pack.getByRole("button").last();
          await lastControl.scrollIntoViewIfNeeded();
          await expect(lastControl).toBeInViewport({ ratio: 1 });
          await page.keyboard.press("Escape");
          await expect(appearanceDialog(page, locale)).toBeHidden();
          await expect(trigger).toBeFocused();
          expect(await readScrollState(page)).toEqual(before);
        });
      }
    }
  }
});
