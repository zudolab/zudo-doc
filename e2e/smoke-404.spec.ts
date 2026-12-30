import { test, expect } from "@playwright/test";
import { expectHtmlAttr, expectHtmlTagWithAttrs } from "./html-assertions";
import { readDistFile } from "./smoke-dist-helper";

test.describe("404 page: renders correctly", () => {
  let html: string;

  test.beforeAll(() => {
    html = readDistFile("404.html");
  });

  test("contains h1 with 404", () => {
    expect(html).toContain("<h1");
    expect(html).toContain(">404</h1>");
  });

  test("contains 'Page not found' text", () => {
    expect(html).toContain("Page not found");
  });

  test("contains a link back to home", () => {
    expectHtmlAttr(html, "href", "/");
  });

  test("has noindex robots meta tag", () => {
    // Match `noindex` as the leading directive; the renderer emits the
    // full `noindex, nofollow` form so we drop the literal closing quote
    // (matches the same prefix-only shape used in smoke-seo.spec.ts).
    expectHtmlTagWithAttrs(html, "meta", [
      ["name", "robots"],
      ["content", "noindex, nofollow"],
    ]);
  });
});

test("a missing resource retains its URL and HTTP status", async ({ request }) => {
  const path = "/missing-smoke-5004/";
  const response = await request.get(path, { maxRedirects: 0 });
  expect(response.status()).toBe(404);
  expect(new URL(response.url()).pathname).toBe(path);
  const html = await response.text();
  expectHtmlTagWithAttrs(html, "html", [["lang", "en"]]);
  expect(html).toContain("<title>Page Not Found");
  expect(html).toContain("Page not found.");
  expect(html).toContain("Back to Home");
});
