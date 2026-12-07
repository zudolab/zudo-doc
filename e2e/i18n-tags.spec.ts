import { test, expect } from "./fixtures";

// Stable tag IDs with localized labels (#4852). The i18n fixture tags one page
// in EN and JA with a registered ID (`type-guide`, labels Guide / ガイド) and a
// valid ID the vocabulary does not register. Each chip's href is the ID
// verbatim; following it must land on a real tag page whose heading shows the
// locale label. The fixture emits slashless hrefs (trailingSlash off), so the
// selectors accept either form.

function hrefIs(path: string): string {
  return `[href="${path}"], [href="${path}/"]`;
}

const CASES = [
  { locale: "en", page: "/docs/guides/tagged", tagPath: "/docs/tags/type-guide", label: "Guide" },
  {
    locale: "ja",
    page: "/ja/docs/guides/tagged",
    tagPath: "/ja/docs/tags/type-guide",
    label: "ガイド",
  },
] as const;

for (const { locale, page: pagePath, tagPath, label } of CASES) {
  test(`${locale}: tag chip shows the label and links to the ID tag page`, async ({ page }) => {
    await page.goto(pagePath, { waitUntil: "domcontentloaded" });

    const chip = page
      .locator("main a[data-zd-tag-chip]")
      .and(page.locator(hrefIs(tagPath)))
      .first();
    await expect(chip).toBeVisible();
    await expect(chip).toContainText(label);
    await expect(chip).not.toContainText("type-guide");

    // The unregistered ID falls back to the ID as its label.
    const unregisteredHref = tagPath.replace("type-guide", "fixture-unregistered");
    await expect(
      page.locator("main a[data-zd-tag-chip]").and(page.locator(hrefIs(unregisteredHref))).first(),
    ).toContainText("fixture-unregistered");

    const response = await page.request.get(tagPath);
    expect(response.status()).toBe(200);

    await chip.click();
    await expect(page).toHaveURL(new RegExp(`${tagPath}/?$`));
    await expect(page.locator("h1").first()).toContainText(label);
    await expect(page.locator("main a").and(page.locator(hrefIs(pagePath))).first()).toBeVisible();
  });
}

test("ja tag index lists localized labels with ID hrefs", async ({ page }) => {
  const response = await page.goto("/ja/docs/tags/", { waitUntil: "domcontentloaded" });
  expect(response?.status()).toBe(200);
  const chip = page.locator("main a").and(page.locator(hrefIs("/ja/docs/tags/type-guide"))).first();
  await expect(chip).toContainText("ガイド");
});
