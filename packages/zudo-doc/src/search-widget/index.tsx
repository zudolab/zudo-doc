/** @jsxRuntime automatic */
// search-widget — SSR-friendly search trigger + dialog widget (epic #2344, S5).
//
// The host's `pages/lib/_search-widget.tsx` previously imported `withBase`
// from `@/utils/base` at module scope. This module receives the base path
// as a prop so the logic lives in the package while the host stub keeps the
// singleton import.
//
// Pure SSR — no islands, no client-only imports.

import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { defaultTranslations } from "../i18n-defaults/index.js";
import { SEARCH_WIDGET_SCRIPT } from "../search-widget-script/index.js";

export interface SearchWidgetProps {
  /** Locale-aware placeholder: "Type to search..." / 「検索したい単語を入力」 */
  placeholderText: string;
  /** Locale-aware shortcut hint: "to open search from anywhere" / 「いつでも検索バーを開ける」 */
  shortcutHint: string;
  /** Locale-aware result count template, e.g. "{count} results" */
  resultCountTemplate: string;
  /** Accessible label for the search trigger button */
  searchLabel: string;
  /** Locale-aware status: shown when the search index fails to load */
  searchUnavailableText: string;
  /** Locale-aware status: shown while the search index is loading */
  loadingIndexText: string;
  /** Locale-aware status: shown when a query returns no matches */
  noResultsText: string;
  /**
   * Base path with trailing slash for the search index URL (e.g. `"/"` or
   * `"/docs/"` when base is set). Derived from `withBase("/")` in the host
   * stub — passed as a prop so the package never imports `@/utils/base`.
   */
  base: string;
  /** Non-default locale segments used in search index IDs. */
  localePrefixes?: readonly string[];
  /** Translate the built-in filters and keyboard guide. */
  translate?: (key: string) => string;
  /**
   * When true, the widget does not register the document-level Cmd/Ctrl+K
   * shortcut. The visible trigger and `openSearch()` still open it.
   * @default false
   */
  disableBuiltInShortcut?: boolean;
}

/**
 * Search trigger button + dialog widget.
 *
 * Pure SSR — renders the full dialog markup including the placeholder text
 * so static HTML contains the required copy even before JS runs.
 * The `<site-search>` custom element registers itself via the inline script
 * and activates interactive behaviour (open/close/keyboard shortcut/MiniSearch)
 * only on the client.
 *
 * Previously the host's `_search-widget.tsx` imported `withBase` directly.
 * The `base` prop replaces that import so the component is package-pure.
 */
