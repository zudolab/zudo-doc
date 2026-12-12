import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { spaClick } from "./nav-helpers";
import {
  THEME_STORAGE_KEY,
  appearanceDialog,
  appearanceOption,
  appearanceTrigger,
  waitForStoredThemePreference,
  selectThemePreference,
  waitForThemePreference,
} from "./theme-helpers";
import {
  THEME_PACK_LINK_SELECTOR,
  THEME_PACK_LINK_LOADING_SELECTOR,
  browseAllButton,
  closePackControls,
  dialogLocator,
  packControls,
  nextPackButton,
  openPackControls,
  packCard,
  prevPackButton,
  readActivePack,
  readStoredPack,
  readThemePackChangeDetail,
  armThemePackChangeCapture,
  waitForActivePack,
} from "./theme-pack-helpers";

/**
 * E2E coverage for the theme-pack switcher UI (epic Theme Core #2812,
 * sub-issue #2826) — the Appearance dialog (`theme-toggle/index.tsx`) and the
 * browse-all dialog (`theme-pack-dialog/index.tsx`), routed to the `theme`
 * fixture (port 4502, `themePackSwitcher: true`) via the `theme*` filename
 * prefix (testMatch convention, see e2e/CLAUDE.md).
 *
 * Naming (ADR "Naming rule (hard)"): this file asserts the NEW theme-pack
 * vocabulary (`zudo-doc-theme-pack`, `theme-pack-changed`, `data-theme-pack`)
 * — the light/dark assertions below deliberately keep the OLD light/dark
 * vocabulary (`zudo-doc-theme`, `data-theme`) to prove the two systems are
 * independent.
 *
 * Bundled packs available in this fixture: "classic" (no stylesheet),
 * "foundry", "broadsheet", "ledger", "manuscript", "swissgrid" — see
 * `packages/zudo-doc/src/theme-packs/`. The fixture PINS `themePacks` to a
 * fixed order with "foundry" held SECOND (see this fixture's settings.ts), so
 * the switcher's Prev/Next cycle is `default → foundry → …`; the specs below
 * rely on `default → Next → foundry → Prev → default`, which the pin keeps
 * stable as later batches add packs. (`runtime.packs` is unordered — the
 * hard-load test re-sorts it, so it asserts the full bundled set
 * alphabetically.)
 */

const HOME = "/";

/**
 * Mirrors the `theme` fixture's pinned `themePacks` order (this fixture's own
 * `src/config/settings.ts`) — the full current bundled collection, kept in
 * sync as batches add packs (Theme Finalize epic #2812 full-collection QA,
 * sub-issue #2854). If this list and the fixture's `themePacks` array drift
 * apart, the full-cycle test below fails loudly rather than silently testing
 * a stale subset.
 */
const FULL_PACK_CYCLE = [
  "classic",
  "foundry",
  "broadsheet",
  "ledger",
  "manuscript",
  "swissgrid",
  "futura-editorial",
  "hearth",
  "matcha",
  "sumi",
  "washi",
  "drift",
  "fjord",
  "hollow",
  "nocturne",
  "onyx",
  "beacon",
  "brutalist",
  "observatory",
  "phosphor",
  "solar",
  "academia",
  "bauhaus",
  "blueprint",
  "botanica",
  "eink",
  "riso",
  "sakura",
  "scandi",
  "tidepool",
  "timberline",
  "graphite",
  "warm-mineral",
  "quiet-slate",
];

async function preseedTheme(page: Page, mode: "light" | "dark") {
  await page.addInitScript(
    ({ key, value }) => localStorage.setItem(key, value),
    { key: THEME_STORAGE_KEY, value: mode },
  );
}

async function waitForAppearanceHydrated(page: Page, preference: "light" | "dark") {
  await waitForThemePreference(page, preference);
}

async function selectModeAndWait(page: Page, target: "light" | "dark") {
  await selectThemePreference(page, target);
  await expect(page.locator("html")).toHaveAttribute("data-theme", target, { timeout: 5000 });
}

/**
 * Whether `document.fonts` carries a LOADED `FontFace` for `family` — the
 * ADR Decision 5 acceptance check ("verify the loaded OFL family by name via
 * `document.fonts` / meta `fonts.loaded` — never a local face"). Pack CSS
 * declares its `@font-face` eagerly (registered in `document.fonts` as soon
 * as the stylesheet parses), but the actual woff2 fetch is lazy per the CSS
 * Font Loading spec — it only kicks off once something on the page is
 * painted with that family. `document.fonts.ready` resolves once every
 * currently-loading face has settled (loaded or failed), so awaiting it
 * before checking status is the deterministic wait, not a race on paint
 * timing.
 */
