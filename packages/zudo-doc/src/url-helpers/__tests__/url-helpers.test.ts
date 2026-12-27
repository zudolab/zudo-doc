import { describe, it, expect } from "vitest";
import { makeUrlHelpers, type UrlHelperSettings } from "../index.js";
import type { FactoryI18n } from "../../factory-context/index.js";

// Fixture mirroring the showcase wiring: base "/", trailingSlash on, en default
// + ja locale, one default-locale-only prefix.
const baseSettings: UrlHelperSettings = {
  base: "/",
  trailingSlash: true,
  siteUrl: "https://example.com",
  defaultLocaleOnlyPrefixes: ["/docs/claude-md/"],
};

const i18n: FactoryI18n = {
  defaultLocale: "en",
  locales: ["en", "ja"],
  getLocaleLabel: (l) => l.toUpperCase(),
};

function helpers(overrides: Partial<UrlHelperSettings> = {}) {
  return makeUrlHelpers({ ...baseSettings, ...overrides }, i18n);
}

describe("normalizedBase + withBase", () => {
  it("normalizes a '/' base to empty string", () => {
    expect(helpers().normalizedBase).toBe("");
  });

  it("prefixes paths when base is a sub-path and appends trailing slash", () => {
    const h = helpers({ base: "/app/" });
    expect(h.normalizedBase).toBe("/app");
    expect(h.withBase("/docs/x")).toBe("/app/docs/x/");
  });

  it("does not append a trailing slash to file-extension paths", () => {
    expect(helpers().withBase("/sitemap.xml")).toBe("/sitemap.xml");
  });

  it("preserves an explicit trailing slash on extension-bearing directories", () => {
    expect(helpers().withBase("/files/img/logo.svg/")).toBe("/files/img/logo.svg/");
  });

  it("omits the trailing slash when trailingSlash is false", () => {
    expect(helpers({ trailingSlash: false }).withBase("/docs/x")).toBe("/docs/x");
  });
});

describe("navHref", () => {
  const h = helpers();
  it("default locale, no version", () => {
    expect(h.navHref("/docs/getting-started", "en", undefined)).toBe("/docs/getting-started/");
  });
  it("non-default locale inserts locale prefix", () => {
    expect(h.navHref("/docs/getting-started", "ja", undefined)).toBe("/ja/docs/getting-started/");
  });
  it("version prefix precedes locale", () => {
    expect(h.navHref("/docs/getting-started", "ja", "1.0")).toBe("/v/1.0/ja/docs/getting-started/");
  });
  it("undefined lang is treated as default locale", () => {
    expect(h.navHref("/docs/guides", undefined, "1.0")).toBe("/v/1.0/docs/guides/");
  });
  it("defaultLocaleOnly path on a ja surface drops the locale prefix (#2569)", () => {
    expect(h.navHref("/docs/claude-md/setup", "ja", undefined)).toBe("/docs/claude-md/setup/");
  });
  it("versioned defaultLocaleOnly path preserves the version and drops the locale (#2569)", () => {
    expect(h.navHref("/docs/claude-md/setup", "ja", "1.0")).toBe("/v/1.0/docs/claude-md/setup/");
  });
  it("versioned: false suppresses the /v/{version} prefix (#3216/#3190)", () => {
    expect(h.navHref("/docs/claude", "en", "1.0", false)).toBe("/docs/claude/");
  });

  // zudolab/zudo-doc#3952. Every one of these returned a same-origin nonsense
  // href before the fix (e.g. "/jahttps://other.example/"), which also defeated
  // the #3950 cross-origin active-state guard, since the mangled result IS
  // same-origin and therefore matchable again.
  describe("absolute cross-origin targets pass through untouched", () => {
    const cases: ReadonlyArray<readonly [string, string | undefined, string | undefined]> = [
      ["https://other.example/", "en", undefined],
      ["https://other.example/", "ja", undefined],
      ["https://other.example/", "ja", "1.0"],
      ["https://other.example/docs/section", "ja", "1.0"],
      ["http://other.example/", "ja", undefined],
    ];
    for (const [path, lang, version] of cases) {
      it(`${path} (lang=${lang}, version=${version})`, () => {
        expect(helpers().navHref(path, lang, version)).toBe(path);
        expect(helpers({ base: "/app/" }).navHref(path, lang, version)).toBe(path);
      });
    }

    it("matches resolveHref, which already passed externals through", () => {
      const withBasePath = helpers({ base: "/app/" });
      expect(withBasePath.navHref("https://other.example/", "ja", "1.0")).toBe(
        withBasePath.resolveHref("https://other.example/"),
      );
    });

    it("still prefixes a same-origin path that merely contains 'http'", () => {
      expect(helpers().navHref("/docs/http-guide", "ja", undefined)).toBe(
        "/ja/docs/http-guide/",
      );
    });
  });
  it("versioned: false is a no-op without a currentVersion", () => {
    expect(h.navHref("/docs/claude", "en", undefined, false)).toBe("/docs/claude/");
  });
  it("versioned omitted (default) keeps the /v/{version} prefix", () => {
    expect(h.navHref("/docs/guides", "en", "1.0")).toBe("/v/1.0/docs/guides/");
  });
});