export function SearchWidget(props: SearchWidgetProps): JSX.Element {
  const {
    placeholderText,
    shortcutHint,
    resultCountTemplate,
    searchLabel,
    searchUnavailableText,
    loadingIndexText,
    noResultsText,
    base,
    disableBuiltInShortcut = false,
    localePrefixes = [],
    translate = (key) => defaultTranslations.en?.[key] ?? key,
  } = props;
  const categories = ["all", "docs", "components", "assets", "changelog", "agents"];
  const guide = [
    { keys: ["↑", "↓"], label: translate("search.navigate") },
    { keys: ["↵"], label: translate("search.open") },
    { keys: ["Esc"], label: translate("search.close") },
  ];

  return (
    <>
      <site-search
        data-base={base}
        data-search-locales={localePrefixes.join(" ")}
        data-result-count-template={resultCountTemplate}
        data-search-unavailable={searchUnavailableText}
        data-loading-index={loadingIndexText}
        data-no-results={noResultsText}
        {...(disableBuiltInShortcut
          ? { "data-disable-built-in-shortcut": "" }
          : {})}
      >
        {/* Header trigger button — search magnifier icon */}
        <button
          data-open-search
          type="button"
          class="flex h-[40px] w-[40px] shrink-0 items-center justify-center text-muted transition-colors duration-0 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
          aria-label={searchLabel}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </button>

        {/* Search dialog — rendered in SSR so the placeholder text is in
            static HTML for no-JS users and crawlers. The browser treats
            it as a closed <dialog> until the custom element calls
            showModal(). */}
        {/* z-modal / backdrop:z-modal-backdrop are defense-in-depth for the
            SPA-swap window (zfb Strategy-B `zfb:after-swap`): a native
            showModal() dialog normally sits in the top layer, but if it is
            still open while the page body is swapped it can lose top-layer
            promotion and fall back to z-index:auto, flashing behind the
            header/sidebar. The explicit modal-tier z-index keeps it above all
            chrome during that window. Intentionally redundant in the normal
            (top-layer) case — do not remove as "redundant" (epic #2148). */}
        <dialog
          data-search-dialog
          aria-label={searchLabel}
          class="z-modal m-0 h-full w-full max-w-none border-none bg-transparent p-0 backdrop:z-modal-backdrop backdrop:bg-overlay/60 sm:mx-auto sm:my-[10vh] sm:h-auto sm:max-h-[80vh] sm:max-w-[52rem] sm:rounded-lg"
        >
          <div class="flex h-full flex-col overflow-hidden bg-surface sm:rounded-lg sm:border sm:border-muted">
            {/* ── Dialog header (input row) ─────────────────────────── */}
            <div class="flex items-center gap-hsp-sm border-b border-muted px-hsp-lg py-vsp-sm">
              {/* Small search icon inside the input area */}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                class="shrink-0 text-muted"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                data-search-input
                type="search"
                aria-label={placeholderText}
                placeholder={placeholderText}
                class="min-w-0 w-full bg-transparent text-body text-fg outline-none placeholder:text-muted"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
              />
              {/* Wide-viewport hit count (hidden until results arrive) */}
              <span
                data-search-count
                class="hidden shrink-0 text-caption text-muted"
                aria-live="polite"
              />
              <button
                data-close-search
                type="button"
                class="shrink-0 text-muted hover:text-fg"
                aria-label={translate("search.close")}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <div
              data-search-categories
              role="group"
              aria-label={translate("search.filter")}
              class="flex shrink-0 flex-wrap items-center gap-x-hsp-lg border-b border-muted px-hsp-lg text-small text-muted sm:gap-x-hsp-xl"
            >
              {categories.map((id) => (
                <button
                  key={id}
                  type="button"
                  data-search-category={id}
                  aria-pressed={id === "all" ? "true" : "false"}
                  class="cursor-pointer px-hsp-2xs hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {translate("search." + id)}
                </button>
              ))}
            </div>

            {/* Narrow-viewport hit count (below header, hidden on sm+) */}
            <span
              data-search-count-narrow
              class="hidden border-b border-muted px-hsp-lg py-vsp-xs text-caption text-muted"
              aria-live="polite"
            />

            {/* ── Results area ──────────────────────────────────────── */}
            {/* aria-live="polite" so screen readers announce result changes */}
            <div
              class="min-h-0 flex-1 overflow-y-auto px-hsp-lg pb-vsp-md"
              data-search-results
              aria-live="polite"
            >
              {/* Placeholder text — always in SSR HTML so no-JS users and
                  crawlers see the placeholderText and shortcutHint strings
                  in the static page source. */}
              <div class="text-small text-muted" data-search-placeholder>
                <p>{placeholderText}</p>
                <p class="mt-vsp-md text-caption">
                  {/* data-kbd-shortcut is populated by the custom element on
                      connectedCallback() with the platform shortcut string
                      (⌘K on Mac, Ctrl+K elsewhere). Empty in SSR. */}
                  <kbd
                    class="rounded border border-muted bg-bg px-hsp-2xs py-[2px] font-mono text-caption"
                    data-kbd-shortcut
                  />{" "}
                  {shortcutHint}
                </p>
              </div>
            </div>
            <div
              data-search-guide
              class="flex shrink-0 flex-wrap items-center gap-hsp-sm border-t border-muted px-hsp-md py-vsp-xs text-caption text-muted sm:gap-hsp-lg sm:px-hsp-lg"
            >
              {guide.map(({ keys, label }) => (
                <span key={label} class="flex items-center gap-hsp-xs">
                  {keys.map((key) => (
                    <kbd key={key} class="rounded border border-muted bg-bg px-hsp-xs text-fg">
                      {key}
                    </kbd>
                  ))}
                  {label}
                </span>
              ))}
            </div>
          </div>
        </dialog>
      </site-search>

      {/* Inline script registers the SiteSearch custom element. Emitted once
          per page — the browser deduplicates same-id custom elements
          automatically; the `customElements.define` call below guards against
          double-registration with the `!customElements.get(...)` check. */}
      <script rawHtml={SEARCH_WIDGET_SCRIPT} />
    </>
  );
}
