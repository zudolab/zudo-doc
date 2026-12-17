import { test, expect } from "./fixtures";
import { desktopSidebar } from "./sidebar-helpers";
import { mobileSidebar, openMobileDrawer } from "./mobile-drawer-helpers";

const island = '[data-zfb-island="SiteTreeNav"]';

function siteTreeHtml(html: string): string[] {
  return [...html.matchAll(/<nav\b[^>]*data-site-nav(?:=true)?[^>]*>[\s\S]*?<\/nav>/g)]
    .map((match) => match[0]);
}

function expectClosedInSsr(nav: string, localePrefix: string, rootLabel: string): void {
  expect(nav).toMatch(/aria-label="Expand Sub A"[^>]*aria-expanded=false/);
  expect(nav).toContain(`href=${localePrefix}/docs/guides/sub-a`);
  expect(nav).not.toContain(`href=${localePrefix}/docs/guides/sub-a/page-1`);
  expect(nav).toMatch(new RegExp(`aria-label="Collapse ${rootLabel}"[^>]*aria-expanded=true`));
}

for (const route of ["/", "/ja/"]) {
  test(`configured nested category stays closed across homepage hydration: ${route}`, async ({ page, request, assertNoConsoleErrors }) => {
    const response = await request.get(route);
    expect(response.ok()).toBe(true);
    const html = await response.text();
    const navs = siteTreeHtml(html);
    expect(navs).toHaveLength(1);
    const localePrefix = route === "/" ? "" : "/ja";
    const rootLabel = route === "/" ? "Guides" : "ガイド";
    expectClosedInSsr(navs[0]!, localePrefix, rootLabel);

    await page.goto(route);
    const siteTree = page.locator(island);
    await expect(siteTree).toHaveAttribute("data-zfb-island-mounted", "");
    await expect(siteTree.getByRole("button", { name: "Expand Sub A" })).toHaveAttribute("aria-expanded", "false");
    await expect(siteTree.getByRole("button", { name: `Collapse ${rootLabel}` })).toHaveAttribute("aria-expanded", "true");
    const childPage = siteTree.locator(`a[href="${localePrefix}/docs/guides/sub-a/page-1"]`);
    await expect(childPage).toHaveCount(0);
    await expect(siteTree.getByRole("link", { name: "Sub A" })).toBeVisible();

    await siteTree.getByRole("button", { name: "Expand Sub A" }).click();
    await expect(childPage).toBeVisible();
    await siteTree.getByRole("button", { name: "Collapse Sub A" }).click();
    await expect(childPage).toHaveCount(0);
    assertNoConsoleErrors();
  });
}

test("both MDX aliases inherit the configured initial state", async ({ page, request, assertNoConsoleErrors }) => {
  const route = "/ja/docs/guides/writing-docs/";
  const response = await request.get(route);
  expect(response.ok()).toBe(true);
  const html = await response.text();
  const navs = siteTreeHtml(html);
  expect(navs).toHaveLength(2);
  for (const nav of navs) expectClosedInSsr(nav, "/ja", "ガイド");

  await page.goto(route);
  const siteTrees = page.locator(island);
  await expect(siteTrees).toHaveCount(2);
  for (const siteTree of await siteTrees.all()) {
    await expect(siteTree).toHaveAttribute("data-zfb-island-mounted", "");
    await expect(siteTree.getByRole("button", { name: "Expand Sub A" })).toHaveAttribute("aria-expanded", "false");
  }
  assertNoConsoleErrors();
});

for (const prefix of ["", "/ja"]) {
  test(`canonical category marker stays on the tree rail and leaves keyboard disclosure independent (${prefix || "en"})`, async ({ page, assertNoConsoleErrors }) => {
    const asset = page.waitForResponse(response =>
      response.url().endsWith("/_zd/category-icons/rounded/book-open.svg"));
    await page.goto(prefix + "/");
    expect((await asset).status()).toBe(200);
    const tree = page.locator(island);
    await expect(tree).toHaveAttribute("data-zfb-island-mounted", "");
    const card = tree.locator('[data-site-tree-root="guides"]');
    const marker = card.locator('[data-zd-category-icon="guides"]');
    await expect(marker).toHaveAttribute("aria-hidden", "true");
    await expect.poll(() => marker.locator("use").evaluate(el => (el as SVGUseElement).getBBox().width)).toBeGreaterThan(0);
    expect(await marker.evaluate(icon => {
      const glyph = icon.getBoundingClientRect();
      const slot = icon.parentElement!.getBoundingClientRect();
      const rail = icon.closest("[data-site-tree-root]")!.querySelector(".zd-site-tree-rail[data-root]")!;
      return [glyph.width, glyph.height, slot.width, glyph.left - slot.left,
        Math.abs(glyph.top + glyph.height / 2 - slot.top - slot.height / 2) < 1,
        Math.abs(glyph.left + glyph.width / 2 - rail.getBoundingClientRect().left) < 1];
    })).toEqual([18, 18, 28, 5, true, true]);
    const disclosure = card.locator(".zd-site-tree-toggle").first();
    await disclosure.press("Enter");
    await expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await disclosure.press("Space");
    await expect(disclosure).toHaveAttribute("aria-expanded", "true");
    await expect(card.locator("[data-zd-category-icon]")).toHaveCount(1);
    assertNoConsoleErrors();
  });
}

for (const width of [390, 1280]) {
  test(`localized sidebar and both MDX trees share the same asset at ${width}px`, async ({ page, assertNoConsoleErrors }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/ja/docs/guides/writing-docs/");
    if (width === 390) await openMobileDrawer(page);
    const sidebar = width === 390 ? mobileSidebar(page) : desktopSidebar(page);
    const marker = sidebar.locator("[data-zd-category-icon]");
    await expect(marker).toHaveCount(1);
    await expect(marker).toHaveAttribute("data-zd-category-icon", "guides");
    await expect(marker).toHaveAttribute("aria-hidden", "true");
    expect(await marker.evaluate(el => el.getBoundingClientRect().width)).toBe(14);
    const href = "/_zd/category-icons/rounded/book-open.svg#glyph";
    await expect(marker.locator("use")).toHaveAttribute("href", href);
    await expect.poll(() => marker.locator("use").evaluate(el => (el as SVGUseElement).getBBox().width)).toBeGreaterThan(0);
    await expect(page.locator(`${island} use[href="${href}"]`)).toHaveCount(2);
    assertNoConsoleErrors();
  });
}
