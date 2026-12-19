#!/usr/bin/env node
// Verify built starter-template demos (#4943).
//
// Usage: node scripts/demos/verify.mjs [all|minimal|standard|icon-navs]
//
// Asserts on each demo's built output, then records <out>/<template>/verified.json
// with a digest of dist/ and the deploy config; scripts/demos/deploy.mjs refuses
// to deploy anything whose digest no longer matches.

import { readFileSync, rmSync } from "node:fs";
import { join, posix } from "node:path";
import { pathToFileURL } from "node:url";

import { parse } from "parse5";

import {
  ALLOWED_WRANGLER_KEYS,
  CONTENT_PARITY_PAIRS,
  HEADERS_FILE,
  PROJECT_NAME,
  demoPaths,
  getDemo,
  resolveOutRoot,
  wranglerConfigFor,
} from "./config.mjs";
import { demosFromArgv, hashTree, sha256File, isDirectory, isFile, listFiles, log, readJson, run, writeJson } from "./lib.mjs";

const URL_ATTRIBUTES = new Set(["href", "src", "poster", "data-src"]);
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

export function readWranglerConfig(path) {
  const text = readFileSync(path, "utf8")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
  return JSON.parse(text);
}

function* walkElements(node) {
  if (node.attrs) yield node;
  for (const child of node.childNodes ?? []) yield* walkElements(child);
  if (node.content) yield* walkElements(node.content);
}

function attr(element, name) {
  return element.attrs.find((entry) => entry.name === name)?.value;
}

/** Resolve a site URL path the way Workers Static Assets with auto-trailing-slash would. */
export function resolvesInDist(distDir, urlPath) {
  let pathname = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  if (pathname === "") return true;
  pathname = posix.normalize(pathname);
  const target = join(distDir, pathname);
  if (pathname.endsWith("/")) return isFile(join(target, "index.html"));
  return isFile(target) || isFile(`${target}.html`) || isFile(join(target, "index.html"));
}

function pageUrl(file) {
  if (file === "index.html") return "/";
  if (file.endsWith("/index.html")) return `/${file.slice(0, -"index.html".length)}`;
  return `/${file}`;
}

class Checks {
  constructor(id) {
    this.id = id;
    this.failures = [];
    this.passed = [];
  }
  ok(condition, label, detail = "") {
    if (condition) this.passed.push(label);
    else this.failures.push(detail ? `${label}: ${detail}` : label);
    return condition;
  }
}

function sameSet(actual, expected) {
  const a = [...actual].sort();
  const e = [...expected].sort();
  return a.length === e.length && a.every((value, index) => value === e[index]);
}

function checkPages(checks, entry, distDir, htmlFiles) {
  const expected = [
    "404.html",
    "index.html",
    ...entry.docSlugs.map((slug) => `docs/${slug}/index.html`),
  ];
  checks.ok(
    sameSet(htmlFiles, expected),
    `exact page set (${entry.docSlugs.length} doc page(s) + home + 404)`,
    `expected ${JSON.stringify(expected.sort())}, got ${JSON.stringify(htmlFiles)}`,
  );
  const notFound = isFile(join(distDir, "404.html")) ? readFileSync(join(distDir, "404.html"), "utf8") : "";
  checks.ok(/<html/i.test(notFound) && /404/.test(notFound), "404.html is a rendered 404 page");
}

function checkDocument(checks, entry, distDir, file, documents) {
  const html = readFileSync(join(distDir, file), "utf8");
  const tree = parse(html);
  const base = pageUrl(file);
  const broken = [];
  const icons = [];
  const historyMissing = [];
  let historyIslands = 0;
  let canonical = [];

  for (const element of walkElements(tree)) {
    for (const { name, value } of element.attrs) {
      const values =
        name === "srcset"
          ? value.split(",").map((part) => part.trim().split(/\s+/)[0])
          : URL_ATTRIBUTES.has(name)
            ? [value]
            : [];
      for (const raw of values) {
        if (!raw || raw.startsWith("#") || EXTERNAL.test(raw)) continue;
        const resolved = new URL(raw, `https://demo.invalid${base}`).pathname;
        if (!resolvesInDist(distDir, resolved)) broken.push(`${element.tagName}[${name}]=${raw}`);
      }
    }
    const icon = attr(element, "data-zd-category-icon");
    if (icon !== undefined) {
      const inSidebar = hasAncestorId(element, "desktop-sidebar");
      icons.push({ slug: icon, inSidebar });
    }
    if (attr(element, "data-zfb-island-skip-ssr") === "DocHistory" || attr(element, "data-zfb-island") === "DocHistory") {
      historyIslands += 1;
      const props = JSON.parse(attr(element, "data-props") ?? "{}");
      const locale = props.locale ? `${props.locale}/` : "";
      const json = `doc-history/${locale}${props.slug}.json`;
      if (!isFile(join(distDir, json))) historyMissing.push(json);
    }
    if (element.tagName === "link" && attr(element, "rel") === "canonical") canonical.push(attr(element, "href"));
    if (element.tagName === "meta" && attr(element, "property") === "og:url") canonical.push(attr(element, "content"));
  }

  checks.ok(broken.length === 0, `${file}: local asset and link URLs resolve`, broken.join(", "));
  checks.ok(historyMissing.length === 0, `${file}: DocHistory JSON present`, historyMissing.join(", "));
  canonical = canonical.filter(Boolean);
  checks.ok(
    canonical.every((href) => href.startsWith(entry.url) || !EXTERNAL.test(href)),
    `${file}: no canonical/og:url pointing at another host`,
    canonical.join(", "),
  );
  documents.set(file, { icons, historyIslands, canonical });
}

