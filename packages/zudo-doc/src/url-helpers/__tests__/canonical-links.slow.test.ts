import { parse, type DefaultTreeAdapterMap } from "parse5";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

it("matches sidebar, category and search links to zfb static routes (#4992)", () => {
  const root = mkdtempSync(join(tmpdir(), "zudo-doc-links-"));
  try {
    cpSync(resolve(__dirname, "../../__tests__/fixtures/route-injection-i18n"), root, { recursive: true });
    symlinkSync(resolve(__dirname, "../../../../../node_modules"), join(root, "node_modules"), "junction");
    mkdirSync(join(root, "pages"));
    const settings = join(root, "src/config/settings.ts");
    writeFileSync(settings, readFileSync(settings, "utf8")
      .replace("defaultLocaleOnlyPrefixes: []", 'defaultLocaleOnlyPrefixes: ["/docs/限定/"]')
      .replace("headerRightItems: []", 'headerRightItems: [{ type: "component", component: "language-switcher" }]'));
    const only = join(root, "src/content/docs/限定");
    mkdirSync(only);
    writeFileSync(join(only, "only.mdx"), "---\ntitle: English only\n---\n\nEnglish only\n");
    const names = ["what-is-this?", "name#fragment", "percent%3F", "日本語-page", "test*slug"];
    for (const collection of ["docs", "docs-ja"]) {
      const dir = join(root, "src/content", collection, "x/nested");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "index.mdx"), '---\ntitle: Index\n---\n\n<CategoryNav category="x/nested" />\n');
      names.forEach((name, index) => {
        // Keep the checkout portable. Windows forbids ? and * in filenames.
        const override = process.platform === "win32" && /[?*]/.test(name);
        const file = override ? "page-" + index : name;
        const slug = override ? `slug: "x/nested/${name}"\n` : "";
        writeFileSync(join(dir, file + ".mdx"), `---\ntitle: Page ${index}\n${slug}---\n\nMarker-${collection}-${index}\n`);
      });
    }
    execFileSync("zfb", ["build"], {
      cwd: root, timeout: 150_000,
    });

    const read = (file: string) => readFileSync(join(root, "dist", file), "utf8");
    const { routes }: { routes: { output: string; url: string }[] } = JSON.parse(read("__zfb/routes.json"));
    const search: { id: string; url: string }[] = JSON.parse(read("search-index.json"));
    const onlyUrl = "/docs/%E9%99%90%E5%AE%9A/only";
    expect(routes.some((r) => r.url === onlyUrl)).toBe(true);
    expect(routes.some((r) => r.url === "/ja" + onlyUrl)).toBe(false);
    expect(read("docs/限定/only/index.html")).not.toContain("/ja" + onlyUrl);
    expect(read("docs/x/nested/index.html")).toContain("/ja/docs/x/nested/");
    for (const prefix of ["", "ja/"]) {
      const html = read(prefix + "docs/x/nested/index.html");
      // Parse as HTML5. A bare href ending in "/" retains its final slash.
      const sidebar: string[] = [];
      const content: string[] = [];
      let props = "";
      function visit(node: DefaultTreeAdapterMap["node"], links?: string[]) {
        if ("tagName" in node) {
          const attr = (name: string) => node.attrs.find((a) => a.name === name)?.value;
          if (attr("data-zfb-island") === "SidebarTree") {
            props = attr("data-props") ?? "";
            links = sidebar;
          }
          if (node.tagName === "main") links = content;
          if (node.tagName === "a") links?.push(attr("href") ?? "");
        }
        if ("childNodes" in node) node.childNodes.forEach((child) => visit(child, links));
      }
      visit(parse(html));
      names.forEach((name, index) => {
        const slug = "x/nested/" + name;
        const route = routes.find((r) => r.output === prefix + "docs/" + slug + "/index.html")!;
        const href = route.url + "/";
        expect(read(route.output)).toContain(`Marker-${prefix ? "docs-ja" : "docs"}-${index}`);
        expect(props).toContain(JSON.stringify(slug));
        expect(props).toContain(JSON.stringify(href));
        expect(sidebar).toContain(href);
        expect(content).toContain(href);
        expect(search.find((item) => item.id === prefix + slug)?.url).toBe(href);
      });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
