/**
 * Shared helpers for theme-pack e2e specs (`theme-pack-switcher.spec.ts`,
 * `theme-pack-zdtp-interplay.spec.ts`) — the `sidebar-helpers.ts` /
 * `nav-helpers.ts` convention (see `e2e/CLAUDE.md`).
 *
 * Selectors follow the DOM/state contracts locked by
 * `packages/zudo-doc/docs/adr/theme-packs.md` (Decisions 3 and 7): the
 * `data-theme-pack` html attribute, the `data-zd-theme-pack-css` link
 * marker, the `zudo-doc-theme-pack` localStorage key, the
 * `theme-pack-changed` window event, and the Appearance and gallery dialogs' accessible
 * names/roles as rendered by `packages/zudo-doc/src/theme-pack-switcher/index.tsx`
 * and `packages/zudo-doc/src/theme-pack-dialog/index.tsx`.
 */
import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { appearanceDialog, openAppearanceDialog } from "./theme-helpers";
import { visibleAppearanceTrigger } from "./appearance-geometry";

export const THEME_PACK_STORAGE_KEY = "zudo-doc-theme-pack";
export const THEME_PACK_CHANGED_EVENT = "theme-pack-changed";
export const THEME_PACK_ATTR = "data-theme-pack";
export const THEME_PACK_LINK_SELECTOR = "link[data-zd-theme-pack-css]";
export const THEME_PACK_LINK_LOADING_SELECTOR = "link[data-zd-theme-pack-css-loading]";

export interface ThemePackChangeDetail {
  pack: string;
  previous: string;
}

export function packControls(page: Page): Locator {
  return appearanceDialog(page).locator("[data-switcher-card]");
}

export function nextPackButton(page: Page): Locator {
  return page.getByRole("button", { name: "Next theme pack" });
}

export function prevPackButton(page: Page): Locator {
  return page.getByRole("button", { name: "Previous theme pack" });
}

export function browseAllButton(page: Page): Locator {
  return page.getByRole("button", { name: "Browse all theme packs" });
}

/** The browse-all grid dialog (#2825). Accessible name comes from its
 *  `aria-labelledby` heading ("Preview theme"). */
export function dialogLocator(page: Page): Locator {
  return page.getByRole("dialog", { name: "Preview theme" });
}

/** A pack's preview card inside the browse-all dialog, matched by its
 *  `Apply <name> theme pack — <Light|Dark>. <description>` aria-label. */
export function packCard(page: Page, packName: string): Locator {
  return page.getByRole("button", { name: new RegExp(`^Apply ${packName} theme pack`) });
}

export async function openPackControls(page: Page): Promise<void> {
  const trigger = await visibleAppearanceTrigger(page);
  await openAppearanceDialog(page, trigger);
  await expect(packControls(page)).toBeVisible();
}

export async function closePackControls(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(appearanceDialog(page)).toBeHidden();
}

/** Poll `<html data-theme-pack>` until it settles on `slug` — the switch
 *  commits only after the incoming stylesheet loads (ADR Decision 3), so this
 *  is a state wait, never a duration wait. */
export async function waitForActivePack(page: Page, slug: string, timeout = 10000): Promise<void> {
  await expect(page.locator("html")).toHaveAttribute(THEME_PACK_ATTR, slug, { timeout });
}

export async function readActivePack(page: Page): Promise<string> {
  return (await page.locator("html").getAttribute(THEME_PACK_ATTR)) ?? "classic";
}

export async function readStoredPack(page: Page): Promise<string | null> {
  return page.evaluate((key) => localStorage.getItem(key), THEME_PACK_STORAGE_KEY);
}

/**
 * Arm a one-shot capture of the next `theme-pack-changed` event's detail.
 * Call BEFORE the action that triggers the switch (Next/Prev click, a
 * dialog card click) so there is no race window between listener
 * registration and the commit — mirrors `spaClick`'s "install listener and
 * act atomically" pattern in `nav-helpers.ts`.
 */
export async function armThemePackChangeCapture(page: Page): Promise<void> {
  await page.evaluate((eventName) => {
    (window as unknown as Record<string, unknown>)["__themePackChangeDetail"] = undefined;
    window.addEventListener(
      eventName,
      (event) => {
        (window as unknown as Record<string, unknown>)["__themePackChangeDetail"] = (
          event as CustomEvent
        ).detail;
      },
      { once: true },
    );
  }, THEME_PACK_CHANGED_EVENT);
}

/** Read the detail captured by {@link armThemePackChangeCapture}. `undefined`
 *  means the event never fired since arming. */
export async function readThemePackChangeDetail(
  page: Page,
): Promise<ThemePackChangeDetail | undefined> {
  return page.evaluate(
    () => (window as unknown as Record<string, unknown>)["__themePackChangeDetail"],
  ) as Promise<ThemePackChangeDetail | undefined>;
}
