import { test, expect } from "./fixtures";
import { spaClick } from "./nav-helpers";

/**
 * Desktop TOC column reservation. A headingless doc keeps the same article
 * edges as a doc with a TOC. The opt-out uses the available width.
 */

const WITH_TOC = "/docs/guides/toc-space/with-toc";
const HEADINGLESS = "/docs/guides/toc-space/headingless";
const OPT_OUT = "/docs/guides/toc-space/opt-out";
const AUTHORED_INDEX = "/docs/guides/toc-space";
const GENERATED_INDEX = "/docs/guides/toc-space-generated";

const DESKTOP = { width: 1440, height: 900 };
const AT_XL = { width: 1280, height: 900 };
const BELOW_XL = { width: 1279, height: 900 };

const TOC_STORAGE_KEY = "zudo-doc-toc-visible";

interface Box {
  left: number;
  right: number;
  width: number;
}

interface Edges {
  main: Box;
  article: Box;
  colWidth: number | null;
  gap: string;
  hidden: boolean;
}

async function readEdges(page: import("@playwright/test").Page): Promise<Edges> {
  return page.evaluate(() => {
    const box = (el: Element) => {
      const rect = el.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    };
    const main = document.querySelector("main");
    const article = document.querySelector("article");
    const band = document.querySelector(".zd-doc-content-band");
    const col = document.querySelector(".zd-toc-col");
    if (!main || !article || !band) {
      throw new Error("doc layout is missing main, article, or the content band");
    }
    return {
      main: box(main),
      article: box(article),
      colWidth: col ? col.getBoundingClientRect().width : null,
      gap: getComputedStyle(band).columnGap,
      hidden: document.documentElement.hasAttribute("data-toc-hidden"),
    };
  });
}

function expectMatchingEdges(actual: Edges, expected: Edges): void {
  for (const edge of ["main", "article"] as const) {
    expect(Math.abs(actual[edge].left - expected[edge].left), `${edge} left`).toBeLessThanOrEqual(1);
    expect(Math.abs(actual[edge].right - expected[edge].right), `${edge} right`).toBeLessThanOrEqual(1);
    expect(Math.abs(actual[edge].width - expected[edge].width), `${edge} width`).toBeLessThanOrEqual(1);
  }
}

async function expectNoEmptyToc(page: import("@playwright/test").Page): Promise<void> {
  await expect(page.locator("nav[data-zd-toc]")).toHaveCount(0);
  await expect(page.locator("[data-zd-mobile-toc]")).toHaveCount(0);
  await expect(page.locator(".zd-desktop-toc-toggle")).toHaveCount(0);
  await expect(page.locator('[aria-label="Table of contents"]')).toHaveCount(0);
  await expect(page.locator("[data-zd-toc-reserve]")).toHaveCount(1);
}

