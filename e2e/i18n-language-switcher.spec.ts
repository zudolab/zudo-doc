import { test, expect } from "./fixtures";
import { spaClick } from "./nav-helpers";
import type { Page } from "@playwright/test";

// The i18n fixture uses zudo-doc's default trailing-slash output. Keep route
// expectations in the exact emitted href form so the SPA rewire assertions
// verify canonical links instead of relying on preview-server redirects.
const PAGE_EN = "/docs/getting-started/";
const PAGE_DE = "/de/docs/getting-started/";
const DEFAULT_ONLY_PAGE = "/docs/default-only/";
const SWITCHER = "[data-header-right] [data-language-switcher]";

// Desktop viewport so the language dialog is rendered in the header and
// all three configured labels can be inspected together.
test.use({ viewport: { width: 1280, height: 900 } });

async function languageLabels(page: Page): Promise<string[]> {
  return page
    .locator(`${SWITCHER} [data-language-menu] li`)
    .allTextContents()
    .then((labels: string[]) => labels.map((label) => label.trim()));
}

test.describe("i18n language dialog: EN + JA + DE", () => {
  test("shows configured labels in order and navigates through the visible DE link", async ({
    page,
  }) => {
    await page.goto(PAGE_EN, { waitUntil: "domcontentloaded" });

    const switcher = page.locator(SWITCHER);
    const toggle = switcher.locator("[data-language-toggle]");
    const menu = switcher.locator("[data-language-menu]");
    await expect(switcher).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(menu).toBeVisible();
    expect(await languageLabels(page)).toEqual(["English", "日本語", "Deutsch"]);
    await expect(menu.locator('[aria-current="page"]')).toHaveAttribute(
      "lang",
      "en",
    );
    await expect(menu.locator('a[lang="en"]')).toHaveCount(0);

    // This is a real visible-anchor click. The destination proves that the
    // configured DE label is not merely decorative or a stale hidden link.
    const deLink = menu.locator('a[lang="de"]');
    await expect(deLink).toBeVisible();
    await expect(deLink).toHaveAttribute("href", PAGE_DE);
    await Promise.all([page.waitForURL(/\/de\/docs\/getting-started\/?$/), deLink.click()]);
    await expect(page.locator("h1")).toHaveText("Erste Schritte");

    const postSwapMenu = page.locator(`${SWITCHER} [data-language-menu]`);
    await expect(page.locator(`${SWITCHER} [data-language-toggle]`)).toContainText("DE");
    await expect(postSwapMenu.locator('[aria-current="page"]')).toHaveAttribute(
      "lang",
      "de",
    );
    await expect(postSwapMenu.locator('a[lang="de"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Sprache", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Sprache" })).toBeVisible();
    await page.keyboard.press("Home");
    await expect(postSwapMenu.locator('a[lang="en"]')).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(PAGE_EN + "$"));
    await expect(page.locator(SWITCHER).locator("[data-language-toggle]")).toHaveText("EN");
  });

  test("supports click toggle, outside click, Escape focus restore, and normal Tab movement", async ({
    page,
  }) => {
    await page.goto(PAGE_EN, { waitUntil: "domcontentloaded" });

    const switcher = page.locator(SWITCHER);
    const toggle = switcher.locator("[data-language-toggle]");
    const menu = switcher.locator("[data-language-menu]");

    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(menu).toBeVisible();

    // A click outside the dialog must close it without changing the URL.
    await page.mouse.click(8, 8);
    await expect(page).toHaveURL(new RegExp(PAGE_EN + "$"));
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(menu).toBeHidden();

    // Escape closes an open dialog and returns focus to its trigger.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toBeFocused();

    // Once opened, ordinary Tab navigation reaches the first inactive locale
    // anchor in document order; no custom keyboard trap is needed.
    await toggle.click();
    const firstLocaleLink = menu.locator("a[lang]").first();
    await page.keyboard.press("Tab");
    await expect(firstLocaleLink).toBeFocused();
    await expect(firstLocaleLink).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(menu.locator('a[lang="de"]')).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(firstLocaleLink).toBeFocused();
  });

  test("closes and rewires live hrefs across repeated same-locale SPA swaps", async ({
    page,
  }) => {
    await page.goto(PAGE_EN, { waitUntil: "domcontentloaded" });

    const cases = [
      {
        path: "/docs/guides/",
        ja: "/ja/docs/guides/",
        de: "/de/docs/guides/",
      },
      {
        path: "/docs/guides/writing-docs/",
        ja: "/ja/docs/guides/writing-docs/",
        de: "/de/docs/guides/writing-docs/",
      },
    ];

    for (const target of cases) {
      const switcher = page.locator(SWITCHER);
      const toggle = switcher.locator("[data-language-toggle]");
      const menu = switcher.locator("[data-language-menu]");

      // Leave the dialog open when navigation starts. The persisted
      // header's after-swap refresh must close/reset it before re-wiring.
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
      expect(await spaClick(page, target.path)).toBe(true);
      await page.waitForURL((url) => url.pathname === target.path, { timeout: 5000 });

      const postToggle = page.locator(`${SWITCHER} [data-language-toggle]`);
      const postMenu = page.locator(`${SWITCHER} [data-language-menu]`);
      await expect(postToggle).toHaveAttribute("aria-expanded", "false");
      await expect(postMenu).toBeHidden();
      await expect(page.locator(`${SWITCHER} a[lang="ja"]`)).toHaveAttribute(
        "href",
        target.ja,
      );
      await expect(page.locator(`${SWITCHER} a[lang="de"]`)).toHaveAttribute(
        "href",
        target.de,
      );

      // A single click after repeated swaps must open the menu. If the init
      // script had accumulated document listeners, one event would toggle it
      // twice and leave aria-expanded false.
      await postToggle.click();
      await expect(postToggle).toHaveAttribute("aria-expanded", "true");
      await expect(postMenu).toBeVisible();
      await postMenu.getByRole("button", { name: "Close" }).click();
      await expect(postToggle).toHaveAttribute("aria-expanded", "false");
      await expect(postToggle).toBeFocused();
    }
  });
});

test.describe("i18n language dialog: mobile drawer", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens the dialog inside the drawer and restores focus without closing the drawer", async ({ page, assertNoConsoleErrors }) => {
    await page.goto(PAGE_EN, { waitUntil: "domcontentloaded" });

    const openSidebar = page.getByRole("button", { name: "Open sidebar" });
    await expect(openSidebar).toBeVisible();
    await openSidebar.click();

    const mobileSidebar = page.locator("aside[data-zd-mobile-sidebar]");
    await expect(mobileSidebar).toBeVisible();
    const trigger = mobileSidebar.getByRole("button", { name: "Language", exact: true });
    await trigger.click();
    const dialog = mobileSidebar.getByRole("dialog", { name: "Language" });
    await expect(dialog.locator('[aria-current="true"]')).toHaveText("English");
    await expect(dialog.getByRole("link", { name: "日本語" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Deutsch" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByRole("link", { name: "日本語" }).click();
    await expect(page).toHaveURL(/\/ja\/docs\/getting-started\/$/);
    await page.getByRole("button", { name: "サイドバーを開く" }).click();
    await mobileSidebar.getByRole("button", { name: "言語", exact: true }).click();
    await expect(mobileSidebar.getByRole("dialog", { name: "言語" })).toBeVisible();
    await expect(mobileSidebar.locator('a[lang="en"]')).toHaveAttribute("href", PAGE_EN);
    assertNoConsoleErrors();
  });

  test("suppresses the dialog and inactive footer links on a default-locale-only page", async ({
    page,
  }) => {
    await page.goto(DEFAULT_ONLY_PAGE, { waitUntil: "domcontentloaded" });

    await expect(page.locator(SWITCHER)).toHaveCount(0);
    const openSidebar = page.getByRole("button", { name: "Open sidebar" });
    await expect(openSidebar).toBeVisible();
    await openSidebar.click();

    const mobileSidebar = page.locator("aside[data-zd-mobile-sidebar]");
    await expect(mobileSidebar).toBeVisible();
    await expect(mobileSidebar.locator("[data-language-toggle]")).toHaveCount(0);
    await expect(mobileSidebar.locator("a[lang]")).toHaveCount(0);
  });
});

test.describe("i18n language dialog: no JavaScript", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("hover and focus/Tab expose usable locale links", async ({ browser }) => {
    const context = await browser.newContext({
      baseURL: "http://localhost:4501",
      viewport: { width: 1280, height: 900 },
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    try {
      await page.goto(PAGE_EN, { waitUntil: "domcontentloaded" });

      const switcher = page.locator(SWITCHER);
      const toggle = switcher.locator("[data-language-toggle]");
      const menu = switcher.locator("[data-language-menu]");
      const deLink = menu.locator('a[lang="de"]');

      // The CSS hover rule is the no-JS dialog path.
      await expect(menu).toBeHidden();
      await switcher.hover();
      await expect(menu).toBeVisible();
      await expect(deLink).toBeVisible();

      // Focusing the static button activates :focus-within; normal Tab
      // then reaches a visible anchor in menu order.
      await toggle.focus();
      await expect(menu).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(menu.locator("a[lang]").first()).toBeFocused();
      await expect(deLink).toBeVisible();

      // Only click after visibility has been asserted: this is a real
      // no-JS navigation through the visible DE anchor, not a hidden-anchor
      // programmatic click.
      await Promise.all([page.waitForURL(/\/de\/docs\/getting-started\/?$/), deLink.click()]);
      await expect(page.locator("h1")).toHaveText("Erste Schritte");
    } finally {
      await context.close();
    }
  });
});

for (const mobile of [false, true]) {
  test(`localized errors in the ${mobile ? "drawer" : "header"} survive history and reverse selection`, async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 390, height: 844 });
    const switcher = page.locator(mobile ? "aside[data-zd-mobile-sidebar] [data-language-switcher]" : SWITCHER);
    const missing = "/ja/docs/no-such-page-5004/";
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
    await openLanguage("en");
    const ja = switcher.locator('a[lang="ja"]');
    await expect(ja).toHaveAttribute("href", "/ja/404/");
    await ja.click();
    await expect(page).toHaveURL(/\/ja\/404\/$/);
    await expect(page.locator(".zd-not-found p")).toHaveText("ページが見つかりませんでした。");
    await page.reload();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(missing + "$"));
    await expect(page.locator(".zd-not-found p")).toHaveText("Page not found.");
    await page.goForward();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page).toHaveTitle(/^ページが見つかりません/);
    await expect(page.locator(".zd-not-found a")).toHaveAttribute("href", "/ja/");
    const current = await openLanguage("ja");
    await current.click();
    await expect(page).toHaveURL(/\/ja\/404\/$/);
    await openLanguage("ja");
    const en = switcher.locator('a[lang="en"]');
    await expect(en).toHaveAttribute("href", "/404/");
    await en.click();
    await expect(page).toHaveURL(/\/404\/?$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".zd-not-found a")).toHaveAttribute("href", "/");
    await expect(ja).toHaveAttribute("href", "/ja/404/");
  });
}

test("the persisted header returns to normal locale URLs on recovery", async ({ page }) => {
  await page.goto("/ja/404/");
  const en = page.locator(`${SWITCHER} a[lang="en"]`);
  await expect(en).toHaveAttribute("href", "/404/");
  expect(await spaClick(page, "/ja/")).toBe(true);
  await expect(page.locator(".zd-not-found")).toHaveCount(0);
  await expect(en).toHaveAttribute("href", "/");
  await page.goBack();
  await expect(page.locator(".zd-not-found")).toBeVisible();
  await expect(en).toHaveAttribute("href", "/404/");
});