async function isFontFaceLoaded(page: Page, family: string): Promise<boolean> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate((name) => {
    const target = name.toLowerCase();
    for (const face of document.fonts) {
      if (face.family.replace(/["']/g, "").toLowerCase() === target && face.status === "loaded") {
        return true;
      }
    }
    return false;
  }, family);
}

async function cardWidthPx(page: Page): Promise<number> {
  const box = await appearanceDialog(page).boundingBox();
  expect(box).not.toBeNull();
  return (box as { x: number; y: number; width: number; height: number }).width;
}

/**
 * How many line fragments the card's description paragraph wraps across.
 * `Element.getClientRects()` reports a single border-box rect for a
 * block-level element regardless of internal wrapping, so this instead wraps
 * a `Range` around the element's inline content — the standard technique for
 * counting rendered text lines, since a Range's `getClientRects()` yields one
 * rect per line fragment of the text it spans.
 */
async function descriptionLineCount(page: Page): Promise<number> {
  return packControls(page).locator("p").evaluate((description) => {
    const range = document.createRange();
    range.selectNodeContents(description);
    return range.getClientRects().length;
  });
}

/** (c)-adjacent: changing appearance must never move the active pack or its
 *  storage key, in either direction, on whichever pack is currently active. */
async function assertAppearanceIndependentOfPack(page: Page, expectedPack: string) {
  const storedBefore = await readStoredPack(page);

  await selectModeAndWait(page, "dark");
  expect(await readActivePack(page)).toBe(expectedPack);
  expect(await readStoredPack(page)).toBe(storedBefore);

  await selectModeAndWait(page, "light");
  expect(await readActivePack(page)).toBe(expectedPack);
  expect(await readStoredPack(page)).toBe(storedBefore);
}

test.describe("Theme pack switcher", () => {
  test("hard load sets data-theme-pack=\"default\" and publishes the runtime registry; no stylesheet link for the stock look", async ({
    page,
  }) => {
    await page.goto(HOME, { waitUntil: "load" });
    await waitForActivePack(page, "classic");
    await expect(page.locator(THEME_PACK_LINK_SELECTOR)).toHaveCount(0);

    const runtime = await page.evaluate(
      () => (window as unknown as Record<string, unknown>)["__zudoDocThemePacks"] as {
        base: string;
        configured: string;
        packs: Record<string, string>;
      },
    );
    expect(runtime.base).toBe("/");
    expect(runtime.configured).toBe("classic");
    expect(Object.keys(runtime.packs).sort()).toEqual([
      "academia",
      "bauhaus",
      "beacon",
      "blueprint",
      "botanica",
      "broadsheet",
      "brutalist",
      "classic",
      "drift",
      "eink",
      "fjord",
      "foundry",
      "futura-editorial",
      "graphite",
      "hearth",
      "hollow",
      "ledger",
      "manuscript",
      "matcha",
      "nocturne",
      "observatory",
      "onyx",
      "phosphor",
      "quiet-slate",
      "riso",
      "sakura",
      "scandi",
      "solar",
      "sumi",
      "swissgrid",
      "tidepool",
      "timberline",
      "warm-mineral",
      "washi",
    ]);
  });

  test("Appearance shows the active pack and focuses the selected scheme; Escape restores trigger focus", async ({
    page,
  }) => {
    await page.goto(HOME, { waitUntil: "load" });

    await openPackControls(page);
    await expect(appearanceOption(page, "system")).toBeFocused();
    await expect(packControls(page)).toContainText("Classic");
    const swatches = packControls(page).locator(".zd-appearance-swatches > span");
    await expect(swatches).toHaveCount(3);
    for (const swatch of await swatches.all()) await expect(swatch).toBeVisible();
    const colors = await swatches.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
    expect(new Set(colors).size).toBe(3);

    await closePackControls(page);
    await expect(appearanceTrigger(page)).toBeFocused();
    await expect(page.locator("[data-switcher-launcher]")).toBeHidden();
  });

  test("Next applies the next pack and Prev cycles back — attribute, stylesheet link, localStorage, and the theme-pack-changed event all commit", async ({
    page,
  }) => {
    await page.goto(HOME, { waitUntil: "load" });
    await openPackControls(page);

    await armThemePackChangeCapture(page);
    await nextPackButton(page).click();
    await waitForActivePack(page, "foundry");

    expect(await readThemePackChangeDetail(page)).toEqual({ pack: "foundry", previous: "classic" });
    await expect(page.locator(THEME_PACK_LINK_SELECTOR)).toHaveCount(1);
    await expect(page.locator(THEME_PACK_LINK_SELECTOR)).toHaveAttribute(
      "href",
      /\/theme-packs\/foundry\/pack\.css\?v=/,
    );
    await expect(page.locator(THEME_PACK_LINK_LOADING_SELECTOR)).toHaveCount(0);
    expect(await readStoredPack(page)).toBe("foundry");
    await expect(packControls(page)).toContainText("Foundry");

    // ADR Decision 5 acceptance check: the pack's declared `fonts.loaded`
    // face ("Inter", per `theme-packs/foundry/meta.json`) must actually load
    // — not just the stylesheet response arriving.
    await expect.poll(() => isFontFaceLoaded(page, "Inter"), { timeout: 10000 }).toBe(true);

    await armThemePackChangeCapture(page);
    await prevPackButton(page).click();
    await waitForActivePack(page, "classic");

    expect(await readThemePackChangeDetail(page)).toEqual({ pack: "classic", previous: "foundry" });
    await expect(page.locator(THEME_PACK_LINK_SELECTOR)).toHaveCount(0);
    expect(await readStoredPack(page)).toBe("classic");
    await expect(packControls(page)).toContainText("Classic");
  });

  test("Next cycles through the ENTIRE current pack list in order and wraps back to default; Prev walks the same list backward", async ({
    page,
  }) => {
    test.slow();
    await page.goto(HOME, { waitUntil: "load" });
    await waitForActivePack(page, "classic");
    await openPackControls(page);

    // Forward: default -> foundry -> ... -> solar -> (wrap) -> default.
    for (const slug of [...FULL_PACK_CYCLE.slice(1), "classic"]) {
      await nextPackButton(page).click();
      await waitForActivePack(page, slug);
    }
    expect(await readActivePack(page)).toBe("classic");

    // Backward: default -> solar -> ... -> foundry -> (wrap) -> default,
    // i.e. the reverse of FULL_PACK_CYCLE (whose own last element is
    // "classic", so this sequence needs no extra wrap-around append).
    const reverseOrder = [...FULL_PACK_CYCLE].reverse();
    for (const slug of reverseOrder) {
      await prevPackButton(page).click();
      await waitForActivePack(page, slug);
    }
    expect(await readActivePack(page)).toBe("classic");
  });

  test("browse-all dialog: selecting a card applies the pack immediately and the dialog stays open; Escape restores focus to Appearance", async ({
    page,
  }) => {
    await page.goto(HOME, { waitUntil: "load" });
    await openPackControls(page);

    await browseAllButton(page).click();
    await expect(dialogLocator(page)).toBeVisible();
    // The gallery replaces Appearance so only one dialog owns Escape.
    await expect(packControls(page)).toBeHidden();

    const foundryCard = packCard(page, "Foundry");
    // Playwright's own retry covers the lazy `theme-packs/index.json` fetch —
    // no arbitrary wait needed.
    await expect(foundryCard).toBeVisible({ timeout: 10000 });
    await expect(foundryCard).toHaveAttribute("aria-pressed", "false");

    await foundryCard.click();
    await waitForActivePack(page, "foundry");
    await expect(foundryCard).toHaveAttribute("aria-pressed", "true");
    // Stays open — a card click is not a close action (live comparison is
    // the point; close is Esc/backdrop/close-button only).
    await expect(dialogLocator(page)).toBeVisible();

    const defaultCard = packCard(page, "Classic");
    await expect(defaultCard).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("Escape");
    await expect(dialogLocator(page)).toBeHidden();
    await expect(appearanceTrigger(page)).toBeFocused();
  });

  test("repeated gallery visits preserve the selected color scheme and restore focus", async ({ page }) => {
    await page.goto(HOME, { waitUntil: "load" });
    await selectThemePreference(page, "dark");
    for (const [pack, slug] of [["Foundry", "foundry"], ["Classic", "classic"]] as const) {
      await openPackControls(page);
      await expect(appearanceOption(page, "dark")).toBeChecked();
      await browseAllButton(page).click();
      await expect(dialogLocator(page)).toBeVisible();
      await expect(appearanceDialog(page)).toBeHidden();
      await packCard(page, pack).click();
      await waitForActivePack(page, slug);
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await waitForStoredThemePreference(page, "dark");
      await page.keyboard.press("Escape");
      await expect(dialogLocator(page)).toBeHidden();
      await expect(appearanceTrigger(page)).toBeFocused();
    }
  });

  test("the active pack persists across a hard reload (bootstrap re-applies pre-paint from localStorage)", async ({
    page,
  }) => {
    await page.goto(HOME, { waitUntil: "load" });
    await openPackControls(page);
    await nextPackButton(page).click();
    await waitForActivePack(page, "foundry");

    await page.reload({ waitUntil: "load" });

    await waitForActivePack(page, "foundry");
    await expect(page.locator(THEME_PACK_LINK_SELECTOR)).toHaveCount(1);
    await expect(page.locator(THEME_PACK_LINK_SELECTOR)).toHaveAttribute(
      "href",
      /\/theme-packs\/foundry\/pack\.css\?v=/,
    );
    expect(await readStoredPack(page)).toBe("foundry");
  });

  test("the active pack persists across an SPA navigation", async ({ page }) => {
    await page.goto(HOME, { waitUntil: "load" });
    await openPackControls(page);
    await nextPackButton(page).click();
    await waitForActivePack(page, "foundry");
    await closePackControls(page);

    const navigated = await spaClick(page, "/docs/getting-started");
    expect(navigated).toBe(true);

    await waitForActivePack(page, "foundry");
    await expect(page.locator(THEME_PACK_LINK_SELECTOR)).toHaveCount(1);
    expect(await readStoredPack(page)).toBe("foundry");
  });

  test("Light and Dark selection is independent of the active theme pack, in both directions, on every pack", async ({
    page,
  }) => {
    await preseedTheme(page, "light");
    await page.goto(HOME, { waitUntil: "load" });
    await waitForAppearanceHydrated(page, "light");
    await waitForActivePack(page, "classic");

    // No pack has been switched yet — changing appearance must not write the
    // theme-pack storage key at all.
    await assertAppearanceIndependentOfPack(page, "classic");
    expect(await readStoredPack(page)).toBeNull();

    await openPackControls(page);
    await nextPackButton(page).click();
    await waitForActivePack(page, "foundry");
    await closePackControls(page);

    await assertAppearanceIndependentOfPack(page, "foundry");
    expect(await readStoredPack(page)).toBe("foundry");
  });

  test("a long-description pack (Tidepool) keeps Appearance at 26.5rem and wraps its description across multiple lines (#3116)", async ({
    page,
  }) => {
    await page.goto(HOME, { waitUntil: "load" });
    await openPackControls(page);

    await browseAllButton(page).click();
    await expect(dialogLocator(page)).toBeVisible();
    await expect(packControls(page)).toBeHidden();

    const tidepoolCard = packCard(page, "Tidepool");
    await expect(tidepoolCard).toBeVisible({ timeout: 10000 });
    await tidepoolCard.click();
    await waitForActivePack(page, "tidepool");

    await page.keyboard.press("Escape");
    await expect(dialogLocator(page)).toBeHidden();

    // Measure the dialog with the newly applied pack.
    await openPackControls(page);
    await expect(packControls(page)).toContainText("Tidepool");

    const width = await cardWidthPx(page);
    expect(Math.abs(width - 424)).toBeLessThanOrEqual(2);

    expect(await descriptionLineCount(page)).toBeGreaterThan(1);
  });

  test("at 320px the Appearance dialog leaves a 1rem gutter on both sides (#3116)", async ({
    page,
  }) => {
    const NARROW_VIEWPORT_WIDTH = 320;
    await page.setViewportSize({ width: NARROW_VIEWPORT_WIDTH, height: 700 });
    await page.goto(HOME, { waitUntil: "load" });
    await openPackControls(page);

    const width = await cardWidthPx(page);

    const expectedClampedWidth = NARROW_VIEWPORT_WIDTH - 32;
    expect(Math.abs(width - expectedClampedWidth)).toBeLessThanOrEqual(2);
  });
});
