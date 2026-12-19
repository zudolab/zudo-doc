/** @vitest-environment happy-dom */
// Executes the generated NAV_OVERFLOW_SCRIPT in a real DOM (zudolab/zudo-doc#3398),
// rather than only asserting its string contents (nav-class-tokens.test.ts
// covers that). Proves the consolidated matching core — embedded from
// nav-active.ts via `computeActiveNavPath.toString()` / `pathMatchesNavPath.toString()`,
// replacing the script's former hand-duplicated longest-match walk — still
// produces the correct aria-current / active-class output end-to-end, and
// that the explicit current-route override
// (`document.documentElement.dataset.zdCurrentPath`) takes priority over
// `location.pathname`.

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NAV_OVERFLOW_SCRIPT } from "../nav-overflow-script.js";
import {
  NAV_CHEVRON_ACTIVE,
  NAV_MENU_ICON_ROW,
  NAV_MORE_ACTIVE,
  NAV_MORE_INACTIVE,
  NAV_TOP_ACTIVE,
} from "../nav-class-tokens.js";
import { CURRENT_PATH_DATASET_KEY } from "../../current-path/index.js";
import { renderSsr } from "../../__tests__/helpers/zudo-react.js";
import { Header } from "../header.js";
import type { CategoryIconLookup } from "../../category-icons/index.js";

let originalOffsetWidth: PropertyDescriptor | undefined;
let originalClientWidth: PropertyDescriptor | undefined;
let originalDocumentFonts: PropertyDescriptor | undefined;
let originalResizeObserver: PropertyDescriptor | undefined;
let originalReadyState: PropertyDescriptor | undefined;
let resizeCallbacks: ResizeObserverCallback[] = [];

beforeEach(() => {
  originalOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
  originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  originalDocumentFonts = Object.getOwnPropertyDescriptor(document, "fonts");
  originalResizeObserver = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  // `readyState` lives on Document.prototype, so there is normally no own
  // descriptor here — the afterEach delete restores prototype behavior.
  originalReadyState = Object.getOwnPropertyDescriptor(document, "readyState");
  resizeCallbacks = [];

  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return Number((this as HTMLElement).dataset.testWidth ?? "0");
    },
  });
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get() {
      return Number((this as HTMLElement).dataset.testClientWidth ?? "0");
    },
  });
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { ready: new Promise<void>(() => undefined) },
  });

  class CapturingResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizeCallbacks.push(callback);
    }

    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }

  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    writable: true,
    value: CapturingResizeObserver,
  });
});

function setLocation(pathname: string): void {
  (window as unknown as { happyDOM?: { setURL: (url: string) => void } }).happyDOM?.setURL(
    `http://localhost${pathname}`,
  );
}

function buildNav(): HTMLElement {
  const nav = document.createElement("nav");
  nav.setAttribute("data-header-nav", "");
  nav.innerHTML = `
    <a data-nav-item href="/docs/">Docs</a>
    <div data-nav-item data-nav-item-dropdown>
      <a href="/learn/">Learn</a>
      <div>
        <a href="/learn/getting-started/">Getting Started</a>
        <a href="/learn/advanced/">Advanced</a>
      </div>
    </div>
    <a data-nav-item href="/blog/">Blog</a>
  `;
  document.body.appendChild(nav);
  return nav;
}

function buildNestedChangelogNav(): HTMLElement {
  const nav = document.createElement("nav");
  nav.setAttribute("data-header-nav", "");
  nav.innerHTML = `
    <div data-nav-item data-nav-item-dropdown>
      <a href="/docs/changelog">Changelog</a>
      <div>
        <a href="/docs/changelog/pkg-a">Package A</a>
        <a href="/docs/changelog/pkg-b">Package B</a>
      </div>
    </div>
  `;
  document.body.appendChild(nav);
  return nav;
}

/**
 * A nav whose last entry is an absolute URL to ANOTHER origin's root — the
 * zudolab/zudo-doc#3950 repro shape. Reading only `.pathname` would collapse
 * it to "/" and let it steal the highlight on this site's own root route.
 */
