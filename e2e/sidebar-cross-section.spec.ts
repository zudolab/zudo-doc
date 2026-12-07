import { test, expect } from "./fixtures";
import { keyboardFocus } from "./accent-helpers";
import { makeDistReader } from "./dist-helper";
import { openMobileDrawer } from "./mobile-drawer-helpers";
import { desktopSidebar } from "./sidebar-helpers";

const { readDistFile } = makeDistReader("sidebar");
const MARK = 'd="M9 3v2m0 9v7M4 5h12l5 4.5-5 4.5H4z"';
const EN = 'Move to another category, "Markdown Features"';
const JA = "別カテゴリ「Markdown Features」へ移動";

async function contrastOf(tooltip: import("@playwright/test").Locator) {
  return tooltip.evaluate((element) => {
    const style = getComputedStyle(element);
    const channels = (value: string) => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) return null;
      context.fillStyle = "#000";
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const lum = (rgb: number[]) => {
      const linear = rgb.map((channel) => {
        const unit = channel / 255;
        return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
    };
    const fg = channels(style.color);
    const bg = channels(style.backgroundColor);
    if (!fg || !bg) return { ratio: 0, color: style.color, background: style.backgroundColor };
    const lighter = Math.max(lum(fg), lum(bg));
    const darker = Math.min(lum(fg), lum(bg));
    return {
      ratio: (lighter + 0.05) / (darker + 0.05),
      color: style.color,
      background: style.backgroundColor,
    };
  });
}

test.describe("cross-section signpost", () => {
  test("SSR marks one card and the sidebar link, and leaves local targets plain", () => {
    const index = readDistFile("docs/content-data/index.html");
    const article = index.slice(index.indexOf("<article"), index.indexOf("</article>"));
    expect(article.match(/data-zd-section-cue=/g)).toHaveLength(1);
    expect(article).toContain(MARK);
    expect(article).toContain(EN);
    expect(article).toContain("Notes that live in another section.");
    expect(article).toContain("/docs/content-data/unrouted/child");
    expect(index).toContain("Signposted page with a very long wrapped title");
    expect(index).not.toContain("Missing page");

    const sibling = readDistFile("docs/content-data/local-sibling/index.html");
    const pager = sibling.slice(sibling.indexOf("data-doc-pager"), sibling.indexOf("</article>"));
    expect(pager.match(/data-zd-section-cue=/g)).toHaveLength(1);
    expect(pager).toContain(EN);

    const alpha = readDistFile("docs/content-data/alpha/index.html");
    const alphaPager = alpha.slice(alpha.indexOf("data-doc-pager"), alpha.indexOf("</article>"));
    expect(alphaPager).not.toContain("data-zd-section-cue");
    expect(alphaPager).toContain("Beta");

    const arrived = readDistFile("docs/markdown-features/index.html");
    expect(arrived).toMatch(/aria-current=page[^>]*href=\/docs\/markdown-features/);
    expect(arrived).not.toMatch(/data-zd-section-cue=/);
  });

  test("desktop hover, keyboard, description, Back and wrapped title", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/docs/content-data/local-sibling/");
    const sidebar = desktopSidebar(page);
    const link = sidebar.getByRole("link", { name: /Signposted page with a very long wrapped title/ });
    await expect(link).toHaveCount(1);
    await expect(sidebar.getByRole("link", { name: "Local sibling", exact: true })).not.toHaveAttribute("data-zd-section-cue", /.+/);
    await expect(sidebar.getByRole("link", { name: "Same owner alias", exact: true })).not.toHaveAttribute("data-zd-section-cue", /.+/);
    await expect(sidebar.getByRole("link", { name: "External reference", exact: true })).not.toHaveAttribute("data-zd-section-cue", /.+/);
    const name = await link.evaluate((element) => element.textContent ?? "");
    expect(name).not.toContain("Move to another category");
    const description = await link.evaluate((element) => {
      const id = element.getAttribute("aria-describedby");
      return id ? document.getElementById(id)?.textContent : "";
    });
    expect(description).toBe(EN);

    const overflow = await link.evaluate((element) => element.scrollWidth <= element.clientWidth + 1);
    expect(overflow).toBe(true);

    await link.hover();
    const tooltip = page.locator("[data-zd-section-cue-tooltip]");
    await expect(tooltip).toHaveText(EN);
    const colors = await contrastOf(tooltip);
    expect(colors.ratio, `${colors.color} on ${colors.background}`).toBeGreaterThanOrEqual(4.5);
    await page.evaluate(() => {
      const root = document.documentElement;
      const styles = getComputedStyle(root);
      const fg = styles.getPropertyValue("--zd-fg");
      const bg = styles.getPropertyValue("--zd-bg");
      root.style.setProperty("--zd-fg", bg);
      root.style.setProperty("--zd-bg", fg);
    });
    const inverted = await contrastOf(tooltip);
    expect(inverted.color).not.toBe(colors.color);
    expect(inverted.ratio, `${inverted.color} on ${inverted.background}`).toBeGreaterThanOrEqual(4.5);

    await page.mouse.move(0, 0);
    await keyboardFocus(page, link);
    await expect(tooltip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tooltip).toBeHidden();
    await expect(link).toBeFocused();

    await link.click();
    await expect(page).toHaveURL(/\/docs\/markdown-features\/?$/);
    const current = desktopSidebar(page).locator('a[aria-current="page"]');
    await expect(current).not.toHaveAttribute("data-zd-section-cue", /.+/);
    await page.goBack();
    await expect(page).toHaveURL(/\/docs\/content-data\/local-sibling\/?$/);
    await expect(desktopSidebar(page).locator("a[data-zd-section-cue]")).toHaveCount(1);

    const pager = page.locator("[data-doc-pager] a[data-zd-section-cue]");
    await expect(pager).toHaveCount(1);
    await expect(pager).toContainText("Markdown notes");
  });

  test("Japanese tooltip uses the localized sentence and the header label", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/ja/docs/content-data/local-sibling/");
    const link = desktopSidebar(page).locator("a[data-zd-section-cue]");
    await expect(link).toHaveCount(1);
    const description = await link.evaluate((element) => {
      const id = element.getAttribute("aria-describedby");
      return id ? document.getElementById(id)?.textContent : "";
    });
    expect(description).toBe(JA);
    await link.hover();
    await expect(page.locator("[data-zd-section-cue-tooltip]")).toHaveText(JA);
  });

  test("mobile drawer keeps the mark, Escape stays inside it, and the first tap navigates", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/docs/content-data/");
    const cards = page.locator("article nav.grid:not([data-doc-pager]) a");
    await expect(cards).toHaveCount(6);
    await expect(page.locator("article nav.grid:not([data-doc-pager]) a[data-zd-section-cue]")).toHaveCount(1);
    await expect(page.locator('article a[href*="unrouted/child"]')).not.toHaveAttribute("data-zd-section-cue", /.+/);

    await openMobileDrawer(page);
    const drawer = page.locator("[data-zd-mobile-sidebar]");
    const link = drawer.locator("a[data-zd-section-cue]");
    await expect(link).toHaveCount(1);
    await keyboardFocus(page, link);
    const tooltip = page.locator("[data-zd-section-cue-tooltip]");
    await expect(tooltip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tooltip).toBeHidden();
    await expect(page.getByRole("button", { name: "Close sidebar", exact: true })).toBeVisible();
    await expect(link).toBeFocused();

    await link.click();
    await expect(page).toHaveURL(/\/docs\/markdown-features\/?$/);
    await openMobileDrawer(page);
    await expect(page.locator('[data-zd-mobile-sidebar] a[aria-current="page"]')).not.toHaveAttribute("data-zd-section-cue", /.+/);
    await page.goBack();
    await expect(page).toHaveURL(/\/docs\/content-data\/?$/);
    await openMobileDrawer(page);
    await expect(page.locator("[data-zd-mobile-sidebar] a[data-zd-section-cue]")).toHaveCount(1);
  });

});

test.describe("cross-section signpost touch", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("a touch tap follows the signposted link immediately", async ({ page }) => {
    await page.goto("/docs/content-data/local-sibling/");
    await openMobileDrawer(page);
    await page.locator("[data-zd-mobile-sidebar] a[data-zd-section-cue]").tap();
    await expect(page).toHaveURL(/\/docs\/markdown-features\/?$/);
    await expect(page.locator("[data-zd-section-cue-tooltip]")).toBeHidden();
  });
});
