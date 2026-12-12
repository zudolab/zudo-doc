/** @jsxRuntime automatic */
// doc-history-area — factory for the locale-aware DocHistory area wrapper
// (epic #2344, S7).
//
// The host's `pages/lib/_doc-history-area.tsx` previously read
// `settings.docHistory`, `settings.bodyFootUtilArea`, `settings.base`,
// `defaultLocale`, and imported `buildGitHubSourceUrl` from `@/utils/github`
// (which itself read `settings.githubUrl` at module scope). This factory
// receives all these as injected dependencies.
//
// DocHistory island: the host stub must still import `DocHistory` from
// `@takazudo/zudo-doc/doc-history` so zfb's scanner walks the page →
// stub → DocHistory chain. The factory receives the DocHistory constructor via
// deps so no `@/` alias is imported here.
//
// docHistoryMeta JSON: supplied by the routes plugin's chrome-bindings virtual
// module when docHistory is on (#4708); a host binding overrides it. The
// factory receives the parsed manifest as a plain object.

import type { Child, Description } from "@takazudo/zfb/zudo-react";
import { Island } from "@takazudo/zfb";
import { DocHistory as DocHistoryClient, type DocHistoryProps } from "../doc-history/index.js";
// Relative, NOT `@takazudo/zudo-doc-history-server/exclude` — that package is an
// OPTIONAL peer and this module is in the always-bundled chrome graph, so the
// cross-package import broke `docHistory: false` builds at esbuild (#3110).
import { compileExclude } from "../doc-history-exclude/index.js";
import { BodyFootUtilArea } from "../body-foot-util/index.js";
import type { ChromeContext } from "../factory-context/index.js";
import type { ResolvedDateFormats, Settings } from "../settings.js";
import { toHistorySlug } from "../slug/index.js";
import { buildGitHubSourceUrl as buildGitHubSourceUrlBase } from "../github-helpers/index.js";
import { deriveDateFormats, deriveDocHistorySlot } from "../chrome/derive.js";
import { assertChromeContext } from "../chrome/assert-chrome-context.js";

/** Per-entry metadata shape from the doc-history manifest. */
export interface DocHistoryMetaEntry {
  author: string;
  createdDate: string;
  updatedDate: string;
  /** Source file extension recorded by the current build-time manifest. */
  ext: ".mdx" | ".md";
}

/** Settings subset read by the DocHistoryArea factory. */
export interface DocHistoryAreaSettings {
  docHistory: boolean;
  /** Keep the metadata manifest while suppressing the history island. */
  docHistoryUi?: boolean;
  docHistoryExclude?: string[];
  bodyFootUtilArea: { viewSourceLink?: boolean } | false | undefined;
  base?: string | null;
}

/**
 * DocHistory component constructor type.
 * Must match the interface of `@takazudo/zudo-doc/doc-history`'s DocHistory.
 */
export type DocHistoryComponent = (props: {
  ssrFallback?: Child;
  slug: string;
  locale?: string;
  basePath?: string;
  displayLocale?: string;
  dateFormats?: ResolvedDateFormats;
}) => Description;

export interface DocUtilities {
  history?: DocHistoryProps;
  fallback: Child;
  sourceUrl: string | null;
  viewSourceLabel: string;
}

export interface DocHistoryAreaProps {
  /** Page slug, e.g. "getting-started/intro". */
  slug: string;
  /** Active locale string, e.g. "en", "ja". */
  locale: string;
  /**
   * Raw zfb entry slug (relative path without extension), e.g.
   * "getting-started/intro" or "getting-started/index". Appended with
   * the source extension from the build-time manifest to form the file path
   * passed to buildGitHubSourceUrl.
   * Omit for auto-index pages (no underlying MDX file) — sourceUrl
   * will be suppressed automatically.
   */
  entrySlug?: string;
  /**
   * Source extension from the current content entry. Used only when the file
   * has no manifest metadata yet (for example, an untracked file or a build
   * with `SKIP_DOC_HISTORY=1`). A present manifest owns its required `ext`.
   */
  sourceFileExt?: ".mdx" | ".md";
  /**
   * Content directory for the active locale, e.g. "src/content/docs"
   * or "src/content/docs-ja". Combined with entrySlug to build the
   * view-source GitHub URL. Omit to suppress the view-source link.
   */
  contentDir?: string;
  /**
   * True when this locale page falls back to the base EN collection
   * (i.e. the slug has no translation for the active locale). When true,
   * the history data-path derivations use defaultLocale so the island
   * fetches the correct bare-slug JSON and the SSR manifest lookup hits
   * the bare key — both of which only exist for EN-origin files.
   */
  isFallback?: boolean;
}