describe("getPathForLocale", () => {
  const h = helpers();
  it("adds locale prefix en → ja", () => {
    expect(h.getPathForLocale("/docs/x/", "en", "ja")).toBe("/ja/docs/x/");
  });
  it("removes locale prefix ja → en", () => {
    expect(h.getPathForLocale("/ja/docs/x/", "ja", "en")).toBe("/docs/x/");
  });
  it("keeps a versioned JA path intact ja → ja", () => {
    expect(h.getPathForLocale("/v/1.0/ja/docs/x/", "ja", "ja")).toBe("/v/1.0/ja/docs/x/");
  });
});

describe("isDefaultLocaleOnlyPath", () => {
  const h = helpers();
  it("true for a configured prefix", () => {
    expect(h.isDefaultLocaleOnlyPath("/docs/claude-md/")).toBe(true);
  });
  it("false for an unconfigured path", () => {
    expect(h.isDefaultLocaleOnlyPath("/docs/guides/")).toBe(false);
  });
});

describe("buildLocaleLinks", () => {
  const h = helpers();
  it("returns one link for a default-locale-only deep path", () => {
    const links = h.buildLocaleLinks("/docs/claude-md/x/", "en");
    expect(links).toHaveLength(1);
    expect(links[0]?.code).toBe("en");
    expect(links[0]?.active).toBe(true);
  });
  it("matches encoded current paths to raw default-only prefixes without changing hrefs", () => {
    const h = helpers({
      base: "/app/",
      defaultLocaleOnlyPrefixes: ["/docs/限定/", "/docs/sub/p%3F/"],
    });
    for (const slug of ["限定/only", "sub/p%3F/only"]) {
      const path = h.docsUrl(slug, "ja");
      expect(h.buildLocaleLinks(path, "en")).toEqual([
        { code: "en", label: "EN", href: path, active: true },
      ]);
      const versioned = h.versionedDocsUrl(slug, "1.0", "ja");
      expect(h.buildLocaleLinks(versioned, "en").map((link) => link.href)).toEqual([versioned]);
    }
    expect(h.docsUrl("限定/only", "ja")).toBe("/app/docs/%E9%99%90%E5%AE%9A/only/");
    expect(h.docsUrl("sub/p%3F/only", "ja")).toBe("/app/docs/sub/p%253F/only/");

    // "%3F" in a URL represents "?", distinct from a literal filename "%3F".
    const bilingual = "/app/docs/sub/p%3F/normal/?q=ok#here";
    expect(h.buildLocaleLinks(bilingual, "en").map((link) => link.href)).toEqual([
      bilingual, "/app/ja/docs/sub/p%3F/normal/?q=ok#here",
    ]);
    expect(h.buildLocaleLinks("/app/docs/sub%2Fp%253F/only/", "en")).toHaveLength(2);
  });

  it("keeps a literal percent prefix distinct from the encoded Japanese route", () => {
    const h = helpers({ defaultLocaleOnlyPrefixes: ["/docs/%E9%99%90%E5%AE%9A/"], trailingSlash: false });
    expect(h.buildLocaleLinks(h.docsUrl("限定/page"), "en")).toHaveLength(2);
    expect(h.buildLocaleLinks(h.docsUrl("%E9%99%90%E5%AE%9A"), "en")).toHaveLength(1);
  });

  it("returns all locales for a bilingual page with routed hrefs", () => {
    const links = h.buildLocaleLinks("/v/1.0/ja/docs/x/", "ja");
    expect(links.find((l) => l.code === "en")?.href).toBe("/v/1.0/docs/x/");
    expect(links.find((l) => l.code === "ja")?.href).toBe("/v/1.0/ja/docs/x/");
    expect(links.find((l) => l.code === "ja")?.active).toBe(true);
  });
});

