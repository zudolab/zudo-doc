import { test, expect } from "./fixtures";

/**
 * E2E tests for the DocHistory component.
 *
 * Uses the getting-started page which has 2 git commits in the
 * smoke fixture. The article overflow menu opens the same panel. History data is
 * fetched from /doc-history/getting-started.json.
 */

const PAGE = "/docs/getting-started";

test.describe("Doc History: revision panel and diff", () => {
  test("history menu item is present", async ({ page }) => {
    await page.goto(PAGE, { waitUntil: "load" });

    await page.getByRole("button", { name: "More page actions" }).click();
    const triggerBtn = page.getByRole("menuitem", { name: "Page history" });
    await triggerBtn.waitFor({ state: "visible", timeout: 15_000 });
  });

  test("clicking trigger opens the history panel", async ({ page }) => {
    await page.goto(PAGE, { waitUntil: "load" });

    await page.getByRole("button", { name: "More page actions" }).click();
    const triggerBtn = page.getByRole("menuitem", { name: "Page history" });
    await triggerBtn.waitFor({ state: "visible", timeout: 15_000 });

    await triggerBtn.click();

    // Panel should become visible (dialog[open])
    const panel = page.locator('dialog[aria-label="Document revision history"]');
    await expect(panel).toHaveAttribute("open", "", { timeout: 5000 });
  });

  // un-quarantined #2106: the CI empty-data gap was the smoke fixture's
  // doc-history generate resolving its relative --content-dir against
  // INIT_CWD=<repo-root> (set by pnpm) instead of the fixture dir, scanning the
  // outer repo and walking paths outside the nested smoke .git → 0 entries.
  // setup-fixtures.sh now pins INIT_CWD to the fixture dir for the smoke build.
  test("revision list shows 2+ entries after data loads", async ({ page }) => {
    await page.goto(PAGE, { waitUntil: "load" });

    await page.getByRole("button", { name: "More page actions" }).click();
    const triggerBtn = page.getByRole("menuitem", { name: "Page history" });
    await triggerBtn.waitFor({ state: "visible", timeout: 15_000 });

    await triggerBtn.click();

    // Wait for the spinner to disappear and entries to appear
    // Each revision entry has an A/B selection button
    const entryButtons = page.locator(
      '[aria-label^="Select revision"][aria-label$="as A"]',
    );
    await expect(entryButtons).toHaveCount(2, { timeout: 10_000 });
  });

  // un-quarantined #2106 (INIT_CWD pin in setup-fixtures.sh)
  test("A/B selection buttons are present for each revision", async ({
    page,
  }) => {
    await page.goto(PAGE, { waitUntil: "load" });

    await page.getByRole("button", { name: "More page actions" }).click();
    const triggerBtn = page.getByRole("menuitem", { name: "Page history" });
    await triggerBtn.waitFor({ state: "visible", timeout: 15_000 });

    await triggerBtn.click();

    // Verify panel is open before looking for entries
    const panel = page.locator('dialog[aria-label="Document revision history"]');
    await expect(panel).toHaveAttribute("open", "", { timeout: 5000 });

    // Wait for entries to load (fetch completes and spinner disappears)
    const aButtons = page.locator(
      '[aria-label^="Select revision"][aria-label$="as A"]',
    );
    await expect(aButtons).toHaveCount(2, { timeout: 15_000 });

    const bButtons = page.locator(
      '[aria-label^="Select revision"][aria-label$="as B"]',
    );
    await expect(bButtons).toHaveCount(2);
  });

  // un-quarantined #2106 (INIT_CWD pin in setup-fixtures.sh)
  test("Compare button is present", async ({ page }) => {
    await page.goto(PAGE, { waitUntil: "load" });

    await page.getByRole("button", { name: "More page actions" }).click();
    const triggerBtn = page.getByRole("menuitem", { name: "Page history" });
    await triggerBtn.waitFor({ state: "visible", timeout: 15_000 });

    await triggerBtn.click();

    // Wait for entries to load
    const aButtons = page.locator(
      '[aria-label^="Select revision"][aria-label$="as A"]',
    );
    await expect(aButtons).toHaveCount(2, { timeout: 10_000 });

    const compareBtn = page.getByRole("button", { name: "Compare" });
    await expect(compareBtn).toBeVisible();
  });

  // un-quarantined #2106 (INIT_CWD pin in setup-fixtures.sh)
  test("clicking Compare shows diff viewer with a table", async ({ page }) => {
    await page.goto(PAGE, { waitUntil: "load" });

    await page.getByRole("button", { name: "More page actions" }).click();
    const triggerBtn = page.getByRole("menuitem", { name: "Page history" });
    await triggerBtn.waitFor({ state: "visible", timeout: 15_000 });

    await triggerBtn.click();

    // Wait for entries to load
    const aButtons = page.locator(
      '[aria-label^="Select revision"][aria-label$="as A"]',
    );
    await expect(aButtons).toHaveCount(2, { timeout: 10_000 });

    // Click Compare (A and B are pre-selected by default: A=index 1, B=index 0)
    const compareBtn = page.getByRole("button", { name: "Compare" });
    await compareBtn.click();

    // Diff viewer should show a table
    const panel = page.locator('[aria-label="Document revision history"]');
    const diffTable = panel.locator("table");
    await expect(diffTable).toBeVisible({ timeout: 5000 });
  });

  test("pressing Escape closes the panel", async ({ page }) => {
    await page.goto(PAGE, { waitUntil: "load" });

    await page.getByRole("button", { name: "More page actions" }).click();
    const triggerBtn = page.getByRole("menuitem", { name: "Page history" });
    await triggerBtn.waitFor({ state: "visible", timeout: 15_000 });

    await triggerBtn.click();

    // Verify panel is open
    const panel = page.locator('dialog[aria-label="Document revision history"]');
    await expect(panel).toHaveAttribute("open", "", { timeout: 5000 });

    const y = await page.evaluate(() => window.scrollY);
    // Press Escape — native dialog handles this
    await page.keyboard.press("Escape");

    // Panel should close (dialog no longer has open attribute)
    await expect(panel).not.toHaveAttribute("open", { timeout: 5000 });
    await expect(page.getByRole("button", { name: "More page actions" })).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });
});
