import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";
import { openMobileDrawer } from "./mobile-drawer-helpers";
import { APPEARANCE_TRIGGERS, appearanceTrigger } from "./theme-helpers";

export interface AppearanceGeometry {
  scrollHeight: number;
  clientHeight: number;
  scrollWidth: number;
  clientWidth: number;
  dialog: { top: number; bottom: number; left: number; right: number; width: number };
  trigger: { top: number; bottom: number; width: number; height: number };
  viewport: { width: number; height: number };
  rowHeights: number[];
  rowsInsideDialog: boolean;
  horizontalSegments: boolean;
  segmentsFit: boolean;
  deviceStatus: string;
  documentOverflowsX: boolean;
}

export interface ScrollState {
  windowY: number;
  drawerTop: number;
}

/**
 * Width of a classic (space-taking) scrollbar on an overflowing probe. Zero
 * means scrollbars are overlay/hidden and geometry assertions would not prove
 * the classic-scrollbar case from #4567.
 */
export function classicScrollbarGutter(page: Page): Promise<number> {
  return page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll;border:0";
    document.body.append(probe);
    const gutter = probe.offsetWidth - probe.clientWidth;
    probe.remove();
    return gutter;
  });
}

export function readScrollState(page: Page): Promise<ScrollState> {
  return page.evaluate(() => ({
    windowY: window.scrollY,
    drawerTop: document.querySelector("[data-zd-mobile-sidebar]")?.scrollTop ?? 0,
  }));
}

/**
 * The header trigger when it is inside the viewport, otherwise the mobile
 * drawer's sidebar-footer instance (opening the drawer first).
 */
export async function visibleAppearanceTrigger(page: Page): Promise<Locator> {
  const header = appearanceTrigger(page);
  if (await header.isVisible() && await header.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
  })) return header;
  await openMobileDrawer(page);
  const drawerTrigger = page.locator(`[data-zd-mobile-sidebar] ${APPEARANCE_TRIGGERS}`);
  await drawerTrigger.scrollIntoViewIfNeeded();
  return drawerTrigger;
}

export async function measureAppearanceDialog(dialog: Locator, trigger: Locator): Promise<AppearanceGeometry> {
  const triggerBox = await trigger.boundingBox();
  expect(triggerBox).not.toBeNull();
  const geometry = await dialog.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const rows = [...el.querySelectorAll<HTMLElement>('[role="radio"]')];
    const inside = rows.every((row) => {
      const r = row.getBoundingClientRect();
      return r.top >= rect.top && r.bottom <= rect.bottom && r.left >= rect.left && r.right <= rect.right;
    });
    const system = rows[2]!;
    const segments = rows.map((row) => row.getBoundingClientRect());
    const horizontalSegments = segments.every((r, i) =>
      r.top === segments[0]!.top && (i === 0 || r.left >= segments[i - 1]!.right));
    const segmentsFit = rows.every((row) => row.scrollWidth <= row.clientWidth && row.scrollHeight <= row.clientHeight);
    const root = document.documentElement;
    return {
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      dialog: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, width: rect.width },
      viewport: { width: root.clientWidth, height: root.clientHeight },
      rowHeights: rows.map((row) => row.getBoundingClientRect().height),
      rowsInsideDialog: inside,
      horizontalSegments,
      segmentsFit,
      deviceStatus: system.querySelector("[data-zd-device-mode]")?.textContent ?? "",
      documentOverflowsX: root.scrollWidth > root.clientWidth,
    };
  });
  return {
    ...geometry,
    trigger: { top: triggerBox!.y, bottom: triggerBox!.y + triggerBox!.height, width: triggerBox!.width, height: triggerBox!.height },
  };
}

/** The #4567 acceptance shape: natural fit, inside the viewport, no overlap. */
export function expectNaturalFit(geometry: AppearanceGeometry, deviceLabel: string): void {
  // Landscape phones may need vertical scrolling for the pack description.
  if (geometry.viewport.height > 320) {
    expect(geometry.scrollHeight).toBeLessThanOrEqual(geometry.clientHeight);
  }
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.clientWidth);
  expect(geometry.dialog.top).toBeGreaterThanOrEqual(0);
  expect(geometry.dialog.left).toBeGreaterThanOrEqual(0);
  expect(geometry.dialog.bottom).toBeLessThanOrEqual(geometry.viewport.height);
  expect(geometry.dialog.right).toBeLessThanOrEqual(geometry.viewport.width);
  expect(geometry.rowsInsideDialog).toBe(true);
  expect(geometry.rowHeights).toHaveLength(3);
  for (const height of geometry.rowHeights) {
    expect(height).toBeGreaterThanOrEqual(geometry.viewport.width <= 430 ? 44 : 40);
  }
  expect(geometry.trigger.width).toBe(40);
  expect(geometry.trigger.height).toBe(40);
  expect(geometry.horizontalSegments).toBe(true);
  expect(geometry.segmentsFit).toBe(true);
  expect(geometry.deviceStatus).toBe(deviceLabel);
  expect(geometry.documentOverflowsX).toBe(false);
}