function buildCrossOriginNav(): HTMLElement {
  const nav = document.createElement("nav");
  nav.setAttribute("data-header-nav", "");
  nav.innerHTML = `
    <a data-nav-item href="/docs/section">Section</a>
    <a data-nav-item href="/docs/section/sub-page">Sub page</a>
    <a data-nav-item href="https://example-mock.workers.dev/">Mock</a>
  `;
  document.body.appendChild(nav);
  return nav;
}

/**
 * The zudolab/zudo-doc#3953 shape: SSR resolved the active item from the page's
 * big category, not from the URL. `buildSectionBand` emits the content-band
 * attribute doc-layout.tsx ships; `buildCategoryNav` emits the nav with the
 * `data-nav-category` attributes header.tsx ships, pre-painted as SSR would.
 */
function buildSectionBand(section: string): HTMLElement {
  const band = document.createElement("div");
  band.className = "zd-doc-content-band";
  band.setAttribute("data-zd-nav-section", section);
  document.body.appendChild(band);
  return band;
}

function buildCategoryNav(): HTMLElement {
  const nav = document.createElement("nav");
  nav.setAttribute("data-header-nav", "");
  nav.innerHTML = `
    <a data-nav-item data-nav-category="section" href="/docs/section"
       aria-current="page" class="${NAV_TOP_ACTIVE.join(" ")}">Section</a>
    <a data-nav-item data-nav-category="other" href="/docs/other">Other</a>
    <div data-nav-item data-nav-item-dropdown>
      <a href="/learn/" data-nav-category="learn">Learn</a>
      <div>
        <a href="/learn/deep/" data-nav-category="deep">Deep</a>
      </div>
    </div>
  `;
  document.body.appendChild(nav);
  return nav;
}

interface OverflowControls {
  container: HTMLElement;
  menu: HTMLUListElement;
  toggle: HTMLButtonElement;
}

function appendOverflowControls(
  nav: HTMLElement,
  clientWidth: number,
  itemWidths: readonly number[] = [100, 100, 100],
): OverflowControls {
  nav.dataset.testClientWidth = String(clientWidth);
  Array.from(nav.querySelectorAll<HTMLElement>(":scope > [data-nav-item]")).forEach(
    (item, index) => {
      item.dataset.testWidth = String(itemWidths[index] ?? 100);
    },
  );

  const container = document.createElement("div");
  container.dataset.navMore = "";
  container.dataset.testWidth = "40";
  container.style.display = "none";

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.dataset.navMoreToggle = "";
  toggle.setAttribute("aria-expanded", "false");
  toggle.className = [
    ...NAV_MORE_INACTIVE,
    "hover:underline",
    "focus-visible:underline",
  ].join(" ");

  const menu = document.createElement("ul");
  menu.dataset.navMoreMenu = "";
  menu.className = "hidden";

  container.append(toggle, menu);
  nav.appendChild(container);
  return { container, menu, toggle };
}

/**
 * Mounts the real SSR header nav (#4954) so the overflow assertions run
 * against header.tsx's own icon markup rather than a hand-copied shape.
 */
function mountSsrNav(categoryIcons: CategoryIconLookup | undefined, clientWidth: number) {
  const html = renderSsr(Header({
    lang: "en",
    currentPath: "/learn/",
    persistKey: "header-en",
    siteName: "S",
    headerNav: [
      { label: "Docs", path: "/docs/", categoryMatch: "docs" },
      {
        label: "Learn",
        path: "/learn/",
        categoryMatch: "learn",
        children: [
          { label: "Getting Started", path: "/learn/getting-started/", categoryMatch: "getting-started" },
          { label: "Advanced", path: "/learn/advanced/" },
        ],
      },
      { label: "Blog", path: "/blog/", categoryMatch: "blog" },
      { label: "About", path: "/about/" },
    ],
    categoryIcons,
    headerRightItems: [],
    colorModeEnabled: false,
    hasLocales: false,
    hasVersions: false,
    githubRepoUrl: null,
    githubLabel: "GitHub",
    urlHelpers: { withBase: (p) => p, stripBase: (p) => p, navHref: (p) => p },
    i18n: { defaultLocale: "en", locales: ["en"], t: (k) => k },
  }));
  document.body.innerHTML = /<nav aria-label="Main"[\s\S]*?<\/nav>/.exec(html)![0];
  const nav = document.querySelector<HTMLElement>("[data-header-nav]")!;
  nav.dataset.testClientWidth = String(clientWidth);
  nav.querySelectorAll<HTMLElement>(":scope > [data-nav-item]").forEach((item) => {
    item.dataset.testWidth = "100";
  });
  document.querySelector<HTMLElement>("[data-nav-more]")!.dataset.testWidth = "40";
  return {
    nav,
    menu: document.querySelector<HTMLUListElement>("[data-nav-more-menu]")!,
  };
}