/**
 * Create a `DocHistoryArea` component from the unified {@link ChromeContext}
 * (epic Collapse Wiring Shells #2420, FACTORIES #2424 — breaking signature).
 *
 * Reads `settings`/`defaultLocale`/`t` directly, `toHistorySlug` from the slug
 * helper, and binds `buildGitHubSourceUrl` to `settings.githubUrl`. The
 * DocHistory island is a HOST-bound slot (`ctx.hostBindings.DocHistory`,
 * default: a no-op stub rendering an empty fragment).
 */
export function createResolveDocUtilities<S extends Settings = Settings>(ctx: ChromeContext<S>) {
  assertChromeContext(ctx, "createDocHistoryArea");
  const settings = ctx.settings as unknown as DocHistoryAreaSettings;
  const isHistoryExcluded = compileExclude(settings.docHistoryExclude ?? []);
  const defaultLocale = ctx.defaultLocale;
  const docHistoryMeta = (ctx.hostBindings.docHistoryMeta ?? {}) as Record<
    string,
    DocHistoryMetaEntry
  >;
  const t = ctx.t;
  const buildGitHubSourceUrl = (contentDir: string, entryId: string): string | null =>
    buildGitHubSourceUrlBase(
      (ctx.settings as { githubUrl?: string | false }).githubUrl,
      contentDir,
      entryId,
    );
  const dateFormatsFor = deriveDateFormats(ctx);

  return function resolveDocUtilities({
    slug,
    locale,
    entrySlug,
    sourceFileExt,
    contentDir,
    isFallback,
  }: DocHistoryAreaProps): DocUtilities | null {
    if (!settings.docHistory) return null;

    // Doc-history storage sentinel ("" -> "index"): a root index page has the
    // canonical route slug "" (→ /docs/), but doc-history JSON and the meta
    // manifest store/serve the root entry under "index" (an empty path segment
    // is unroutable — the server regex and the prebuild key composition both
    // reject ""). Apply the sentinel to the slug segment BEFORE locale
    // composition so root pages resolve to e.g. /doc-history/index.json and the
    // meta key "ja/index". See @takazudo/zudo-doc/slug `toHistorySlug` and the
    // collectContentFiles walk in packages/doc-history-server. (#1891)
    const historySlug = toHistorySlug(slug);

    // `docHistoryUi: false` is the dates-only mode. Continue through the
    // source-link composition below, but do not build an Island marker or
    // history fallback markup.
    const showDocHistoryUi = settings.docHistoryUi !== false;

    // Suppress the entire utility area for excluded pages in the default
    // UI-on mode, preserving the existing exclusion behavior. In dates-only
    // mode the exclusion removes history data, while the independent
    // view-source link can still be rendered below.
    if (isHistoryExcluded(historySlug) && showDocHistoryUi) return null;

    // On EN-fallback locale pages the history data exists only at the bare
    // (non-locale-prefixed) path — the prebuild/server writes locale-prefixed
    // keys/paths only for files physically present in the locale collection.
    // Use defaultLocale for data lookups when isFallback is true; keep locale
    // for all display label calls (t()) so JA users see JA labels.
    const effectiveHistoryLocale = isFallback ? defaultLocale : locale;

    // Look up the build-time manifest entry for this page. The composedSlug
    // matches the key written by the prebuild step: bare slug for the default
    // locale, "<localeKey>/<slug>" for non-default locales.
    const composedSlug =
      effectiveHistoryLocale === defaultLocale ? historySlug : `${effectiveHistoryLocale}/${historySlug}`;
    const meta = docHistoryMeta[composedSlug];

    // Locale-aware labels for the SSR fallback.
    const createdLabel = t("doc.created", locale);
    const updatedLabel = t("doc.updated", locale);

    // Real-component props — locale omitted for the default locale.
    // Use effectiveHistoryLocale so fallback pages fetch the bare (non-ja/) path.
    const docHistoryLocale = effectiveHistoryLocale === defaultLocale ? undefined : effectiveHistoryLocale;
    const docHistoryBasePath = settings.base ?? "/";
    // Display-only locale for revision-date formatting — always the PAGE
    // locale, never effectiveHistoryLocale. Deliberately separate from
    // docHistoryLocale above: that one is a storage-path parameter (omitted
    // for the default locale, and swapped to defaultLocale on an EN-fallback
    // JA page so the fetch hits the bare path); this one must reflect what
    // the visitor is actually reading, in both of those cases (#4073).
    const docHistoryDisplayLocale = locale;
    // Resolved against the DISPLAY locale, matching docHistoryDisplayLocale
    // above — never effectiveHistoryLocale, which is a storage-path value.
    const docHistoryDateFormats = dateFormatsFor(docHistoryDisplayLocale);

    // Build the SSR fallback with only the sr-only metadata block so the
    // author marker and Created/Updated labels are present in SSG output
    // before JS hydration, discoverable by screen readers and crawlers.
    const author = meta?.author;
    const createdDate = meta?.createdDate;
    const updatedDate = meta?.updatedDate;

    const fallback = (
      <div class="sr-only">
        {author && <span>{author}</span>}
        <span>
          {createdLabel}
          {createdDate ? `: ${createdDate}` : ""}
        </span>
        <span>
          {updatedLabel}
          {updatedDate ? `: ${updatedDate}` : ""}
        </span>
      </div>
    );

    const history = showDocHistoryUi ? {
      slug: historySlug,
      ...(docHistoryLocale !== undefined ? { locale: docHistoryLocale } : {}),
      basePath: docHistoryBasePath,
      displayLocale: docHistoryDisplayLocale,
      dateFormats: docHistoryDateFormats,
    } : undefined;

    // Compute the view-source GitHub URL host-side so BodyFootUtilArea
    // component stays oblivious to project settings. Gate on
    // bodyFootUtilArea.viewSourceLink, and require both entrySlug and contentDir
    // (auto-index pages pass neither). The real source extension comes from the
    // build-time manifest (`ext`, written by pre-build.ts) — the content walkers
    // accept both .mdx and .md, so hardcoding ".mdx" produced broken view-source
    // URLs for .md pages. An absent manifest (untracked file or
    // SKIP_DOC_HISTORY=1) uses the extension supplied explicitly from the
    // current content entry; it is not treated as an old-manifest fallback.
    const utilSettings = settings.bodyFootUtilArea;
    const sourceExt = meta ? meta.ext : sourceFileExt;
    const sourceUrl =
      utilSettings &&
      utilSettings.viewSourceLink &&
      entrySlug &&
      sourceExt &&
      contentDir
        ? buildGitHubSourceUrl(contentDir, entrySlug + sourceExt)
        : null;

    // Resolve the i18n label host-side; pass the result so the component
    // stays framework-agnostic.
    const viewSourceLabel = t("doc.viewSource", locale);

    return { history, fallback, sourceUrl, viewSourceLabel };
  };
}

export function createDocHistoryArea<S extends Settings = Settings>(
  ctx: ChromeContext<S>,
): (props: DocHistoryAreaProps) => Child {
  const resolve = createResolveDocUtilities(ctx);
  const DocHistory = deriveDocHistorySlot(ctx) as unknown as DocHistoryComponent;
  return function DocHistoryArea(props) {
    const utilities = resolve(props);
    if (!utilities) return null;
    const { history, fallback, sourceUrl, viewSourceLabel } = utilities;
    return (
      <BodyFootUtilArea
        docHistoryIsland={history ? <DocHistory ssrFallback={fallback} {...history} /> : null}
        sourceUrl={sourceUrl}
        viewSourceLabel={viewSourceLabel}
      />
    );
  };
}

/** Server-only fixed-target boundary. The fallback never crosses island JSON props. */
export function DocHistoryBoundary({ ssrFallback, ...props }: Parameters<DocHistoryComponent>[0]): Description {
  return <><Island when="idle" ssrFallback={ssrFallback}><DocHistoryClient {...props} /></Island></>;
}
