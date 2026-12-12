import { test, expect } from "./fixtures";
import { appearanceDialog, openAppearanceDialog, THEME_STORAGE_KEY } from "./theme-helpers";
import { expectNaturalFit, measureAppearanceDialog, readScrollState, visibleAppearanceTrigger } from "./appearance-geometry";
import { spaClick } from "./nav-helpers";
import { openMobileDrawer } from "./mobile-drawer-helpers";

const labels = {
  en: { title: "Appearance", light: "Light", dark: "Dark", system: "System", helper: "Follows device · currently " },
  ja: { title: "外観", light: "ライト", dark: "ダーク", system: "システム", helper: "デバイスの設定に従います · 現在は" },
} as const;

for (const locale of ["en", "ja"] as const) {
  const text = labels[locale];
  const doc = `${locale === "ja" ? "/ja" : ""}/docs/getting-started`;
  test.describe(`${locale} Appearance interaction`, () => {
    test("localized names and live device status remain truthful under manual Light", async ({ page }) => {
      await page.emulateMedia({ colorScheme: "dark" });
      await page.addInitScript((key) => localStorage.setItem(key, "light"), THEME_STORAGE_KEY);
      await page.goto(doc);
      const trigger = await visibleAppearanceTrigger(page);
      await expect(trigger).toHaveAttribute("aria-label", `${text.title}: ${text.light}`);
      await openAppearanceDialog(page, trigger, locale);
      const dialog = appearanceDialog(page, locale);
      await expect(dialog.getByRole("radio")).toHaveCount(3);
      await expect(dialog.getByRole("radiogroup", {
        name: locale === "ja" ? "カラーモード" : "Color scheme",
      })).toBeVisible();
      const packs = dialog.locator("[data-switcher-card]");
      await expect(packs.getByRole("button", {
        name: locale === "ja" ? "テーマパック一覧" : "Browse all theme packs",
      })).toBeVisible();
      await expect(packs.getByRole("button", {
        name: locale === "ja" ? "前のテーマ" : "Previous theme pack",
      })).toBeVisible();
      await expect(packs.getByRole("button", {
        name: locale === "ja" ? "次のテーマ" : "Next theme pack",
      })).toBeVisible();
      for (const name of [text.light, text.dark, text.system]) {
        await expect(dialog.getByRole("radio", { name, exact: true })).toHaveCount(1);
      }
      const system = dialog.getByRole("radio", { name: text.system, exact: true });
      await expect(dialog.getByRole("radio", { name: text.light, exact: true })).toHaveAttribute("aria-checked", "true");
      for (const mode of ["dark", "light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: mode });
        await expect(system).toHaveAccessibleName(text.system);
        await expect(system).toHaveAccessibleDescription(`${text.helper}${text[mode]}`);
        await expect(system.locator("[data-zd-device-mode]")).toHaveText(text[mode]);
        await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      }
      expectNaturalFit(await measureAppearanceDialog(dialog, trigger), text.dark);
    });

    for (const drawer of [false, true]) {
      test(`${drawer ? "drawer" : "header"} keyboard changes selection and contains focus without scrolling`, async ({ page }) => {
        await page.setViewportSize(drawer ? { width: 390, height: 844 } : { width: 1440, height: 900 });
        await page.goto(doc);
        if (drawer) await openMobileDrawer(page);
        const trigger = drawer
          ? page.locator('[data-zd-mobile-sidebar] [data-zd-theme-menu] > button[aria-haspopup="dialog"]')
          : await visibleAppearanceTrigger(page);
        await trigger.scrollIntoViewIfNeeded();
        await expect(trigger).not.toHaveAttribute("aria-disabled", "true");
        const dialog = appearanceDialog(page, locale);
        const option = (name: string) => dialog.getByRole("radio", { name, exact: true });
        if (!drawer) await page.evaluate(() => window.scrollTo(0, 200));
        const before = await readScrollState(page);
        if (!drawer) expect(before.windowY).toBeGreaterThan(0);
        await trigger.focus();
        await page.keyboard.press("Enter");
        await expect(option(text.system)).toBeFocused();
        for (const [key, name] of [
          ["ArrowRight", text.light],
          ["ArrowLeft", text.system],
          ["ArrowDown", text.light],
          ["ArrowUp", text.system],
          ["Home", text.light],
          ["End", text.system],
        ] as const) {
          await page.keyboard.press(key);
          await expect(option(name)).toBeFocused();
          await expect(option(name)).toBeChecked();
          await expect(dialog.getByRole("radio", { checked: true })).toHaveCount(1);
          await expect(option(name)).toHaveCSS("outline-width", "2px");
          await expect(trigger).toHaveAttribute("aria-label", `${text.title}: ${name}`);
        }
        await page.keyboard.press("Home");
        await page.keyboard.press("Space");
        await expect(option(text.light)).toBeChecked();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await openAppearanceDialog(page, trigger, locale);
        await expect(option(text.light)).toBeFocused();
        for (const key of ["Tab", "Shift+Tab", "Shift+Tab", "Tab"]) {
          await page.keyboard.press(key);
          await expect(dialog.locator(":focus")).toHaveCount(1);
        }
        await expect(option(text.light)).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(await readScrollState(page)).toEqual(before);
        if (drawer) await expect(page.locator('button[aria-label="Close sidebar"]')).toBeVisible();
      });
    }

    test("outside click and localized navigation dismiss the dialog", async ({ page }) => {
      await page.goto(doc);
      const trigger = await visibleAppearanceTrigger(page);
      await openAppearanceDialog(page, trigger, locale);
      const dialog = appearanceDialog(page, locale);
      await page.mouse.click(4, 4);
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      await openAppearanceDialog(page, trigger, locale);
      expect(await spaClick(page, locale === "ja" ? "/ja/" : "/")).toBe(true);
      await expect(dialog).toBeHidden();
      await expect(page).toHaveURL(new RegExp(locale === "ja" ? "/ja/?$" : "/$"));
    });

    test("200% root text fits without losing localized status", async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.emulateMedia({ colorScheme: "dark" });
      await page.goto(doc);
      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      const trigger = await visibleAppearanceTrigger(page);
      await openAppearanceDialog(page, trigger, locale);
      const geometry = await measureAppearanceDialog(appearanceDialog(page, locale), trigger);
      expectNaturalFit(geometry, text.dark);
      expect(geometry.dialog.width).toBeGreaterThan(236);
    });
  });
}