const HEADER_ICONS: CategoryIconLookup = {
  style: "rounded",
  bySlug: { docs: "book", learn: "graduation-cap", "getting-started": "rocket", blog: "newspaper" },
};

function findMenuLink(menu: HTMLElement, pathname: string): HTMLAnchorElement | undefined {
  return Array.from(menu.querySelectorAll<HTMLAnchorElement>("a")).find(
    (link) => new URL(link.href).pathname === pathname,
  );
}

function expectMoreToggleState(toggle: HTMLElement, active: boolean): void {
  for (const token of NAV_MORE_ACTIVE) {
    expect(toggle.classList.contains(token)).toBe(active);
  }
  for (const token of NAV_MORE_INACTIVE) {
    expect(toggle.classList.contains(token)).toBe(!active);
  }
  expect(toggle.classList.contains("hover:underline")).toBe(true);
  expect(toggle.classList.contains("focus-visible:underline")).toBe(true);
  expect(toggle.hasAttribute("aria-current")).toBe(false);
}

describe("NAV_OVERFLOW_SCRIPT — executed in jsdom (applyActiveNav)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    delete document.documentElement.dataset[CURRENT_PATH_DATASET_KEY];

    if (originalOffsetWidth) {
      Object.defineProperty(HTMLElement.prototype, "offsetWidth", originalOffsetWidth);
    } else {
      delete (HTMLElement.prototype as unknown as { offsetWidth?: number }).offsetWidth;
    }
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", originalClientWidth);
    } else {
      delete (HTMLElement.prototype as unknown as { clientWidth?: number }).clientWidth;
    }
    if (originalDocumentFonts) {
      Object.defineProperty(document, "fonts", originalDocumentFonts);
    } else {
      delete (document as unknown as { fonts?: unknown }).fonts;
    }
    if (originalResizeObserver) {
      Object.defineProperty(globalThis, "ResizeObserver", originalResizeObserver);
    } else {
      delete (globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver;
    }
    // Always restore: a test that throws between the "loading" and "complete"
    // overrides below would otherwise leave every later test running as
    // "loading", where initNavOverflow skips applyActiveNav entirely.
    if (originalReadyState) {
      Object.defineProperty(document, "readyState", originalReadyState);
    } else {
      delete (document as unknown as { readyState?: unknown }).readyState;
    }
  });

  it("marks the matching top-level item active from location.pathname", () => {
    setLocation("/docs/introduction");
    const nav = buildNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    const docsLink = nav.querySelector('a[href="/docs/"]');
    const blogLink = nav.querySelector('a[href="/blog/"]');
    expect(docsLink?.getAttribute("aria-current")).toBe("page");
    expect(docsLink?.className).toContain(NAV_TOP_ACTIVE.join(" "));
    expect(blogLink?.getAttribute("aria-current")).toBeNull();
  });

  it("marks the matching dropdown child active and the parent as active-by-child", () => {
    setLocation("/learn/getting-started/setup");
    const nav = buildNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    const learnLink = nav.querySelector('a[href="/learn/"]');
    const activeChild = nav.querySelector('a[href="/learn/getting-started/"]');
    const inactiveChild = nav.querySelector('a[href="/learn/advanced/"]');
    expect(learnLink?.getAttribute("aria-current")).toBe("page");
    expect(activeChild?.getAttribute("data-active")).toBe("");
    expect(inactiveChild?.hasAttribute("data-active")).toBe(false);
  });

  it("marks exactly one sibling-prefix changelog child active", () => {
    setLocation("/docs/changelog/pkg-a/1.0.0");
    const nav = buildNestedChangelogNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[href="/docs/changelog"]')?.getAttribute("aria-current")).toBe(
      "page",
    );
    expect(nav.querySelectorAll('a[data-active=""]').length).toBe(1);
    expect(nav.querySelector('a[href="/docs/changelog/pkg-a"]')?.getAttribute("data-active")).toBe(
      "",
    );
    expect(nav.querySelector('a[href="/docs/changelog/pkg-b"]')?.hasAttribute("data-active")).toBe(
      false,
    );
  });

  it("prefers document.documentElement.dataset.zdCurrentPath over location.pathname", () => {
    setLocation("/blog/post-1");
    document.documentElement.dataset[CURRENT_PATH_DATASET_KEY] = "/docs/introduction";
    const nav = buildNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    const docsLink = nav.querySelector('a[href="/docs/"]');
    const blogLink = nav.querySelector('a[href="/blog/"]');
    expect(docsLink?.getAttribute("aria-current")).toBe("page");
    expect(blogLink?.getAttribute("aria-current")).toBeNull();
  });

  it("clears every active marker when the current path matches no nav entry", () => {
    setLocation("/about/");
    const nav = buildNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[aria-current="page"]')).toBeNull();
  });

  it("never activates a cross-origin nav link on this site's root route", () => {
    setLocation("/");
    const nav = buildCrossOriginNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(
      nav.querySelector('a[href="https://example-mock.workers.dev/"]')?.getAttribute("aria-current"),
    ).toBeNull();
    expect(nav.querySelector('a[aria-current="page"]')).toBeNull();
  });

  it("never lets a cross-origin nav link outrank a same-origin match", () => {
    setLocation("/docs/section/sub-page");
    const nav = buildCrossOriginNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(
      nav.querySelector('a[href="/docs/section/sub-page"]')?.getAttribute("aria-current"),
    ).toBe("page");
    expect(nav.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it("ignores a cross-origin nav link whose pathname mirrors a real route", () => {
    setLocation("/docs/section");
    const nav = document.createElement("nav");
    nav.setAttribute("data-header-nav", "");
    nav.innerHTML = `
      <a data-nav-item href="/blog/">Blog</a>
      <a data-nav-item href="https://example-mock.workers.dev/docs/section">Mock</a>
    `;
    document.body.appendChild(nav);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[aria-current="page"]')).toBeNull();
  });

  it("keeps a cross-origin dropdown child out of the match set", () => {
    setLocation("/");
    const nav = document.createElement("nav");
    nav.setAttribute("data-header-nav", "");
    nav.innerHTML = `
      <div data-nav-item data-nav-item-dropdown>
        <a href="/learn/">Learn</a>
        <div>
          <a href="/learn/advanced/">Advanced</a>
          <a href="https://example-mock.workers.dev/">Mock</a>
        </div>
      </div>
    `;
    document.body.appendChild(nav);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[data-active=""]')).toBeNull();
    expect(nav.querySelector('a[aria-current="page"]')).toBeNull();
  });

  it("still matches a same-origin absolute href by its pathname", () => {
    setLocation("/docs/section/deep");
    const nav = document.createElement("nav");
    nav.setAttribute("data-header-nav", "");
    nav.innerHTML = `
      <a data-nav-item href="http://localhost/docs/section">Section</a>
      <a data-nav-item href="/blog/">Blog</a>
    `;
    document.body.appendChild(nav);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(
      nav.querySelector('a[href="http://localhost/docs/section"]')?.getAttribute("aria-current"),
    ).toBe("page");
  });

  it("keeps SSR's category-resolved highlight on a route whose URL matches no nav path", () => {
    // The motivating case: "/" renders a docs/section entry. SSR marked
    // Section active via activeCategory; before #3953 the client cleared it.
    setLocation("/");
    buildSectionBand("section");
    const nav = buildCategoryNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[href="/docs/section"]')?.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it("activates a dropdown parent when a child claims the page's category", () => {
    setLocation("/");
    buildSectionBand("deep");
    const nav = buildCategoryNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[href="/learn/"]')?.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelector('a[href="/learn/deep/"]')?.getAttribute("data-active")).toBe("");
    expect(nav.querySelector('a[href="/docs/section"]')?.getAttribute("aria-current")).toBeNull();
  });

  it("still honors a path match for an item that declares no category", () => {
    // SSR ORs category and path per item; the client must too, not either/or.
    setLocation("/blog/post");
    buildSectionBand("section");
    const nav = document.createElement("nav");
    nav.setAttribute("data-header-nav", "");
    nav.innerHTML = `
      <a data-nav-item data-nav-category="section" href="/docs/section">Section</a>
      <a data-nav-item href="/blog">Blog</a>
    `;
    document.body.appendChild(nav);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[href="/blog"]')?.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelector('a[href="/docs/section"]')?.getAttribute("aria-current")).toBe("page");
  });

  it("falls back to path-only matching when the page publishes no section", () => {
    setLocation("/docs/other");
    const nav = buildCategoryNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[href="/docs/other"]')?.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelector('a[href="/docs/section"]')?.getAttribute("aria-current")).toBeNull();
  });

  it("ignores an empty section attribute rather than matching empty categories", () => {
    setLocation("/docs/other");
    buildSectionBand("");
    const nav = buildCategoryNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(nav.querySelector('a[href="/docs/other"]')?.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it("keeps the category highlight when the band is parsed after the header script", () => {
    // The shipped DOM order: NAV_OVERFLOW_SCRIPT is inlined inside <header>,
    // so at its top-level run `.zd-doc-content-band` (and its
    // data-zd-nav-section) does not exist yet. Repainting there would fall
    // back to path-only matching and clear SSR's category highlight, and
    // AFTER_NAVIGATE_EVENT never fires on initial load to put it back.
    setLocation("/");
    Object.defineProperty(document, "readyState", { configurable: true, get: () => "loading" });
    const nav = buildCategoryNav();

    new Function(NAV_OVERFLOW_SCRIPT)();

    // Parser reaches the content band only after the header script ran.
    buildSectionBand("section");
    Object.defineProperty(document, "readyState", { configurable: true, get: () => "complete" });
    document.dispatchEvent(new Event("DOMContentLoaded"));

    expect(nav.querySelector('a[href="/docs/section"]')?.getAttribute("aria-current")).toBe("page");
    expect(nav.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it("transfers a collapsed plain current item to the toggle and visible clone", () => {
    setLocation("/blog/post-1");
    const nav = buildNav();
    const { menu, toggle } = appendOverflowControls(nav, 250);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expectMoreToggleState(toggle, true);
    const blogClone = findMenuLink(menu, "/blog/");
    expect(blogClone?.getAttribute("aria-current")).toBe("page");
    expect(menu.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);

    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(menu.classList.contains("hidden")).toBe(false);
    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("marks a collapsed dropdown parent route as the sole current clone", () => {
    setLocation("/learn/");
    const nav = buildNav();
    const { menu, toggle } = appendOverflowControls(nav, 150);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expectMoreToggleState(toggle, true);
    expect(findMenuLink(menu, "/learn/")?.getAttribute("aria-current")).toBe("page");
    expect(findMenuLink(menu, "/learn/getting-started/")?.hasAttribute("aria-current")).toBe(
      false,
    );
    expect(menu.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it("marks the deepest collapsed dropdown child as the sole current clone", () => {
    setLocation("/learn/getting-started/setup");
    const nav = buildNav();
    const { menu, toggle } = appendOverflowControls(nav, 150);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expectMoreToggleState(toggle, true);
    const parentClone = findMenuLink(menu, "/learn/");
    const childClone = findMenuLink(menu, "/learn/getting-started/");
    expect(parentClone?.classList.contains("text-accent")).toBe(true);
    expect(parentClone?.hasAttribute("aria-current")).toBe(false);
    expect(childClone?.getAttribute("aria-current")).toBe("page");
    expect(menu.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it("keeps the toggle inactive when only inactive entries collapse", () => {
    setLocation("/docs/introduction");
    const nav = buildNav();
    const { menu, toggle } = appendOverflowControls(nav, 250);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expectMoreToggleState(toggle, false);
    expect(findMenuLink(menu, "/blog/")?.hasAttribute("aria-current")).toBe(false);
    expect(menu.querySelectorAll('a[aria-current="page"]')).toHaveLength(0);
  });

  it("clears transferred state when overflow disappears or nav is unmeasurable", () => {
    setLocation("/blog/post-1");
    const nav = buildNav();
    const { container, toggle } = appendOverflowControls(nav, 250);

    new Function(NAV_OVERFLOW_SCRIPT)();
    expectMoreToggleState(toggle, true);

    toggle.click();
    const resize = resizeCallbacks[resizeCallbacks.length - 1];
    expect(resize).toBeDefined();

    nav.dataset.testClientWidth = "400";
    resize?.([], {} as ResizeObserver);

    expectMoreToggleState(toggle, false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(container.style.display).toBe("none");

    nav.dataset.testClientWidth = "250";
    resize?.([], {} as ResizeObserver);
    expectMoreToggleState(toggle, true);

    nav.dataset.testClientWidth = "0";
    resize?.([], {} as ResizeObserver);

    expectMoreToggleState(toggle, false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(container.style.display).toBe("none");
  });
  it("copies each collapsed entry's own category icon once, before a label-only name", () => {
    setLocation("/learn/");
    const { menu } = mountSsrNav(HEADER_ICONS, 150);

    new Function(NAV_OVERFLOW_SCRIPT)();

    const rows = (): HTMLAnchorElement[] => Array.from(menu.querySelectorAll("a"));
    const snapshot = () => rows().map((row) => ({
      text: row.textContent,
      icons: Array.from(row.querySelectorAll("svg")).map((svg) => svg.getAttribute("data-zd-category-icon")),
      firstIsIcon: row.firstElementChild?.matches("svg[data-zd-category-icon]") ?? false,
      display: row.classList.contains("block") ? "block" : row.classList.contains("flex") ? "flex" : "none",
    }));
    const expected = [
      { text: "Learn", icons: ["learn"], firstIsIcon: true, display: "flex" },
      { text: "Getting Started", icons: ["getting-started"], firstIsIcon: true, display: "flex" },
      { text: "Advanced", icons: [], firstIsIcon: false, display: "block" },
      { text: "Blog", icons: ["blog"], firstIsIcon: true, display: "flex" },
      { text: "About", icons: [], firstIsIcon: false, display: "block" },
    ];
    expect(snapshot()).toEqual(expected);
    for (const icon of menu.querySelectorAll("svg")) {
      expect(icon.getAttribute("aria-hidden")).toBe("true");
      expect(icon.getAttribute("focusable")).toBe("false");
    }
    for (const row of rows().filter((r) => r.classList.contains("flex"))) {
      for (const token of NAV_MENU_ICON_ROW) expect(row.classList.contains(token)).toBe(true);
    }

    // Resizing rebuilds the menu from scratch: no duplicated icons or rows.
    const resize = resizeCallbacks[resizeCallbacks.length - 1]!;
    resize([], {} as ResizeObserver);
    resize([], {} as ResizeObserver);
    expect(snapshot()).toEqual(expected);
  });

  it("repaints the dropdown chevron, never the leading category icon", () => {
    setLocation("/learn/");
    const { nav } = mountSsrNav(HEADER_ICONS, 1000);

    new Function(NAV_OVERFLOW_SCRIPT)();

    const parent = nav.querySelector<HTMLAnchorElement>('[data-nav-item-dropdown] > a')!;
    const [icon, chevron] = Array.from(parent.querySelectorAll("svg"));
    expect(parent.getAttribute("aria-current")).toBe("page");
    expect(icon?.getAttribute("data-zd-category-icon")).toBe("learn");
    expect(icon?.getAttribute("class")).toBe("shrink-0");
    for (const token of NAV_CHEVRON_ACTIVE) expect(chevron?.classList.contains(token)).toBe(true);
    expect(parent.textContent).toBe("Learn");
  });

  it("leaves rows text-only when the nav carries no category icons", () => {
    setLocation("/learn/");
    const { menu } = mountSsrNav(undefined, 150);

    new Function(NAV_OVERFLOW_SCRIPT)();

    expect(menu.querySelectorAll("a")).toHaveLength(5);
    expect(menu.querySelector("svg")).toBeNull();
    for (const row of menu.querySelectorAll("a")) expect(row.classList.contains("block")).toBe(true);
  });
});