function hasAncestorId(element, id) {
  for (let node = element.parentNode; node; node = node.parentNode) {
    if (node.attrs && attr(node, "id") === id) return true;
  }
  return false;
}

function checkCss(checks, distDir, files) {
  const broken = [];
  for (const file of files.filter((name) => name.endsWith(".css"))) {
    const css = readFileSync(join(distDir, file), "utf8");
    for (const match of css.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) {
      const raw = match[2];
      if (raw.startsWith("#") || raw.startsWith("data:") || EXTERNAL.test(raw)) continue;
      const resolved = new URL(raw, `https://demo.invalid/${file}`).pathname;
      if (!resolvesInDist(distDir, resolved)) broken.push(`${file}: ${raw}`);
    }
  }
  checks.ok(broken.length === 0, "CSS url() references resolve", broken.join(", "));
}

function checkIcons(checks, entry, distDir, documents, files) {
  const all = [...documents.values()].flatMap((doc) => doc.icons);
  if (entry.categoryIconSlugs.length === 0) {
    checks.ok(all.length === 0, "no category icon SVGs anywhere", `${all.length} found`);
    checks.ok(!files.some((file) => file.startsWith("_zd/category-icons/")), "no category icon sprite files");
    return;
  }
  const home = documents.get("index.html")?.icons ?? [];
  checks.ok(
    sameSet(new Set(home.map((icon) => icon.slug)), entry.categoryIconSlugs),
    "home grid shows one icon per category",
    JSON.stringify(home),
  );
  for (const slug of entry.categoryIconSlugs) {
    const sidebar = documents.get(`docs/${slug}/index.html`)?.icons ?? [];
    checks.ok(
      sidebar.some((icon) => icon.slug === slug && icon.inSidebar),
      `sidebar on /docs/${slug}/ shows the ${slug} icon`,
      JSON.stringify(sidebar),
    );
  }
  const sprites = files.filter((file) => file.startsWith("_zd/category-icons/") && file.endsWith(".svg"));
  checks.ok(
    sprites.length > 0 &&
      sprites.every((file) => readFileSync(join(distDir, file), "utf8").includes('id="glyph"')),
    "category icon sprites carry the #glyph symbol",
    sprites.join(", "),
  );
}

function checkHistory(checks, entry, distDir, documents) {
  const islands = [...documents.values()].reduce((sum, doc) => sum + doc.historyIslands, 0);
  if (entry.docHistory) {
    checks.ok(islands === entry.docSlugs.length, "one DocHistory island per doc page", `${islands} found`);
  } else {
    checks.ok(islands === 0, "no DocHistory islands", `${islands} found`);
    checks.ok(!isDirectory(join(distDir, "doc-history")), "no doc-history output");
  }
}

function checkHosting(checks, entry, paths) {
  const headers = isFile(join(paths.distDir, "_headers")) ? readFileSync(join(paths.distDir, "_headers"), "utf8") : "";
  checks.ok(headers === HEADERS_FILE, "dist/_headers sets X-Robots-Tag: noindex");
  checks.ok(isFile(join(paths.distDir, "robots.txt")), "dist/robots.txt present");

  let config = null;
  try {
    config = readWranglerConfig(paths.wranglerConfig);
  } catch (error) {
    checks.ok(false, "wrangler.jsonc parses", error.message);
    return;
  }
  const extra = Object.keys(config).filter((key) => !ALLOWED_WRANGLER_KEYS.includes(key));
  checks.ok(extra.length === 0, "wrangler.jsonc has no bindings, routes or vars", extra.join(", "));
  checks.ok(
    JSON.stringify(config) === JSON.stringify(wranglerConfigFor(entry, `./${PROJECT_NAME}/dist`)),
    "wrangler.jsonc matches scripts/demos/config.mjs",
  );
  try {
    run("pnpm", ["exec", "wrangler", "deploy", "--dry-run", "--config", paths.wranglerConfig], {
      env: { WRANGLER_SEND_METRICS: "false" },
      unset: ["CLOUDFLARE_API_TOKEN"],
    });
    checks.ok(true, "wrangler deploy --dry-run accepts the config");
  } catch (error) {
    checks.ok(false, "wrangler deploy --dry-run accepts the config", error.message);
  }
}

