import type { Page, Route } from "@playwright/test";
import { expect, test } from "./fixtures";

const DOCS_PAGE = "/docs/getting-started";

const GAMMA = {
  title: "Runtime Gamma Note",
  url: "/docs/guides",
  description: "Visible only after a runtime index refresh.",
  body: "zzgamma token",
};

// wait-ok: the search widget debounces input at 150ms before rendering.
// A stale index completion has to be sampled after that tick, because the
// results node is still the placeholder at the moment the input event fires.
const SEARCH_DEBOUNCE_SETTLE_MS = 150 + 200;

async function fulfillIndex(
  route: Route,
  body: unknown,
): Promise<void> {
  try {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  } catch {
    // The widget aborted this request before the body was delivered.
  }
}

async function dispatchCommand(
  page: Page,
  detail: { type: "open" | "close" | "refresh"; refresh?: boolean },
): Promise<void> {
  await page.evaluate((command) => {
    document.dispatchEvent(
      new CustomEvent("zudo-doc:search-command", { detail: command }),
    );
  }, detail);
}

function withSearchBase(html: string, base: string): string {
  return html.replace(/<site-search\b[^>]*>/, (tag) => {
    if (!tag.includes("data-base=")) {
      throw new Error("site-search is missing data-base");
    }
    return tag.replace(/data-base=(?:"[^"]*"|[^\s>]+)/, `data-base=${base}`);
  });
}

test.describe("Search widget host control", () => {
  test("Ctrl+K opens search and the input keeps its hints", async ({ page }) => {
    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    const dialog = page.locator("[data-search-dialog]");
    const input = page.locator("[data-search-input]");
    await expect(input).toHaveAttribute("type", "search");
    await expect(input).toHaveAttribute("autocapitalize", "off");
    await expect(input).toHaveAttribute("autocorrect", "off");
    await expect(input).toHaveAttribute("autocomplete", "off");

    await page.keyboard.press("Control+k");
    await expect(dialog).toBeVisible();
    await expect(input).toBeFocused();
  });

  test("a host can opt out of Ctrl+K and still open from the button and a command", async ({
    page,
    assertNoConsoleErrors,
  }) => {
    await page.route("**/docs/getting-started*", async (route) => {
      if (route.request().resourceType() !== "document") {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      const body = (await response.text()).replaceAll(
        "<site-search ",
        '<site-search data-disable-built-in-shortcut="" ',
      );
      await route.fulfill({ response, body });
    });

    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    const dialog = page.locator("[data-search-dialog]");
    await page.keyboard.press("Control+k");
    await expect(dialog).toBeHidden();

    await page.locator("[data-open-search]").click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await dispatchCommand(page, { type: "open", refresh: false });
    await expect(dialog).toBeVisible();
    await assertNoConsoleErrors();
  });

  test("host commands open, close, refresh, and reuse the cached index", async ({
    page,
  }) => {
    let fetches = 0;
    const urls: string[] = [];
    await page.route("**/search-index.json", async (route) => {
      fetches += 1;
      urls.push(new URL(route.request().url()).pathname);
      await route.continue();
    });

    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    const dialog = page.locator("[data-search-dialog]");

    await dispatchCommand(page, { type: "open", refresh: true });
    await expect(dialog).toBeVisible();
    await expect.poll(() => fetches).toBe(1);
    expect(urls).toEqual(["/search-index.json"]);

    await dispatchCommand(page, { type: "open", refresh: true });
    await expect(dialog).toBeVisible();
    await expect.poll(() => fetches).toBe(2);

    await dispatchCommand(page, { type: "close" });
    await dispatchCommand(page, { type: "close" });
    await expect(dialog).toBeHidden();

    await dispatchCommand(page, { type: "open", refresh: false });
    await expect(dialog).toBeVisible();
    expect(fetches).toBe(2);

    await dispatchCommand(page, { type: "close" });
    await page.locator("[data-open-search]").click();
    await expect(dialog).toBeVisible();
    await expect.poll(() => fetches).toBe(3);
  });

  test("a runtime index change is searchable without reloading the page", async ({
    page,
  }) => {
    let includeGamma = false;
    await page.route("**/search-index.json", async (route) => {
      const response = await route.fetch();
      const data = (await response.json()) as unknown[];
      await route.fulfill({
        response,
        contentType: "application/json",
        body: JSON.stringify(includeGamma ? [...data, GAMMA] : data),
      });
    });

    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    const dialog = page.locator("[data-search-dialog]");
    const input = page.locator("[data-search-input]");
    const results = page.locator("[data-search-results]");

    await dispatchCommand(page, { type: "open" });
    await expect(dialog).toBeVisible();
    await input.fill("zzgamma");
    await expect(results.getByText("No results found.")).toBeVisible({
      timeout: 10_000,
    });

    includeGamma = true;
    await dispatchCommand(page, { type: "refresh" });
    await expect(results.getByText("Runtime Gamma Note")).toBeVisible({
      timeout: 10_000,
    });

    const navigations = { count: 0 };
    page.on("request", (request) => {
      if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
        navigations.count += 1;
      }
    });
    await results.getByRole("link", { name: /Runtime Gamma Note/ }).click();
    await page.waitForURL(/\/docs\/guides\/?$/, { timeout: 5_000 });
    await expect(dialog).toBeHidden();
    expect(navigations.count).toBe(0);
  });

  test("an older index response cannot overwrite a newer one", async ({ page }) => {
    let releaseStale: (() => void) | undefined;
    const staleGate = new Promise<void>((resolve) => {
      releaseStale = resolve;
    });
    let requests = 0;
    await page.route("**/search-index.json", async (route) => {
      requests += 1;
      const current = requests;
      if (current === 1) await staleGate;
      const entry =
        current === 1
          ? {
              title: "Stale Alpha",
              url: "/docs/stale-alpha",
              description: "stale",
              body: "stale-only-token",
            }
          : {
              title: "Fresh Gamma",
              url: "/docs/fresh-gamma",
              description: "fresh",
              body: "fresh-only-token",
            };
      await fulfillIndex(route, [entry]);
    });

    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    const input = page.locator("[data-search-input]");
    const results = page.locator("[data-search-results]");
    await dispatchCommand(page, { type: "open", refresh: true });
    await input.fill("token");
    await dispatchCommand(page, { type: "refresh" });
    await expect(results.getByText("Fresh Gamma")).toBeVisible({ timeout: 10_000 });
    releaseStale?.();
    await expect(results.getByText("Fresh Gamma")).toBeVisible();
    await expect(results.getByText("Stale Alpha")).toHaveCount(0);
  });

  test("a stale failed request does not replace a newer successful index", async ({
    page,
  }) => {
    let releaseFailure: (() => void) | undefined;
    const failureGate = new Promise<void>((resolve) => {
      releaseFailure = resolve;
    });
    let requests = 0;
    await page.route("**/search-index.json", async (route) => {
      requests += 1;
      if (requests === 1) {
        await failureGate;
        try {
          await route.abort();
        } catch {
          // The widget already aborted this request.
        }
        return;
      }
      await fulfillIndex(route, [GAMMA]);
    });

    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    const results = page.locator("[data-search-results]");
    await dispatchCommand(page, { type: "open", refresh: true });
    await dispatchCommand(page, { type: "refresh" });
    await page.locator("[data-search-input]").fill("zzgamma");
    await expect(results.getByText("Runtime Gamma Note")).toBeVisible({
      timeout: 10_000,
    });
    releaseFailure?.();
    await expect(results.getByText("Runtime Gamma Note")).toBeVisible();
    await expect(results.getByText("Search unavailable")).toHaveCount(0);
  });

  test("restores the previous document overflow and leaves another lock alone", async ({
    page,
  }) => {
    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      document.documentElement.style.overflow = "scroll";
      document.body.style.overflow = "hidden";
    });
    await page.keyboard.press("Control+k");
    await expect(page.locator("[data-search-dialog]")).toBeVisible();
    const during = await page.evaluate(() => ({
      root: document.documentElement.style.overflow,
      body: document.body.style.overflow,
    }));
    expect(during).toEqual({ root: "hidden", body: "hidden" });

    await page.keyboard.press("Escape");
    await expect(page.locator("[data-search-dialog]")).toBeHidden();
    const after = await page.evaluate(() => ({
      root: document.documentElement.style.overflow,
      body: document.body.style.overflow,
    }));
    expect(after).toEqual({ root: "scroll", body: "hidden" });
  });

  test("disconnect during an index fetch ignores the late response", async ({
    page,
  }) => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let requests = 0;
    await page.route("**/search-index.json", async (route) => {
      requests += 1;
      const current = requests;
      if (current === 1) await gate;
      await fulfillIndex(route, current === 1 ? [GAMMA] : []);
    });

    await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
    const search = page.locator("site-search").first();
    await page.locator("[data-open-search]").click();
    await search.evaluate((element) => {
      const parent = element.parentNode;
      const next = element.nextSibling;
      if (!parent) throw new Error("search widget has no parent");
      element.remove();
      parent.insertBefore(element, next);
    });
    release?.();
    const input = search.locator("[data-search-input]");
    // The disconnect closes the dialog, so the input is not visible. Force
    // the keystrokes so the reconnected widget still runs its search path.
    await input.fill("zzgamma", { force: true });
    await page.waitForTimeout(SEARCH_DEBOUNCE_SETTLE_MS); // wait-ok: sample after the 150ms search debounce so a stale completion would already have rendered a result
    await expect(search.locator("[data-search-results]").getByText("Runtime Gamma Note")).toHaveCount(0);
    await expect(search.locator("[data-search-dialog]")).toBeHidden();
  });

  for (const base of ["/docs/", "/ja/"]) {
    test(`a non-root base ${base} fetches that index and can search it`, async ({ page }) => {
      const urls: string[] = [];
      await page.route("**/docs/getting-started*", async (route) => {
        if (route.request().resourceType() !== "document") {
          await route.continue();
          return;
        }
        const response = await route.fetch();
        const body = withSearchBase(await response.text(), base);
        await route.fulfill({ response, body });
      });
      await page.route("**/search-index.json", async (route) => {
        urls.push(new URL(route.request().url()).pathname);
        await fulfillIndex(route, [
          {
            title: "Base Path Note",
            url: `${base}guides`,
            description: "Indexed under this base.",
            body: "zzbase token",
          },
        ]);
      });

      await page.goto(DOCS_PAGE, { waitUntil: "domcontentloaded" });
      const dialog = page.locator("[data-search-dialog]");
      const results = page.locator("[data-search-results]");
      await dispatchCommand(page, { type: "open" });
      await expect(dialog).toBeVisible();
      await expect.poll(() => urls).toEqual([`${base}search-index.json`]);
      await page.locator("[data-search-input]").fill("zzbase");
      await expect(results.getByText("Base Path Note")).toBeVisible({ timeout: 10_000 });
    });
  }
});
