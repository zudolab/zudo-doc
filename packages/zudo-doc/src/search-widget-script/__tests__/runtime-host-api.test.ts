/** @vitest-environment happy-dom */

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AFTER_NAVIGATE_EVENT } from "../../transitions/page-events.js";
import {
  closeSearch,
  openSearch,
  refreshSearch,
  SEARCH_WIDGET_SCRIPT,
} from "../index.js";

const ALPHA = {
  title: "Alpha guide",
  url: "/docs/alpha-guide",
  description: "A guide for alpha users.",
  body: "Alpha users can search this guide.",
};

const GAMMA = {
  title: "Gamma runtime",
  url: "/docs/gamma",
  description: "Generated after the page loaded.",
  body: "A gamma token only this revision contains.",
};

interface PendingFetch {
  url: string;
  signal: AbortSignal | undefined;
  resolve: (value: { ok: boolean; status?: number; json: () => Promise<unknown> }) => void;
  reject: (reason: unknown) => void;
}

interface SearchFixture {
  host: HTMLElement;
  dialog: HTMLDialogElement;
  input: HTMLInputElement;
  results: HTMLElement;
  openButton: HTMLButtonElement;
  fetch: ReturnType<typeof vi.fn>;
  pending: PendingFetch[];
}

function widgetMarkup(): string {
  return `
      <button data-open-search type="button">Open search</button>
      <dialog data-search-dialog>
        <input data-search-input type="text" />
        <button data-close-search type="button">Close search</button>
        ${["all", "docs", "components", "assets", "changelog", "agents"].map(
          (id) => `<button data-search-category="${id}">${id}</button>`,
        ).join("")}
        <span data-search-count></span>
        <span data-search-count-narrow></span>
        <div data-search-results>
          <div data-search-placeholder>
            <p>Search docs</p>
            <p><kbd data-kbd-shortcut></kbd> to open search from anywhere</p>
          </div>
        </div>
      </dialog>
  `;
}

function mountSearchWidget(options?: {
  base?: string;
  disableShortcut?: boolean;
  parent?: ParentNode;
}): SearchFixture {
  const pending: PendingFetch[] = [];
  const fetch = vi.fn((url: string, init?: { signal?: AbortSignal }) => {
    return new Promise((resolve, reject) => {
      pending.push({
        url: String(url),
        signal: init?.signal,
        resolve,
        reject,
      });
    });
  });
  vi.stubGlobal("fetch", fetch);

  const host = document.createElement("site-search") as HTMLElement;
  host.setAttribute("data-base", options?.base ?? "/");
  host.setAttribute("data-result-count-template", "{count} results");
  host.setAttribute("data-search-unavailable", "Search unavailable");
  host.setAttribute("data-loading-index", "Loading search index…");
  host.setAttribute("data-no-results", "No results found.");
  if (options?.disableShortcut) {
    host.setAttribute("data-disable-built-in-shortcut", "");
  }
  host.innerHTML = widgetMarkup();
  (options?.parent ?? document.body).append(host);

  const dialog = host.querySelector<HTMLDialogElement>("[data-search-dialog]");
  const input = host.querySelector<HTMLInputElement>("[data-search-input]");
  const results = host.querySelector<HTMLElement>("[data-search-results]");
  const openButton = host.querySelector<HTMLButtonElement>("[data-open-search]");
  if (!dialog || !input || !results || !openButton) {
    throw new Error("search widget fixture is missing required elements");
  }
  return { host, dialog, input, results, openButton, fetch, pending };
}

