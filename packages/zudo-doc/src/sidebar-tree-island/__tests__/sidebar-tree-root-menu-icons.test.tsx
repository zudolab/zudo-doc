/** @jsxRuntime automatic */
/** @vitest-environment happy-dom */
import { afterEach, describe, expect, it } from "vitest";
import { renderIsland, renderSsr, flushAll } from "../../__tests__/helpers/zudo-react.js";
import { SidebarTree, type SidebarTreeProps } from "../index.js";
import type { SidebarNavNode, SidebarRootMenuItem } from "../../sidebar/types.js";
import { disposeSidebarScrollPreserve } from "../sidebar-scroll-preserve.js";
import type { CategoryIconLookup } from "../../category-icons/index.js";

const CHEVRON = 'viewBox="0 0 103.395 107.049"';
const NODES: SidebarNavNode[] = [
  { slug: "about", label: "About", position: 0, href: "/docs/about", hasPage: true, children: [] },
];
const ICONS: CategoryIconLookup = { style: "rounded", bySlug: { "getting-started": "rocket", guides: "book" }, base: "/" };
const MENU: SidebarRootMenuItem[] = [
  { label: "Getting Started", href: "/docs/getting-started/", categorySlug: "getting-started" },
  { label: "Guides", href: "/docs/guides/", categorySlug: "guides",
    children: [{ label: "Child", href: "/docs/guides/child/" }] },
  { label: "Components", href: "/docs/components/" },
];

function row(scope: ParentNode, href: string) {
  return scope.querySelector(`nav > div > div > a[href="${href}"]`);
}

function expectIcons(scope: ParentNode) {
  for (const [href, slug] of [["/docs/getting-started/", "getting-started"], ["/docs/guides/", "guides"]] as const) {
    const icon = row(scope, href)?.querySelector("svg");
    expect(icon?.getAttribute("data-zd-category-icon")).toBe(slug);
    expect(icon?.getAttribute("width")).toBe("14");
    expect(icon?.getAttribute("height")).toBe("14");
  }
  const plain = row(scope, "/docs/components/")?.querySelector("svg");
  expect(plain?.hasAttribute("data-zd-category-icon")).toBe(false);
  expect(plain?.getAttribute("viewBox")).toBe("0 0 103.395 107.049");
}

let view: Awaited<ReturnType<typeof renderIsland<SidebarTreeProps>>> | undefined;
afterEach(() => {
  view?.dispose();
  view = undefined;
  disposeSidebarScrollPreserve(document);
  sessionStorage.clear();
});

describe("SidebarTree root menu category icons (#4949)", () => {
  it("renders mapped rows with the 14px icon and keeps the chevron elsewhere in SSR", () => {
    const html = renderSsr(<SidebarTree nodes={NODES} rootMenuItems={MENU} categoryIcons={ICONS} />);
    const host = document.createElement("div");
    host.innerHTML = html;
    expectIcons(host);
    expect(html).toContain('href="/_zd/category-icons/rounded/rocket.svg#glyph"');
    expect(host.querySelector("nav")?.getAttribute("data-zd-category-assets")).toBe("rounded/rocket.svg rounded/book.svg");
  });

  it("keeps the chevron markup unchanged without a lookup", () => {
    const html = renderSsr(<SidebarTree nodes={NODES} rootMenuItems={MENU} />);
    expect(html).not.toContain("data-zd-category-icon");
    expect(html).not.toContain("data-zd-category-assets");
    expect(html.split(CHEVRON)).toHaveLength(4);
  });

  it("hydrates the SSR root menu without diagnostics and keeps icons after Back to main menu", async () => {
    view = await renderIsland(SidebarTree, { nodes: NODES, rootMenuItems: MENU, categoryIcons: ICONS },
      { identity: { component: "SidebarTree", build: "test" } });
    expect(view.diagnostics).toEqual([]);
    expectIcons(view.root);
    view.dispose();

    view = await renderIsland(SidebarTree, { nodes: NODES, currentSlug: "about", rootMenuItems: MENU, categoryIcons: ICONS },
      { identity: { component: "SidebarTree", build: "test" } });
    expect(view.diagnostics).toEqual([]);
    expect(row(view.root, "/docs/guides/")).toBeNull();
    view.root.querySelector<HTMLButtonElement>("nav > button")!.click();
    await flushAll();
    expectIcons(view.root);
    expect(view.root.querySelector("nav")?.getAttribute("data-zd-category-assets")).toBe("rounded/rocket.svg rounded/book.svg");
    view.root.querySelector<HTMLButtonElement>('button[aria-label="Expand Guides"]')!.click();
    await flushAll();
    expect(view.root.querySelector('a[href="/docs/guides/child/"]')?.querySelector("svg")).toBeNull();
    view.root.querySelector<HTMLButtonElement>("nav > button")!.click();
    await flushAll();
    expect(view.root.querySelector('input[aria-label="Filter navigation"]')).not.toBeNull();
  });
});