describe("docsUrl / versionedDocsUrl / absoluteUrl / resolveHref", () => {
  const h = helpers();
  it("docsUrl honors locale", () => {
    expect(h.docsUrl("guides", "en")).toBe("/docs/guides/");
    expect(h.docsUrl("guides", "ja")).toBe("/ja/docs/guides/");
  });
  it("docsUrl remints a defaultLocaleOnly slug to the default-locale URL on ja (#2569)", () => {
    // defaultLocaleOnly docs only ship default-locale routes, so a ja nav surface
    // must link into the default-locale space instead of minting a /ja 404 href.
    expect(h.docsUrl("claude-md/setup", "ja")).toBe("/docs/claude-md/setup/");
    // en and non-defaultLocaleOnly ja hrefs are unchanged.
    expect(h.docsUrl("claude-md/setup", "en")).toBe("/docs/claude-md/setup/");
    expect(h.docsUrl("guides/intro", "ja")).toBe("/ja/docs/guides/intro/");
  });
  it("versionedDocsUrl nests locale after version", () => {
    expect(h.versionedDocsUrl("guides", "1.0", "ja")).toBe("/v/1.0/ja/docs/guides/");
  });
  it("versionedDocsUrl drops the locale for a defaultLocaleOnly slug but keeps the version (#2569)", () => {
    // Mirrors docsUrl/navHref: a defaultLocaleOnly doc has no non-default-locale
    // route, so a ja versioned surface must not mint /v/1.0/ja/docs/claude-md/... (404).
    expect(h.versionedDocsUrl("claude-md/setup", "1.0", "ja")).toBe("/v/1.0/docs/claude-md/setup/");
    // en and non-defaultLocaleOnly ja are unchanged.
    expect(h.versionedDocsUrl("claude-md/setup", "1.0", "en")).toBe("/v/1.0/docs/claude-md/setup/");
    expect(h.versionedDocsUrl("guides/intro", "1.0", "ja")).toBe("/v/1.0/ja/docs/guides/intro/");
  });
  it("absoluteUrl joins siteUrl, undefined when empty", () => {
    expect(h.absoluteUrl("/docs/x/")).toBe("https://example.com/docs/x/");
    expect(helpers({ siteUrl: "" }).absoluteUrl("/docs/x/")).toBeUndefined();
  });
  it("resolveHref passes external URLs through", () => {
    expect(h.resolveHref("https://x.test/y")).toBe("https://x.test/y");
    expect(h.resolveHref("/docs/x")).toBe("/docs/x/");
  });
});

describe("canonical document paths (#4992)", () => {
  it.each([
    ["what-is-this?", "what-is-this%3F"],
    ["name#fragment", "name%23fragment"],
    ["percent%3F", "percent%253F"],
    ["日本語-page", "%E6%97%A5%E6%9C%AC%E8%AA%9E-page"],
    ["!'()*", "%21%27%28%29%2A"],
  ])("encodes raw %s once in latest and versioned URLs", (raw, encoded) => {
    const h = helpers({ base: "/app/" });
    const slug = "nested dir/x/" + raw;
    const path = "/docs/nested%20dir/x/" + encoded;
    expect(h.docsUrl(slug)).toBe("/app" + path + "/");
    expect(h.versionedDocsUrl(slug, "1.0", "ja")).toBe("/app/v/1.0/ja" + path + "/");
    expect(helpers({ trailingSlash: false }).docsUrl(slug, "ja")).toBe("/ja" + path);
  });

  it("keeps locale fallback and authored href suffixes", () => {
    const h = helpers();
    expect(h.docsUrl("claude-md/why?", "ja")).toBe("/docs/claude-md/why%3F/");
    expect(h.resolveHref("/docs/why%3F?q=x#y")).toBe("/docs/why%3F/?q=x#y");
    expect(h.resolveHref("https://example.com/x?y#z")).toBe("https://example.com/x?y#z");
  });
});
