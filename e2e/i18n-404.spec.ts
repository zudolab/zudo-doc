import { test, expect } from "@playwright/test";

for (const mobile of [false, true]) {
  test(`localized errors in the ${mobile ? "drawer" : "header"} survive history and reverse selection`, async ({ page }) => {
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 });
    const container = mobile ? "aside[data-zd-mobile-sidebar]" : "[data-header-right]";
    const switcher = page.locator(container).locator("[data-language-switcher]");
    const missing = "/ja/docs/no-such-page-5004/";
    // Chromium logs a network error for the intentionally missing document.
    // Check its URL and status locally, without allowlisting 404s on other pages.
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => {
      if (message.type() !== "error") return;
      const url = message.location().url;
      if (URL.canParse(url) && new URL(url).pathname === missing &&
          /^Failed to load resource: the server responded with a status of 404/.test(message.text())) return;
      errors.push(message.text());
    });
    const response = await page.goto(missing);
    expect(response?.status()).toBe(404);
    expect(new URL(page.url()).pathname).toBe(missing);

    async function openLanguage(locale: "en" | "ja") {
      if (mobile) {
        const sidebar = page.locator("aside[data-zd-mobile-sidebar]");
        if ((await sidebar.getAttribute("inert")) !== null) {
          await page.getByRole("button", { name: locale === "en" ? "Open sidebar" : "サイドバーを開く" }).click();
        }
      }
      await switcher.locator("[data-language-toggle]").click();
      const current = switcher.locator("[aria-current]");
      await expect(current).toHaveAttribute("lang", locale);
      await expect(switcher.locator(`a[lang="${locale}"]`)).toHaveCount(0);
      return current;
    }

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".zd-not-found a")).toHaveAttribute("href", "/");
    await openLanguage("en");
    // The fixture emits slashless links. The adapter canonicalizes the nested index.
    const ja = switcher.locator('a[lang="ja"]');
    await expect(ja).toHaveAttribute("href", "/ja/404");
    await ja.click();
    await expect(page).toHaveURL("/ja/404/");
    await expect(page.locator(".zd-not-found p")).toHaveText("ページが見つかりませんでした。");
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(switcher.locator('a[lang="en"]')).toHaveAttribute("href", "/404");
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(missing + "$"));
    await expect(page.locator(".zd-not-found p")).toHaveText("Page not found.");
    await expect(ja).toHaveAttribute("href", "/ja/404");
    await page.goForward();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page).toHaveTitle(/^ページが見つかりません/);
    await expect(page.locator(".zd-not-found a")).toHaveAttribute("href", "/ja/");
    const current = await openLanguage("ja");
    await current.click();
    await expect(page).toHaveURL("/ja/404/");
    await openLanguage("ja");
    const en = switcher.locator('a[lang="en"]');
    await expect(en).toHaveAttribute("href", "/404");
    await en.click();
    await expect(page).toHaveURL("/404");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".zd-not-found a")).toHaveAttribute("href", "/");
    await expect(ja).toHaveAttribute("href", "/ja/404");
    expect(errors).toEqual([]);
  });
}
