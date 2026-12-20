import { test, expect } from "./fixtures";
import { appearanceTrigger, selectThemePreference } from "./theme-helpers";

const PAGE = "/docs/getting-started/";
const ISLAND_SELECTOR = '[data-zfb-island="HtmlPreviewWrapperInner"]';

// Playwright's DOM snapshotter injects a script into every document.
// Keep the trace and screenshots without running it in a scriptless frame.
test.use({ trace: { mode: "retain-on-failure", snapshots: false, screenshots: true } });

test("the site default defers only playback while source follows the theme", async ({
  page,
  assertNoConsoleErrors,
}) => {
  // An init script also runs in child frames, which disallow scripts.
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(PAGE);
  // Both previews share htmlPreview.loading="manual". The first overrides it.
  const eager = page.locator(ISLAND_SELECTOR).filter({ hasText: "Syntax Token Preview" });
  const manual = page.locator(ISLAND_SELECTOR).filter({ hasText: "Manual source colors" });
  await expect(eager.locator("iframe")).toHaveCount(1);
  await expect(eager.locator("[data-zd-html-preview-playback]")).toHaveCount(0);
  await manual.scrollIntoViewIfNeeded();
  await expect(manual).toHaveAttribute("data-zfb-island-mounted", "");
  await manual.getByRole("button", { name: "Show code" }).click();
  const tag = manual.locator("pre.hi-root .hi-tag").first();
  await expect(tag).toBeVisible();
  const light = await tag.evaluate((element) => getComputedStyle(element).color);
  await expect(manual.locator("iframe")).toHaveCount(0);

  const appearance = appearanceTrigger(page);
  await expect(appearance).not.toHaveAttribute("data-zd-pending", "");
  await selectThemePreference(page, "dark", appearance);
  await expect(tag).not.toHaveCSS("color", light);
  const dark = await tag.evaluate((element) => getComputedStyle(element).color);
  await expect(manual.locator("iframe")).toHaveCount(0);
  await manual.getByRole("button", { name: "Run", exact: true }).click();
  const frame = manual.locator("iframe");
  await expect(frame).toHaveAttribute("sandbox", "allow-same-origin");
  await expect(frame).not.toHaveAttribute("srcdoc", /<script\b/i);
  // Read the rendered, scriptless example from its same-origin parent.
  await expect.poll(() => frame.evaluate((el: HTMLIFrameElement) => {
    const paragraph = el.contentDocument?.querySelector("p");
    return paragraph ? getComputedStyle(paragraph).fontStyle : null;
  })).toBe("italic");
  await expect(tag).toHaveCSS("color", dark);
  await manual.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(manual.locator("iframe")).toHaveCount(0);
  await expect(manual.getByRole("button", { name: "Hide code" })).toBeVisible();
  await expect(tag).toHaveCSS("color", dark);
  await expect(eager.locator("iframe")).toHaveCount(1);
  assertNoConsoleErrors();
});