test.describe("Desktop TOC space reservation", () => {
  test("headingless docs match a TOC doc, and the opt-out uses the free width", async ({ page }) => {
    await page.setViewportSize(DESKTOP);

    await page.goto(WITH_TOC, { waitUntil: "load" });
    const withToc = await readEdges(page);
    console.log("desktop with-toc", JSON.stringify(withToc));
    expect(withToc.colWidth).toBeGreaterThan(200);
    expect(withToc.gap).not.toBe("0px");
    await expect(page.locator("nav[data-zd-toc]")).toHaveCount(1);

    await page.goto(HEADINGLESS, { waitUntil: "load" });
    const headingless = await readEdges(page);
    console.log("desktop headingless", JSON.stringify(headingless));
    expectMatchingEdges(headingless, withToc);
    expect(Math.abs((headingless.colWidth ?? 0) - (withToc.colWidth ?? 0))).toBeLessThanOrEqual(1);
    await expectNoEmptyToc(page);

    await page.goto(AUTHORED_INDEX, { waitUntil: "load" });
    expectMatchingEdges(await readEdges(page), withToc);
    await expectNoEmptyToc(page);

    await page.goto(GENERATED_INDEX, { waitUntil: "load" });
    expectMatchingEdges(await readEdges(page), withToc);
    await expectNoEmptyToc(page);

    await page.goto(OPT_OUT, { waitUntil: "load" });
    const optedOut = await readEdges(page);
    console.log("desktop opt-out", JSON.stringify(optedOut));
    expect(optedOut.article.width).toBeGreaterThan(withToc.article.width + 100);
    expect(optedOut.main.width).toBeGreaterThan(withToc.main.width + 100);
    expect(optedOut.colWidth).toBeNull();
    await expect(page.locator("[data-zd-toc-reserve]")).toHaveCount(0);
    await expect(page.locator("nav[data-zd-toc]")).toHaveCount(0);
    await expect(page.locator(".zd-desktop-toc-toggle")).toHaveCount(0);
  });

  test("the reserved column appears at 1280px and is gone at 1279px", async ({ page }) => {
    await page.setViewportSize(BELOW_XL);
    await page.goto(WITH_TOC, { waitUntil: "load" });
    const narrowWithToc = await readEdges(page);
    console.log("1279 with-toc", JSON.stringify(narrowWithToc));
    await expect(page.locator("[data-zd-mobile-toc]")).toHaveCount(1);

    await page.goto(HEADINGLESS, { waitUntil: "load" });
    const narrowHeadingless = await readEdges(page);
    console.log("1279 headingless", JSON.stringify(narrowHeadingless));
    expectMatchingEdges(narrowHeadingless, narrowWithToc);
    await expect(page.locator("[data-zd-mobile-toc]")).toHaveCount(0);
    await expect(page.locator(".zd-desktop-toc-toggle")).toHaveCount(0);

    await page.goto(OPT_OUT, { waitUntil: "load" });
    expectMatchingEdges(await readEdges(page), narrowWithToc);

    await page.setViewportSize(AT_XL);
    await page.goto(WITH_TOC, { waitUntil: "load" });
    const wideWithToc = await readEdges(page);
    console.log("1280 with-toc", JSON.stringify(wideWithToc));
    expect(wideWithToc.colWidth).toBeGreaterThan(200);
    expect(wideWithToc.article.width).toBeLessThan(narrowWithToc.article.width);

    await page.goto(HEADINGLESS, { waitUntil: "load" });
    const wideHeadingless = await readEdges(page);
    console.log("1280 headingless", JSON.stringify(wideHeadingless));
    expectMatchingEdges(wideHeadingless, wideWithToc);
    await expectNoEmptyToc(page);

    await page.goto(OPT_OUT, { waitUntil: "load" });
    const wideOptOut = await readEdges(page);
    console.log("1280 opt-out", JSON.stringify(wideOptOut));
    expect(wideOptOut.article.width).toBeGreaterThan(wideWithToc.article.width + 100);
  });

  test("a non-default TOC width is shared by the real column and the spacer", async ({ page }) => {
    await page.setViewportSize(DESKTOP);
    const widen = async () => {
      await page.addStyleTag({
        content:
          ":root { --zdc-toc-width: 360px; } .zd-toc-col, .zd-doc-content-band { transition: none !important; }",
      });
      await expect.poll(async () => (await readEdges(page)).colWidth ?? 0).toBeGreaterThan(359);
    };

    await page.goto(WITH_TOC, { waitUntil: "load" });
    await widen();
    const withToc = await readEdges(page);
    console.log("360 with-toc", JSON.stringify(withToc));
    expect(withToc.colWidth).toBeLessThan(361);

    await page.goto(HEADINGLESS, { waitUntil: "load" });
    await widen();
    const headingless = await readEdges(page);
    console.log("360 headingless", JSON.stringify(headingless));
    expect(headingless.colWidth).toBeLessThan(361);
    expectMatchingEdges(headingless, withToc);
    await expectNoEmptyToc(page);
  });

  test("a collapsed reader preference holds across headingless navigation and a direct reload", async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP);
    await page.goto(WITH_TOC, { waitUntil: "load" });

    await page.locator(".zd-desktop-toc-toggle").click();
    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), TOC_STORAGE_KEY))
      .toBe("false");

    expect(await spaClick(page, HEADINGLESS)).toBe(true);
    await expect(page.locator(".zd-toc-col")).toHaveCSS("width", "0px");
    await expect(page.locator(".zd-doc-content-band")).toHaveCSS("column-gap", "0px");
    await expectNoEmptyToc(page);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.hasAttribute("data-toc-hidden")))
      .toBe(true);

    expect(await spaClick(page, WITH_TOC)).toBe(true);
    await expect(page.locator("nav[data-zd-toc]")).toHaveCount(1);
    await expect(page.locator(".zd-toc-col")).toHaveCSS("width", "0px");
    await expect(page.locator(".zd-desktop-toc-toggle")).toBeVisible();

    await page.locator(".zd-desktop-toc-toggle").click();
    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), TOC_STORAGE_KEY))
      .toBe("true");

    expect(await spaClick(page, HEADINGLESS)).toBe(true);
    const reopened = await readEdges(page);
    expect(reopened.hidden).toBe(false);
    expect(reopened.colWidth).toBeGreaterThan(200);
    expect(reopened.gap).not.toBe("0px");
    await expectNoEmptyToc(page);

    await page.reload({ waitUntil: "load" });
    const reloaded = await readEdges(page);
    expect(reloaded.hidden).toBe(false);
    expect(Math.abs((reloaded.colWidth ?? 0) - (reopened.colWidth ?? 0))).toBeLessThanOrEqual(1);
    expectMatchingEdges(reloaded, reopened);

    expect(await spaClick(page, WITH_TOC)).toBe(true);
    await page.locator(".zd-desktop-toc-toggle").click();
    await expect
      .poll(() => page.evaluate((key) => localStorage.getItem(key), TOC_STORAGE_KEY))
      .toBe("false");

    await page.addInitScript(() => {
      type Sample = { hidden: boolean; width: string | null };
      const probe: { samples: Sample[]; done: boolean } = { samples: [], done: false };
      (window as unknown as { __tocReserveProbe__?: typeof probe }).__tocReserveProbe__ = probe;
      let framesAfterLoad = 0;
      const sample = () => {
        const el = document.querySelector(".zd-toc-col");
        probe.samples.push({
          hidden: document.documentElement.hasAttribute("data-toc-hidden"),
          width: el ? getComputedStyle(el).width : null,
        });
        if ((window as unknown as { __tocReserveLoaded__?: boolean }).__tocReserveLoaded__) {
          framesAfterLoad += 1;
          if (framesAfterLoad > 8) {
            probe.done = true;
            return;
          }
        }
        requestAnimationFrame(sample);
      };
      window.addEventListener(
        "load",
        () => {
          (window as unknown as { __tocReserveLoaded__?: boolean }).__tocReserveLoaded__ = true;
        },
        { once: true },
      );
      requestAnimationFrame(sample);
    });

    await page.goto(HEADINGLESS, { waitUntil: "load" });
    await page.waitForFunction(
      () =>
        (window as unknown as { __tocReserveProbe__?: { done: boolean } }).__tocReserveProbe__
          ?.done === true,
      undefined,
      { timeout: 10000 },
    );
    const samples = await page.evaluate(
      () =>
        (
          window as unknown as {
            __tocReserveProbe__?: { samples: Array<{ hidden: boolean; width: string | null }> };
          }
        ).__tocReserveProbe__?.samples ?? [],
    );
    const present = samples.filter((sample) => sample.width !== null);
    expect(present.length).toBeGreaterThan(0);
    expect(present.every((sample) => sample.hidden)).toBe(true);
    expect(present.every((sample) => sample.width === "0px")).toBe(true);
    await expectNoEmptyToc(page);
  });
});
