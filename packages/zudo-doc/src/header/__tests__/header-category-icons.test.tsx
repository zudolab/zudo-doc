/** @jsxRuntime automatic */
// Opt-in header-nav category icons (zudolab/zudo-doc#4954). An entry draws a
// decorative icon only through its own exact `categoryMatch`; with no lookup
// the nav must stay byte-identical to the pre-feature markup pinned below.

import { describe, expect, it } from "vitest";
import { renderSsr as render } from "../../__tests__/helpers/zudo-react.js";
import { Header, type HeaderProps } from "../header.js";
import type { CategoryIconLookup } from "../../category-icons/index.js";
import type { HeaderNavItem } from "../types.js";

// Rendered by header.tsx before #4954 for NAV below (same props, no icons).
const GOLDEN_NAV = "<nav aria-label=\"Main\" class=\"relative ml-hsp-xl hidden min-w-0 flex-1 items-center gap-x-hsp-2xs whitespace-nowrap lg:flex\" data-header-nav=\"true\"><a href=\"/docs/getting-started\" data-nav-category=\"getting-started\" data-nav-item=\"true\" class=\"px-hsp-md py-vsp-2xs text-small font-medium transition-colors duration-0 shrink-0 text-muted hover:text-accent hover:underline focus:underline focus:text-accent\">Start</a><div class=\"group relative shrink-0\" data-nav-item=\"true\" data-nav-item-dropdown=\"true\"><a href=\"/docs/guides\" aria-current=\"page\" data-nav-category=\"guides\" aria-haspopup=\"true\" aria-expanded=\"false\" class=\"flex items-center gap-x-hsp-xs px-hsp-md py-vsp-2xs text-small font-medium transition-colors duration-0 bg-fg text-bg\">Guides<svg class=\"h-[0.5rem] w-[0.5rem] shrink-0 text-bg\" fill=\"none\" viewBox=\"0 0 24 24\" stroke=\"currentColor\" stroke-width=\"3\" aria-hidden=\"true\"><path stroke-linecap=\"round\" stroke-linejoin=\"round\" d=\"M19 9l-7 7-7-7\"></path></svg></a><div class=\"absolute left-0 top-full z-dropdown hidden group-hover:block group-focus-within:block pt-vsp-3xs\"><div class=\"min-w-[10rem] border border-muted rounded bg-surface shadow-lg py-vsp-3xs\"><a href=\"/docs/guides/intro\" data-nav-category=\"intro\" data-active=\"\" class=\"block px-hsp-md py-vsp-2xs text-small hover:bg-accent/10 hover:underline focus-visible:underline font-bold text-accent\">Intro</a><a href=\"/docs/guides/plain\" class=\"block px-hsp-md py-vsp-2xs text-small hover:bg-accent/10 hover:underline focus-visible:underline text-fg hover:text-accent focus-visible:text-accent\">Plain</a></div></div></div><a href=\"/docs/reference\" data-nav-category=\"!\" data-nav-item=\"true\" class=\"px-hsp-md py-vsp-2xs text-small font-medium transition-colors duration-0 shrink-0 text-muted hover:text-accent hover:underline focus:underline focus:text-accent\">Ref</a><div class=\"relative shrink-0\" data-nav-more=\"true\" style=\"display:none\"><button type=\"button\" class=\"px-hsp-md py-vsp-2xs text-small font-medium text-muted hover:text-accent focus-visible:text-accent hover:underline focus-visible:underline cursor-pointer\" data-nav-more-toggle=\"true\" aria-expanded=\"false\">···</button><ul class=\"absolute right-0 top-full z-dropdown mt-vsp-3xs hidden min-w-[8rem] border border-muted rounded bg-surface shadow-lg whitespace-nowrap\" data-nav-more-menu=\"true\"></ul></div></nav>";

const NAV: HeaderNavItem[] = [
  { label: "Start", path: "/docs/getting-started", categoryMatch: "getting-started" },
  {
    label: "Guides",
    path: "/docs/guides",
    categoryMatch: "guides",
    children: [
      { label: "Intro", path: "/docs/guides/intro", categoryMatch: "intro" },
      { label: "Plain", path: "/docs/guides/plain" },
    ],
  },
  { label: "Ref", path: "/docs/reference", categoryMatch: "!" },
];

const ICONS: CategoryIconLookup = {
  style: "rounded",
  bySlug: { "getting-started": "rocket", guides: "book-open", intro: "sparkles" },
};

function props(overrides: Partial<HeaderProps> = {}): HeaderProps {
  return {
    lang: "en",
    currentPath: "/docs/guides/intro",
    activeCategory: "guides",
    persistKey: "header-en",
    siteName: "S",
    headerNav: NAV,
    headerRightItems: [],
    colorModeEnabled: false,
    hasLocales: false,
    hasVersions: false,
    githubRepoUrl: null,
    githubLabel: "GitHub",
    urlHelpers: { withBase: (p) => p, stripBase: (p) => p, navHref: (p) => p },
    i18n: { defaultLocale: "en", locales: ["en"], t: (k) => k },
    ...overrides,
  };
}

