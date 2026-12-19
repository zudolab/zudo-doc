/** @jsxRuntime automatic */
import { describe, expect, it } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import "./island-metadata.js";
import { createHeaderWithDefaults } from "../index.js";
import { makeFakeChromeContext } from "../../__tests__/fixtures/fake-chrome-context.js";
import type { ChromeContext } from "../../factory-context/index.js";
import type { PreparedCategoryIcons } from "../../category-icons/index.js";

// The opt-in travels on the prepared bank, never on settings (#4954).
const HEADER_NAV = [
  { label: "Guides", path: "/docs/guides", categoryMatch: "guides" },
  {
    label: "More",
    path: "/docs/more",
    children: [{ label: "Ref", path: "/docs/ref", categoryMatch: "ref" }],
  },
  { label: "All", path: "/docs/all", categoryMatch: "!" },
];

function renderWith(bank: PreparedCategoryIcons | undefined, base = "/", currentVersion?: string) {
  const calls: Array<[string, string | undefined]> = [];
  const ctx = makeFakeChromeContext({
    settings: { base, headerNav: HEADER_NAV },
    overrides: {
      loadNavSourceDocs: ((lang: string, version?: string) => {
        calls.push([lang, version]);
        return { docs: [], navDocs: [], categoryMeta: new Map(), localeSlugSet: new Set() };
      }) as ChromeContext["loadNavSourceDocs"],
      ...(bank ? { resolveCategoryIcons: () => bank } : {}),
    } as Partial<ChromeContext>,
  });
  const HeaderWithDefaults = createHeaderWithDefaults(ctx);
  const html = render(
    <HeaderWithDefaults lang="ja" currentPath="/docs/guides" currentVersion={currentVersion} hideSidebarToggle />,
  );
  // Only the nav markup: the inline overflow script names the icon selector.
  return { html: /<nav aria-label="Main"[\s\S]*?<\/nav>/.exec(html)![0], calls };
}

const bank = (headerNav?: true): PreparedCategoryIcons => ({
  style: "rounded",
  bySlug: { guides: "book-open", ref: "library", unused: "rocket" },
  leaves: [],
  ...(headerNav ? { headerNav } : {}),
});

describe("HeaderWithDefaults — header-nav category icons", () => {
  it("draws mapped entries and declares only their assets when the bank opts in", () => {
    const { html, calls } = renderWith(bank(true), "/site/", "1.0");
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every(call => call[0] === "ja" && call[1] === "1.0")).toBe(true);
    expect(html).toContain('data-zd-category-assets="rounded/book-open.svg rounded/library.svg"');
    expect(html).toContain('<use href="/site/_zd/category-icons/rounded/book-open.svg#glyph">');
    expect(html).toContain('data-zd-category-icon="ref"');
    expect(html).not.toContain("rocket");
    expect(html).not.toContain('data-zd-category-icon="!"');
  });

  it.each([
    ["the bank does not opt in", bank()],
    ["category icons are disabled", undefined],
  ])("renders no icon or asset declaration when %s", (_label, input) => {
    const { html } = renderWith(input);
    expect(html).not.toContain("data-zd-category");
  });
});
