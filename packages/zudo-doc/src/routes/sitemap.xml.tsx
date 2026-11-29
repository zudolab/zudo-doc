// Package route entrypoint: /sitemap.xml — package-owned equivalent of
// pages/sitemap.xml.tsx (epic Package-First Finale #2356, A1 #2361).
//
// URL enumeration is delegated to `enumerateSitemapEntries` (on the route
// context `loadPage(ctx.content)` returns) so the sitemap cannot
// drift from the actual routes the page entrypoints build. Dormant unless
// `settings.packageOwnedRoutes` is on (Decision 6 precedence still applies).
//
// `lastmod` comes from the same history data the visible "Updated" labels
// read: chrome bindings for articles and the asset snapshot for file pages.
// Routes without history omit `<lastmod>`.

import type { PageContext } from "@takazudo/zfb/content";
import { chromeBindings } from "virtual:zudo-doc-chrome-bindings";
import { settings } from "./_context.js";
import { loadPage } from "./_chrome.js";

export const frontmatter = { title: "Sitemap" };
export const contentType = "application/xml";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export default async function Sitemap(
  _props: unknown,
  { content }: PageContext,
): Promise<string> {
  if (!settings.sitemap) {
    // Package-owned injection (routes.ts) now gates `/sitemap.xml` on
    // `settings.sitemap` (#3931/#3933), so this branch is unreachable through
    // the normal injected route on a `sitemap: false` host. It stays reachable
    // only via a host-defined/manual route — e.g. a kept `pages/sitemap.xml.tsx`
    // that re-exports this entrypoint despite the feature being off — which is
    // exactly the misconfiguration this warning names.
    console.warn(
      "[zudo-doc] routes/sitemap.xml was rendered while settings.sitemap is false/unset; " +
        "emitting an empty <urlset>. Set settings.sitemap: true to enable it, or remove " +
        "the manual route that reached this entrypoint.",
    );
    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
</urlset>`;
  }

  const { routeCtx } = await loadPage(content);
  const entries = routeCtx.enumerateSitemapEntries({
    docHistoryMeta: settings.docHistory ? chromeBindings.docHistoryMeta : undefined,
  });
  const siteUrlBase = (settings.siteUrl ?? "").replace(/\/$/, "");

  // hreflang alternates need absolute URLs, so they require siteUrl. The
  // xhtml namespace is declared only when some entry carries one, keeping
  // single-locale output byte-identical (#4787).
  const withAlternates = siteUrlBase !== "" && entries.some((e) => e.alternates);

  const urlEntries = entries
    .sort((a, b) => a.url.localeCompare(b.url))
    .map(({ url, lastmod, alternates }) => {
      const lastmodLine = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "";
      const alternateLines = withAlternates && alternates
        ? alternates
            .map(
              (a) =>
                `\n    <xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(siteUrlBase + a.url)}"/>`,
            )
            .join("")
        : "";
      return `  <url>
    <loc>${escapeXml(siteUrlBase + url)}</loc>${lastmodLine}${alternateLines}
  </url>`;
    })
    .join("\n");

  const urlsetOpen = withAlternates
    ? '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'
    : '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">';

  return `<?xml version="1.0" encoding="UTF-8"?>
${urlsetOpen}
${urlEntries}
</urlset>
`;
}
