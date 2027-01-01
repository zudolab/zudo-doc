import { test, expect } from "./fixtures";
import { drawerCloseButton, mobileSidebar, openMobileDrawer } from "./mobile-drawer-helpers";
import { spaClickSelector } from "./nav-helpers";
import {
  APPEARANCE_TRIGGERS,
  appearanceDialog,
  openAppearanceDialog,
  waitForStoredThemePreference,
  type ThemePreference,
} from "./theme-helpers";

const labels = {
  en: { appearance: "Appearance", system: "System", light: "Light", dark: "Dark", language: "Language" },
  ja: { appearance: "外観", system: "システム", light: "ライト", dark: "ダーク", language: "言語" },
};
type Locale = keyof typeof labels;

for (const drawer of [false, true]) {
  test(`localized 404 keeps appearance and swap navigation in the ${drawer ? "drawer" : "header"}`, async ({ page }) => {
    await page.setViewportSize(drawer ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: "dark" });
    const html = page.locator("html");
    const controls = drawer ? mobileSidebar(page) : page.locator("[data-header-right]");
    const trigger = controls.locator(APPEARANCE_TRIGGERS);
    const language = controls.locator("[data-language-toggle]");
    const menu = controls.locator("[data-language-menu]");
    const recovery = page.locator(".zd-not-found a");

    async function expectRouter() {
      for (const [name, content] of [
        ["zfb-view-transitions-enabled", "true"],
        ["zfb-view-transitions-fallback", "swap"],
        ["zfb-preserve-html-attrs", "data-sidebar-hidden data-theme data-theme-pack style data-toc-hidden data-asset-details-hidden"],
      ] as const) {
        const meta = page.locator(`head meta[name="${name}"]`);
        await expect(meta).toHaveCount(1);
        await expect(meta).toHaveAttribute("content", content);
      }
    }

    async function expectError(locale: Locale, preference: ThemePreference) {
      const text = labels[locale];
      await expect(page).toHaveURL(locale === "en" ? "/404" : "/ja/404/");
      await expect(html).toHaveAttribute("lang", locale);
      await expect(page.locator(".zd-not-found p")).toHaveText(
        locale === "en" ? "Page not found." : "ページが見つかりませんでした。",
      );
      await expect(recovery).toHaveAttribute("href", locale === "en" ? "/" : "/ja/");
      await expectRouter();
      await expect(trigger).toHaveAttribute("aria-label", `${text.appearance}: ${text[preference]}`);
      await expect(menu.locator("a[lang]")).toHaveAttribute("href", locale === "en" ? "/ja/404" : "/404");
    }

    async function choose(locale: Locale, preference: ThemePreference) {
      if (drawer) await openMobileDrawer(page);
      await trigger.scrollIntoViewIfNeeded();
      await openAppearanceDialog(page, trigger, locale);
      const dialog = appearanceDialog(page, locale);
      const option = dialog.getByRole("radio", { name: labels[locale][preference], exact: true });
      await option.click();
      await expect(option).toBeChecked();
      await waitForStoredThemePreference(page, preference);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      if (drawer) await expect(drawerCloseButton(page)).toBeVisible();
    }

    async function switchLanguage(from: Locale, to: Locale) {
      if (drawer) await openMobileDrawer(page);
      await expect(language).toHaveAccessibleName(labels[from].language);
      await language.click();
      const current = menu.locator(`button[lang="${from}"]`);
      await expect(current).toHaveAttribute("aria-current", drawer ? "true" : "page");
      await expect(current).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(language).toBeFocused();
      if (drawer) await expect(drawerCloseButton(page)).toBeVisible();
      await language.click();
      await menu.locator(`a[lang="${to}"]`).click();
    }

    await page.goto("/404");
    await expectError("en", "system");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await choose("en", "light");
    await expect(html).toHaveAttribute("data-theme", "light");
    await switchLanguage("en", "ja");
    await expectError("ja", "light");
    await expect(html).toHaveAttribute("data-theme", "light");
    await choose("ja", "dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await page.reload();
    await expectError("ja", "dark");
    await expect(html).toHaveAttribute("data-theme", "dark");
    await choose("ja", "system");
    await expect(html).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveAttribute("data-theme", "dark");
    if (drawer) await drawerCloseButton(page).click();

    // Require a real same-locale router swap and refreshed persisted links.
    await expect(recovery).toBeVisible();
    await expect(recovery).toHaveText("ホームに戻る");
    expect(await spaClickSelector(page, ".zd-not-found a")).toBe(true);
    await expect(page).toHaveURL("/ja/");
    await expect(page.locator(".zd-not-found")).toHaveCount(0);
    await expect(menu.locator('a[lang="en"]')).toHaveAttribute("href", "/");
    await expectRouter();
    await page.goBack();
    await expectError("ja", "system");
    await page.goForward();
    await expect(page).toHaveURL("/ja/");
    await expect(menu.locator('a[lang="en"]')).toHaveAttribute("href", "/");
    await page.goBack();
    await expectError("ja", "system");
    await switchLanguage("ja", "en");
    await expectError("en", "system");
    await expect(html).toHaveAttribute("data-theme", "dark");
  });
}