function checkStrictTypes(checks, paths) {
  // The generated tsconfig extends @takazudo/zudo-doc/tsconfig.base.json, which
  // ships skipLibCheck: true. Run the generated `check` as-is, then once more with
  // skipLibCheck forced off so a broken package declaration cannot hide.
  const commands = [
    ["zfb check (generated strict tsc) passes", ["run", "check"]],
    [
      "tsc --noEmit --skipLibCheck false passes (package declarations checked)",
      ["exec", "tsc", "--noEmit", "-p", "tsconfig.json", "--skipLibCheck", "false"],
    ],
  ];
  for (const [label, args] of commands) {
    try {
      run("pnpm", args, { cwd: paths.projectDir });
      checks.ok(true, label);
    } catch (error) {
      checks.ok(false, label, error.message);
    }
  }
}

function checkLinks(checks, paths) {
  try {
    run("pnpm", ["run", "check:links", "--", "--strict-broken", "--strict-absolute", "--strict-anchors"], {
      cwd: paths.projectDir,
    });
    checks.ok(true, "check:links (strict broken/absolute/anchors) passes");
  } catch (error) {
    checks.ok(false, "check:links (strict broken/absolute/anchors) passes", error.message);
  }
}

function checkParity(outRoot, selected) {
  const results = [];
  for (const [left, right] of CONTENT_PARITY_PAIRS) {
    const a = demoPaths(outRoot, left);
    const b = demoPaths(outRoot, right);
    if (!selected.has(left) && !selected.has(right)) continue;
    if (!isDirectory(a.distDir) || !isDirectory(b.distDir)) {
      log(`parity ${left} vs ${right}: skipped (both demos must be built)`);
      continue;
    }
    const checks = new Checks(`${left} vs ${right}`);
    const srcA = join(a.projectDir, "src/content");
    const srcB = join(b.projectDir, "src/content");
    checks.ok(hashTree(srcA) === hashTree(srcB), "identical MDX content sources");
    for (const file of ["llms-full.txt", "search-index.json"]) {
      checks.ok(
        readFileSync(join(a.distDir, file)).equals(readFileSync(join(b.distDir, file))),
        `identical rendered ${file}`,
      );
    }
    const pages = (dir) => listFiles(dir).filter((file) => file.endsWith(".html"));
    checks.ok(sameSet(pages(a.distDir), pages(b.distDir)), "identical page set");
    checks.ok(
      getDemo(left).docSlugs.join() === getDemo(right).docSlugs.join(),
      "same expected doc slugs in config",
    );
    results.push(checks);
  }
  return results;
}

function verifyDemo(entry, outRoot) {
  const paths = demoPaths(outRoot, entry.id);
  const checks = new Checks(entry.id);
  rmSync(paths.verifiedStamp, { force: true });
  if (!checks.ok(isDirectory(paths.distDir), "dist/ exists", `run scripts/demos/build.mjs ${entry.id}`)) {
    return checks;
  }
  const files = listFiles(paths.distDir);
  const htmlFiles = files.filter((file) => file.endsWith(".html"));
  const documents = new Map();

  checkPages(checks, entry, paths.distDir, htmlFiles);
  for (const file of htmlFiles) checkDocument(checks, entry, paths.distDir, file, documents);
  checkCss(checks, paths.distDir, files);
  checkIcons(checks, entry, paths.distDir, documents, files);
  checkHistory(checks, entry, paths.distDir, documents);
  checkHosting(checks, entry, paths);
  checkLinks(checks, paths);
  checkStrictTypes(checks, paths);

  const canonical = [...documents.values()].flatMap((doc) => doc.canonical);
  log(`${entry.id}: canonical/og:url tags emitted: ${canonical.length ? canonical.join(", ") : "none"}`);
  checks.files = files.length;
  return checks;
}

function report(checks) {
  const status = checks.failures.length === 0 ? "PASS" : "FAIL";
  process.stdout.write(`\n[demos] ${status} ${checks.id}: ${checks.passed.length} passed, ${checks.failures.length} failed\n`);
  for (const failure of checks.failures) process.stdout.write(`::error::${checks.id}: ${failure}\n`);
}

function main() {
  const outRoot = resolveOutRoot();
  const demos = demosFromArgv();
  const results = demos.map((entry) => ({ entry, checks: verifyDemo(entry, outRoot) }));
  for (const { checks } of results) report(checks);
  const parity = checkParity(outRoot, new Set(demos.map((entry) => entry.id)));
  for (const checks of parity) report(checks);

  // Stamp only when every selected demo AND parity passed: deploy.mjs trusts
  // any stamp it finds, so a partial run must leave none behind.
  const failed = [...results.map((r) => r.checks), ...parity].some(
    (checks) => checks.failures.length > 0,
  );
  for (const { entry, checks } of results) {
    const paths = demoPaths(outRoot, entry.id);
    if (failed) {
      rmSync(paths.verifiedStamp, { force: true });
      continue;
    }
    const manifest = readJson(paths.manifest);
    writeJson(paths.verifiedStamp, {
      template: entry.id,
      verifiedAt: new Date().toISOString(),
      distSha256: hashTree(paths.distDir),
      wranglerConfigSha256: sha256File(paths.wranglerConfig),
      checks: checks.passed.length,
      files: checks.files,
      source: manifest.source,
    });
  }
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