function jsonResponse(data: unknown, ok = true, status = ok ? 200 : 500) {
  return { ok, status, json: async () => data };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

async function settleFetch(pending: PendingFetch, data: unknown): Promise<void> {
  pending.resolve(jsonResponse(data));
  await flushMicrotasks();
}

function pressShortcut(modifier: "ctrlKey" | "metaKey" = "ctrlKey"): KeyboardEvent {
  const event = new KeyboardEvent("keydown", {
    key: "k",
    bubbles: true,
    cancelable: true,
    [modifier]: true,
  });
  document.dispatchEvent(event);
  return event;
}

async function enterQuery(fixture: SearchFixture, query: string): Promise<void> {
  fixture.input.value = query;
  fixture.input.dispatchEvent(new Event("input", { bubbles: true }));
  await vi.advanceTimersByTimeAsync(150);
  await flushMicrotasks();
}

beforeAll(() => {
  window.eval(SEARCH_WIDGET_SCRIPT);
});

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = "";
  document.documentElement.style.overflow = "";
  document.body.style.overflow = "";
});

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.style.overflow = "";
  document.body.style.overflow = "";
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("search widget host control", () => {
  it("restores the persisted header structure between searches and after a late refresh", async () => {
    const { input, results, pending } = mountSearchWidget();
    const original = results.outerHTML;
    expect(results.hasAttribute("id")).toBe(false);
    input.value = "alpha";
    openSearch();
    expect(input.getAttribute("aria-controls")).toBe(results.id);
    expect(results.id).not.toBe("");
    await settleFetch(pending[0]!, [ALPHA]);
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(input.hasAttribute("aria-activedescendant")).toBe(true);
    closeSearch();
    expect(results.outerHTML).toBe(original);
    expect(input.hasAttribute("aria-controls")).toBe(false);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    openSearch({ refresh: false });
    expect(input.value).toBe("alpha");
    expect(results.textContent).toContain("Alpha guide");
    refreshSearch();
    closeSearch();
    await settleFetch(pending[1]!, [GAMMA]);
    expect(results.outerHTML).toBe(original);
    results.id = "host-results";
    openSearch({ refresh: false });
    expect(input.getAttribute("aria-controls")).toBe("host-results");
    closeSearch();
    expect(results.id).toBe("host-results");
  });

  it("filters localized IDs before counts and keeps component docs in Docs", async () => {
    const { host, input, results, pending, openButton } = mountSearchWidget();
    host.dataset.searchLocales = "fr ja";
    const ids = [
      "blog/note", "fr/claude/skill", "guides/index", "asset:fr/files/demo",
      "ja/components/tab", "codex/tool", "changelog/v2", "fr/other/start",
    ];
    input.value = "Alpha";
    openButton.click();
    await settleFetch(pending[0]!, ids.map((id) => ({ ...ALPHA, id, title: "Alpha " + id })));
    const category = (id: string) =>
      host.querySelector<HTMLButtonElement>(`[data-search-category="${id}"]`)!;
    const titles = () => Array.from(results.querySelectorAll("article a > span"), (el) => el.textContent);
    expect(titles()).toEqual(ids.map((id) => "Alpha " + id));
    for (const [key, indexes] of Object.entries({
      docs: [2, 4, 7], components: [4], assets: [3], changelog: [6], agents: [1, 5],
    })) {
      results.scrollTop = 23;
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      expect(input.hasAttribute("aria-activedescendant")).toBe(true);
      category(key).click();
      expect(input.hasAttribute("aria-activedescendant")).toBe(false);
      expect(results.scrollTop).toBe(0);
      expect(input.value).toBe("Alpha");
      expect(category(key).getAttribute("aria-pressed")).toBe("true");
      expect(titles()).toEqual(indexes.map((i) => "Alpha " + ids[i]));
      expect(host.querySelector("[data-search-count]")?.textContent).toBe(indexes.length + " results");
    }
    refreshSearch();
    await settleFetch(pending[1]!, [ALPHA]);
    expect(category("agents").hidden).toBe(true);
    expect(category("all").getAttribute("aria-pressed")).toBe("true");
    category("docs").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(document.activeElement).toBe(category("all"));
  });

  it("ignores composition keys and moves past the first batch with wraparound", async () => {
    const { input, dialog, results, pending, openButton } = mountSearchWidget();
    input.value = "Alpha";
    openButton.click();
    await settleFetch(pending[0]!, Array.from({ length: 13 }, (_, i) => ({ ...ALPHA, id: "doc" + i })));
    const press = (key: string, isComposing = false) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, isComposing });
      input.dispatchEvent(event);
      return event.defaultPrevented;
    };
    for (const key of ["ArrowDown", "Enter", "Escape"]) expect(press(key, true)).toBe(false);
    expect(dialog.open).toBe(true);
    expect(results.querySelector("a[aria-current]")).toBeNull();
    expect(press("ArrowUp")).toBe(true);
    const links = results.querySelectorAll("a");
    expect(links).toHaveLength(13);
    expect(input.getAttribute("aria-activedescendant")).toBe(links[12]!.id);
    expect(press("ArrowDown")).toBe(true);
    expect(results.querySelector("a[aria-current]")).toBe(links[0]);
    expect(press("Enter")).toBe(true);
    expect(dialog.open).toBe(false);
  });

  it("opens from the built-in shortcut and reuses a cached index", async () => {
    const fixture = mountSearchWidget();
    const event = pressShortcut();
    expect(event.defaultPrevented).toBe(true);
    expect(fixture.dialog.open).toBe(true);
    expect(fixture.pending).toHaveLength(1);
    expect(fixture.pending[0]?.url).toBe("/search-index.json");
    await settleFetch(fixture.pending[0]!, [ALPHA]);

    closeSearch();
    expect(fixture.dialog.open).toBe(false);
    pressShortcut();
    expect(fixture.dialog.open).toBe(true);
    expect(fixture.pending).toHaveLength(1);
  });

  it("does not register Cmd/Ctrl+K when the shortcut opt-out is set", async () => {
    const addListener = vi.spyOn(document, "addEventListener");
    const fixture = mountSearchWidget({ disableShortcut: true });
    expect(addListener.mock.calls.some(([type]) => type === "keydown")).toBe(false);

    const event = pressShortcut("metaKey");
    expect(event.defaultPrevented).toBe(false);
    expect(fixture.dialog.open).toBe(false);

    fixture.openButton.click();
    expect(fixture.dialog.open).toBe(true);
  });

  it("opens, closes, and refreshes from the public helpers", async () => {
    const fixture = mountSearchWidget();
    const showModal = vi.spyOn(fixture.dialog, "showModal");

    openSearch();
    openSearch();
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(fixture.dialog.open).toBe(true);
    expect(fixture.pending).toHaveLength(2);
    await settleFetch(fixture.pending[1]!, [ALPHA]);

    closeSearch();
    closeSearch();
    expect(fixture.dialog.open).toBe(false);

    const fetchesBeforeReuse = fixture.pending.length;
    openSearch({ refresh: false });
    expect(fixture.dialog.open).toBe(true);
    expect(fixture.pending).toHaveLength(fetchesBeforeReuse);

    closeSearch();
    refreshSearch();
    expect(fixture.dialog.open).toBe(false);
    expect(fixture.pending).toHaveLength(fetchesBeforeReuse + 1);
    await settleFetch(fixture.pending.at(-1)!, [ALPHA, GAMMA]);
    openSearch({ refresh: false });
    await enterQuery(fixture, "gamma");
    expect(fixture.results.textContent).toContain("Gamma runtime");
  });

  it("refetches when the visible trigger is clicked, including a regenerated index", async () => {
    const fixture = mountSearchWidget();
    fixture.openButton.click();
    expect(fixture.pending[0]?.url).toBe("/search-index.json");
    await settleFetch(fixture.pending[0]!, [ALPHA]);
    await enterQuery(fixture, "gamma");
    expect(fixture.results.textContent).toContain("No results found.");

    fixture.openButton.click();
    expect(fixture.pending).toHaveLength(2);
    await settleFetch(fixture.pending[1]!, [ALPHA, GAMMA]);
    expect(fixture.results.textContent).toContain("Gamma runtime");
  });

  it("keeps an older completion from replacing a newer index or its error state", async () => {
    const fixture = mountSearchWidget();
    fixture.openButton.click();
    const first = fixture.pending[0]!;
    refreshSearch();
    const second = fixture.pending[1]!;
    expect(first.signal?.aborted).toBe(true);

    first.resolve(jsonResponse([ALPHA]));
    first.reject(Object.assign(new Error("offline"), { name: "AbortError" }));
    await flushMicrotasks();
    expect(fixture.results.textContent).not.toContain("Search unavailable");
    expect(fixture.results.textContent).not.toContain("Alpha guide");

    second.reject(new Error("offline"));
    await flushMicrotasks();
    expect(fixture.results.textContent).toContain("Search unavailable");

    await enterQuery(fixture, "alpha");
    fixture.openButton.click();
    const third = fixture.pending[2]!;
    refreshSearch();
    const fourth = fixture.pending[3]!;
    expect(fixture.results.textContent).toContain("Loading search index");
    third.reject(new Error("stale failure"));
    await flushMicrotasks();
    expect(fixture.results.textContent).toContain("Loading search index");
    expect(fixture.results.textContent).not.toContain("Search unavailable");
    fourth.resolve(jsonResponse([GAMMA]));
    await flushMicrotasks();
    third.resolve(jsonResponse([ALPHA]));
    await flushMicrotasks();
    await enterQuery(fixture, "gamma");
    expect(fixture.results.textContent).toContain("Gamma runtime");
    expect(fixture.results.textContent).not.toContain("Alpha guide");
  });

  it("retries after a failed refresh and ignores a fetch that finishes while disconnected", async () => {
    const fixture = mountSearchWidget();
    fixture.openButton.click();
    fixture.pending[0]!.reject(new Error("offline"));
    await flushMicrotasks();
    expect(fixture.results.textContent).toContain("Search unavailable");

    fixture.openButton.click();
    expect(fixture.results.textContent).toContain("Loading search index");
    await settleFetch(fixture.pending[1]!, [ALPHA]);
    expect(fixture.results.textContent).not.toContain("Search unavailable");
    expect(fixture.results.textContent).toContain("Search docs");
    await enterQuery(fixture, "alpha");
    expect(fixture.results.textContent).toContain("Alpha guide");

    refreshSearch();
    const inFlight = fixture.pending.at(-1)!;
    const duringLoad = fixture.results.innerHTML;
    expect(duringLoad).toContain("Loading search index");
    fixture.host.remove();
    inFlight.resolve(jsonResponse([GAMMA]));
    await flushMicrotasks();
    expect(fixture.results.innerHTML).toBe(duringLoad);
    expect(fixture.results.textContent).not.toContain("Gamma runtime");

    document.body.append(fixture.host);
    await enterQuery(fixture, "gamma");
    const retry = fixture.pending.at(-1)!;
    expect(retry).not.toBe(inFlight);
    await settleFetch(retry, [ALPHA]);
    expect(fixture.results.textContent).not.toContain("Gamma runtime");
  });

  it("cancels a pending debounce on disconnect and does not double-wire listeners", async () => {
    const fixture = mountSearchWidget();
    fixture.openButton.click();
    await settleFetch(fixture.pending[0]!, [ALPHA]);

    fixture.input.value = "alpha";
    fixture.input.dispatchEvent(new Event("input", { bubbles: true }));
    fixture.host.remove();
    await vi.advanceTimersByTimeAsync(500);
    expect(fixture.results.querySelector("article")).toBeNull();

    document.body.append(fixture.host);
    await vi.advanceTimersByTimeAsync(500);
    expect(fixture.results.querySelector("article")).toBeNull();

    const openDialog = vi.spyOn(
      fixture.host as HTMLElement & { openDialog(refresh?: boolean): void },
      "openDialog",
    );
    fixture.openButton.click();
    expect(openDialog).toHaveBeenCalledTimes(1);
    pressShortcut();
    expect(openDialog).toHaveBeenCalledTimes(2);

    const commandCalls = openDialog.mock.calls.length;
    openSearch();
    expect(openDialog).toHaveBeenCalledTimes(commandCalls + 1);
  });

  it("restores only the overflow value this dialog saved", async () => {
    document.documentElement.style.overflow = "scroll";
    document.body.style.overflow = "hidden";
    const fixture = mountSearchWidget();

    openSearch();
    openSearch();
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("hidden");

    closeSearch();
    closeSearch();
    expect(fixture.dialog.open).toBe(false);
    expect(document.documentElement.style.overflow).toBe("scroll");
    expect(document.body.style.overflow).toBe("hidden");

    document.documentElement.style.overflow = "hidden";
    openSearch();
    fixture.host.remove();
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("closes on navigation and rewires replaced children without a second listener", async () => {
    const fixture = mountSearchWidget();
    openSearch();
    expect(fixture.dialog.open).toBe(true);
    document.documentElement.style.overflow = "hidden";
    document.dispatchEvent(new Event(AFTER_NAVIGATE_EVENT));
    expect(fixture.dialog.open).toBe(false);
    expect(fixture.host.querySelector("[data-kbd-shortcut]")?.textContent).toBe("Ctrl+K");

    fixture.host.innerHTML = widgetMarkup();
    document.dispatchEvent(new Event(AFTER_NAVIGATE_EVENT));
    const openButton = fixture.host.querySelector<HTMLButtonElement>("[data-open-search]");
    const dialog = fixture.host.querySelector<HTMLDialogElement>("[data-search-dialog]");
    openButton?.click();
    openButton?.click();
    expect(dialog?.open).toBe(true);
    expect(fixture.pending.length).toBeGreaterThan(0);
    expect(fixture.pending.at(-1)?.url).toBe("/search-index.json");
  });

  it("fetches the index under root and non-root base paths", async () => {
    const root = mountSearchWidget({ base: "/" });
    root.openButton.click();
    expect(root.pending[0]?.url).toBe("/search-index.json");

    const nested = mountSearchWidget({ base: "/docs/" });
    nested.openButton.click();
    expect(nested.pending[0]?.url).toBe("/docs/search-index.json");

    const locale = mountSearchWidget({ base: "/ja/" });
    locale.openButton.click();
    expect(locale.pending[0]?.url).toBe("/ja/search-index.json");
  });

  it("sets search input hints and lets one Escape close the dialog without clearing the query", () => {
    const fixture = mountSearchWidget();
    expect(fixture.input.getAttribute("type")).toBe("search");
    expect(fixture.input.getAttribute("autocapitalize")).toBe("off");
    expect(fixture.input.getAttribute("autocorrect")).toBe("off");
    expect(fixture.input.getAttribute("autocomplete")).toBe("off");
    expect(fixture.input.spellcheck).toBe(false);

    openSearch();
    fixture.input.value = "Getting Started";
    fixture.input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    expect(fixture.dialog.open).toBe(false);
    expect(fixture.input.value).toBe("Getting Started");
    fixture.input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    expect(fixture.dialog.open).toBe(false);
    expect(fixture.input.value).toBe("Getting Started");
  });

  it("opens only the first connected widget from a document command", () => {
    const first = mountSearchWidget();
    const second = mountSearchWidget();
    openSearch();
    expect(first.dialog.open).toBe(true);
    expect(second.dialog.open).toBe(false);
    pressShortcut();
    expect(second.dialog.open).toBe(false);
  });
});
