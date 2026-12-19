import { describe, expect, it } from "vitest";
import { parse } from "parse5";

import { FOOTER_COPYRIGHT_LINK, expectedFooterCopyrightText } from "../demos/config.mjs";
import { copyrightProblem, exactlyOnceProblem, inspectPage } from "../demos/verify.mjs";

const icon = (slug) => `<svg data-zd-category-icon="${slug}"><use href="/_zd/category-icons/x.svg#glyph"></use></svg>`;
const copyright = (year, link = `<a href="${FOOTER_COPYRIGHT_LINK.href}">zudo-doc</a>`) =>
  `<div class="text-center zd-footer-copyright-links">Copyright © ${year} Your Name. Built with ${link}.</div>`;

function page({ header = "", home = "", sidebar = "", drawer = "", content = "", footer = "" } = {}) {
  return parse(`<!doctype html><html><body>
    <header><nav data-header-nav>${header}</nav><aside data-zd-mobile-sidebar>${drawer}</aside></header>
    <aside id="desktop-sidebar">${sidebar}</aside>
    <main><section data-zd-home-sitemap>${home}</section><div class="zd-content">${content}</div></main>
    <footer>${footer}</footer>
  </body></html>`);
}

describe("inspectPage icon regions", () => {
  it("scopes each icon to its own region", () => {
    const { icons } = inspectPage(
      page({
        header: icon("a"),
        home: icon("b"),
        sidebar: icon("c"),
        drawer: icon("d"),
        content: icon("e"),
      }),
    );
    expect(icons).toEqual([
      { slug: "a", region: "header" },
      { slug: "d", region: "drawer" },
      { slug: "c", region: "sidebar" },
      { slug: "b", region: "home-grid" },
      { slug: "e", region: "content" },
    ]);
  });

  it("a header icon never counts toward the home grid", () => {
    const { icons } = inspectPage(page({ header: icon("a") + icon("b") }));
    const home = icons.filter((entry) => entry.region === "home-grid").map((entry) => entry.slug);
    expect(exactlyOnceProblem(home, ["a", "b"])).not.toBeNull();
  });
});

describe("exactlyOnceProblem", () => {
  it("accepts each expected slug exactly once in any order", () => {
    expect(exactlyOnceProblem(["b", "a"], ["a", "b"])).toBeNull();
    expect(exactlyOnceProblem([], [])).toBeNull();
  });

  it("rejects missing, duplicated and extra slugs", () => {
    expect(exactlyOnceProblem(["a"], ["a", "b"])).toMatch(/expected/);
    expect(exactlyOnceProblem(["a", "a", "b"], ["a", "b"])).toMatch(/expected/);
    expect(exactlyOnceProblem(["a", "b", "c"], ["a", "b"])).toMatch(/expected/);
  });
});

describe("copyrightProblem", () => {
  const year = 2031;

  it("accepts the starter notice with one zudo-doc link", () => {
    const facts = inspectPage(page({ footer: copyright(year) }));
    expect(facts.copyrights[0].text).toBe(expectedFooterCopyrightText(year));
    expect(copyrightProblem(facts, year)).toBeNull();
  });

  it("rejects a missing notice, another year, plain text or a second link", () => {
    expect(copyrightProblem(inspectPage(page()), year)).toMatch(/0 copyright blocks/);
    expect(copyrightProblem(inspectPage(page({ footer: copyright(2030) })), year)).toMatch(/text/);
    expect(copyrightProblem(inspectPage(page({ footer: copyright(year, "zudo-doc") })), year)).toMatch(
      /0 anchors/,
    );
    expect(
      copyrightProblem(
        inspectPage(page({ footer: copyright(year, `<a href="https://example.com/">zudo-doc</a>`) })),
        year,
      ),
    ).toMatch(/anchor/);
    expect(
      copyrightProblem(
        inspectPage(
          page({ footer: copyright(year), content: `<a href="${FOOTER_COPYRIGHT_LINK.href}">site</a>` }),
        ),
        year,
      ),
    ).toMatch(/2 links/);
  });
});