function nav(html: string): string {
  const match = /<nav aria-label="Main"[\s\S]*?<\/nav>/.exec(html);
  if (!match) throw new Error("no main nav");
  return match[0];
}

function anchor(html: string, href: string): string {
  const match = new RegExp(`<a href="${href}"[^>]*>[\\s\\S]*?</a>`).exec(html);
  if (!match) throw new Error(`no anchor ${href}`);
  return match[0];
}

function icon(slug: string, id: string, base = ""): string {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" class="shrink-0" aria-hidden="true" focusable="false" data-zd-category-icon="${slug}"><use href="${base}/_zd/category-icons/rounded/${id}.svg#glyph"></use></svg>`;
}

const textOf = (markup: string) => markup.replace(/<[^>]+>/g, "");

describe("Header category icons — off", () => {
  it.each<[string, Partial<HeaderProps>]>([
    ["omitted", {}],
    ["undefined", { categoryIcons: undefined }],
    ["no mapped match", { categoryIcons: { style: "rounded", bySlug: { other: "rocket" } } }],
  ])("renders the pre-feature nav byte-for-byte when the lookup is %s", (_label, extra) => {
    const html = nav(render(<Header {...props(extra)} />));
    expect(html).toBe(GOLDEN_NAV);
    expect(html).not.toContain("data-zd-category");
  });
});

describe("Header category icons — on", () => {
  const html = nav(render(<Header {...props({ categoryIcons: ICONS })} />));

  it("declares exactly the rendered icons on the nav for asset emission", () => {
    expect(html).toContain(
      'data-header-nav="true" data-zd-category-assets="rounded/rocket.svg rounded/book-open.svg rounded/sparkles.svg"',
    );
  });

  it("puts a decorative 16px icon before a flat link label", () => {
    const start = anchor(html, "/docs/getting-started");
    expect(start).toContain(
      'class="px-hsp-md py-vsp-2xs text-small font-medium transition-colors duration-0 shrink-0 inline-flex items-center gap-x-hsp-xs text-muted',
    );
    expect(start).toMatch(new RegExp(`>${icon("getting-started", "rocket")}Start</a>$`));
    expect(textOf(start)).toBe("Start");
  });

  it("puts the parent's own icon before its label and keeps the chevron after it", () => {
    const parent = anchor(html, "/docs/guides");
    expect(parent).toContain(`>${icon("guides", "book-open")}Guides<svg class="h-[0.5rem] w-[0.5rem] shrink-0 text-bg"`);
    expect(textOf(parent)).toBe("Guides");
  });

  it("draws mapped dropdown children as flex rows and leaves unmapped ones unchanged", () => {
    expect(anchor(html, "/docs/guides/intro")).toBe(
      `<a href="/docs/guides/intro" data-nav-category="intro" data-active="" class="flex items-center gap-x-hsp-xs px-hsp-md py-vsp-2xs text-small hover:bg-accent/10 hover:underline focus-visible:underline font-bold text-accent">${icon("intro", "sparkles")}Intro</a>`,
    );
    expect(anchor(GOLDEN_NAV, "/docs/guides/plain")).toBe(anchor(html, "/docs/guides/plain"));
  });

  it("never draws an icon for the `!` catch-all, even if a lookup maps it", () => {
    const forced = nav(render(<Header {...props({
      categoryIcons: { style: "rounded", bySlug: { "!": "rocket" } },
    })} />));
    expect(forced).toBe(GOLDEN_NAV);
  });

  it("never infers a dropdown parent's icon from its children", () => {
    const childOnly = nav(render(<Header {...props({
      categoryIcons: { style: "rounded", bySlug: { intro: "sparkles" } },
    })} />));
    expect(anchor(childOnly, "/docs/guides")).toBe(anchor(GOLDEN_NAV, "/docs/guides"));
    expect(anchor(childOnly, "/docs/guides/intro")).toContain(icon("intro", "sparkles"));
    expect(childOnly).toContain('data-zd-category-assets="rounded/sparkles.svg"');
  });

  it("does not declare lookup entries the nav does not render", () => {
    const extra = nav(render(<Header {...props({
      categoryIcons: { style: "rounded", bySlug: { guides: "book-open", unrelated: "rocket" } },
    })} />));
    expect(extra).toContain('data-zd-category-assets="rounded/book-open.svg"');
    expect(extra).not.toContain("rocket");
  });

  it("prefixes the sprite href with the lookup base path", () => {
    const based = nav(render(<Header {...props({ categoryIcons: { ...ICONS, base: "/sub/" } })} />));
    expect(anchor(based, "/docs/getting-started")).toContain(icon("getting-started", "rocket", "/sub"));
  });
});
