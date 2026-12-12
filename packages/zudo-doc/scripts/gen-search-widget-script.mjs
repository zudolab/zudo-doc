#!/usr/bin/env node
// scripts/gen-search-widget-script.mjs
//
// Generates the gitignored `src/search-widget-script/generated-script.ts`
// build artifact (zudolab/zudo-doc#3412, epic #3404 "deps and fixes").
//
// WHY this exists (the load-bearing reason — recoverable only from the
// issue): the previous `src/search-widget-script/index.ts` built
// SEARCH_WIDGET_SCRIPT as a template literal evaluated at MODULE-EVALUATION
// TIME, embedding `prepareLc`/`scoreEntry` via `Function.prototype.toString()`
// on the LIVE imported bindings. A downstream bundler that minifies/renames
// node_modules exports renames those live functions while the template's
// literal text still calls the un-renamed names (`prepareLc(...)`,
// `scoreEntry(...)`) — silent ReferenceError, dead widget. And because the
// string was recomputed by executing code, its bytes were render-path
// dependent — no stable CSP hash.
//
// This script freezes the whole embedding ONCE, at zudo-doc's own package
// build time, into a plain string literal — so nothing downstream ever
// reflects on a live function again.
//
// HOW: reads `src/search-widget-script/scoring.ts` and
// `src/transitions/page-events.ts` SOURCE, strips TypeScript types
// deterministically via esbuild's `transformSync()` (zudolab/zudo-doc#3422 /
// #3430 — switched off `ts.transpileModule()`: a routine `typescript` bump
// could reformat its emit and silently rewrite the frozen bytes with no
// source change in the diff, and the emit was never byte-identical to the
// esbuild-compiled bindings this generator replaced in #3412 anyway, so
// `typescript` bought no stability it actually had. esbuild is a declared
// `dependencies` entry in package.json (the shipped ejected-header generator
// also needs it). The root `pnpm.overrides` entry uses the same `^0.28.2`
// range, so every workspace consumer resolves one esbuild line. Byte
// stability of this generator's output is guaranteed by
// `pnpm check:search-widget-drift` (b4push + CI) rather than by the version
// range), executes each transpiled
// CommonJS module in an isolated sandbox
// (empty `module`/`exports`, no external deps — both source files are
// import-free), then reads the REAL runtime values off the sandbox's
// `exports`:
//   - `exports.prepareLc.toString()` / `exports.scoreEntry.toString()` — the
//     exact same Function.prototype.toString() mechanism the old code used,
//     just run once here instead of on every module evaluation downstream.
//   - `exports.AFTER_NAVIGATE_EVENT` — the real event-name string, never
//     hardcoded here.
//
// Composes the full IIFE script string (the template logic moved out of
// index.ts) and writes it, write-if-changed, to
// `src/search-widget-script/generated-script.ts` with a GENERATED banner.
//
// UNLIKE `routes-src/` / `virtual-modules.d.ts` (see copy-routes-src.mjs /
// copy-virtual-modules.mjs), this generated file IS tracked in git — a
// deliberate departure from that gitignored-build-artifact convention,
// decided on zudolab/zudo-doc#3421 and landed by #3431. The other generated
// files are copies of source that already lives in the repo (or virtual
// modules with no meaningful diff to review); this one is the opposite —
// its whole value is a frozen, reviewable snapshot of `prepareLc`/
// `scoreEntry`/`AFTER_NAVIGATE_EVENT` that a plain `git diff` can catch
// drifting from `scoring.ts`/`page-events.ts` (via
// `pnpm check:search-widget-drift`, wired into b4push + CI), rather than
// only a stale-artifact check every downstream build silently regenerates.
// It still stays internal like `scoring.ts` — NOT added to the package
// `exports` map or `files[]`.
//
// `buildSearchWidgetScript()` is exported so both this script's CLI entry
// point AND the vitest drift-guard test
// (`src/search-widget-script/__tests__/index.test.ts`) can call it: the test
// re-runs the REAL extraction (fresh transpile of the current source files)
// and asserts it byte-matches the frozen `SEARCH_WIDGET_SCRIPT` shipped in
// `generated-script.ts` — catching the case where `scoring.ts` or
// `page-events.ts` changed but the generated file was never regenerated.
//
// Runs BEFORE tsup (build / prepare / predev — see package.json) so the
// first compile always has `generated-script.ts` on disk to import from
// `index.ts`, AND is hooked into the tsup `--watch` `onSuccess` chain
// (tsup.config.ts) so a mid-watch edit to either source file regenerates it;
// write-if-changed keeps that loop-free (an unchanged regeneration does not
// re-trigger tsup's watcher).

import { readFileSync, writeFileSync, existsSync, realpathSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(__dirname, "..");
const SCORING_SRC_PATH = resolve(
  PKG_ROOT,
  "src/search-widget-script/scoring.ts",
);
const PAGE_EVENTS_SRC_PATH = resolve(
  PKG_ROOT,
  "src/transitions/page-events.ts",
);
const OUTPUT_PATH = resolve(
  PKG_ROOT,
  "src/search-widget-script/generated-script.ts",
);

// Explicit, stable esbuild options (per the issue spec) — `format: "cjs"` so
// each source's `export`s become a CommonJS `module.exports` object we can
// read off the sandboxed `module` param (same shape the old CommonJS
// transpile output produced), `target: "es2020"` so `var`-style function
// bodies pass through unchanged (no downlevel helpers), `platform: "neutral"`
// so esbuild injects no Node/browser global shims (both source files are
// import-free — nothing to shim). Every minify knob is explicitly false: the
// acceptance criterion is a human-readable, byte-stable emit across runs,
// never a minified one — leaving any of them at esbuild's default would be
// non-obvious from reading this file alone.
const TRANSFORM_OPTIONS = {
  loader: "ts",
  format: "cjs",
  target: "es2020",
  platform: "neutral",
  sourcemap: false,
  minify: false,
  minifyWhitespace: false,
  minifyIdentifiers: false,
  minifySyntax: false,
};

/** A source string carrying no CommonJS/ESM module scaffolding that could
 *  survive the transpile into the embedded browser script. Matches only the
 *  syntactic shapes (`require(...)`, `import(...)`, `module.exports`,
 *  `exports.x`), NOT the bare words — the extracted function text includes
 *  body comments, and a comment merely mentioning "import"/"export" must not
 *  fail the build. */
function assertNoModuleScaffolding(label, text) {
  if (/\brequire\s*\(|\bimport\s*\(|\bmodule\.exports\b|\bexports\s*\./.test(text)) {
    throw new Error(
      `[gen-search-widget-script] ${label} leaked module scaffolding into the embedded script:\n${text}`,
    );
  }
}

/** Transpile a TS source file to CommonJS JS, type-stripped, via esbuild's `transformSync`. */
function transpile(sourcePath) {
  const source = readFileSync(sourcePath, "utf8");
  let result;
  try {
    result = transformSync(source, TRANSFORM_OPTIONS);
  } catch (err) {
    const messages = (err.errors ?? []).map((e) => e.text).join("; ") || err.message;
    throw new Error(
      `[gen-search-widget-script] failed to transpile ${sourcePath}: ${messages}`,
    );
  }
  // Warnings are fatal on purpose: this file's output is embedded verbatim
  // into a shipped browser script, so anything esbuild flags must be resolved
  // in the source rather than silently carried through.
  if (result.warnings.length > 0) {
    const messages = result.warnings.map((w) => w.text).join("; ");
    throw new Error(
      `[gen-search-widget-script] esbuild reported warning(s) while transpiling ${sourcePath} (treated as fatal): ${messages}`,
    );
  }
  return result.code;
}

/** Execute transpiled CommonJS source in an isolated sandbox and return its exports. */
function executeCommonJs(code, label) {
  const moduleObj = { exports: {} };
  const fn = new Function("module", "exports", code);
  try {
    fn(moduleObj, moduleObj.exports);
  } catch (err) {
    throw new Error(
      `[gen-search-widget-script] failed to execute transpiled ${label}: ${err.message}`,
    );
  }
  return moduleObj.exports;
}

/** Extract the real, unit-tested prepareLc/scoreEntry source text from scoring.ts. */
function extractScoringFunctions() {
  const outputText = transpile(SCORING_SRC_PATH);
  const exportsObj = executeCommonJs(outputText, "scoring.ts");
  const { prepareLc, scoreEntry } = exportsObj;
  if (typeof prepareLc !== "function" || typeof scoreEntry !== "function") {
    throw new Error(
      "[gen-search-widget-script] scoring.ts did not export prepareLc/scoreEntry functions",
    );
  }
  const prepareLcSrc = prepareLc.toString();
  const scoreEntrySrc = scoreEntry.toString();
  assertNoModuleScaffolding("prepareLc", prepareLcSrc);
  assertNoModuleScaffolding("scoreEntry", scoreEntrySrc);
  return { prepareLcSrc, scoreEntrySrc };
}

/** Extract the real AFTER_NAVIGATE_EVENT value from transitions/page-events.ts — never hardcoded. */
function extractAfterNavigateEvent() {
  const outputText = transpile(PAGE_EVENTS_SRC_PATH);
  const exportsObj = executeCommonJs(outputText, "page-events.ts");
  const value = exportsObj.AFTER_NAVIGATE_EVENT;
  if (typeof value !== "string" || !value) {
    throw new Error(
      "[gen-search-widget-script] AFTER_NAVIGATE_EVENT missing or not a string in transitions/page-events.ts",
    );
  }
  return value;
}

/**
 * Composes the full `<site-search>` client IIFE script, string-for-string
 * identical to the old template-literal build in index.ts, but with the
 * three previously-live interpolations replaced by frozen values extracted
 * above.
 */
export function buildSearchWidgetScript() {
  const { prepareLcSrc, scoreEntrySrc } = extractScoringFunctions();
  const afterNavigateEventLiteral = JSON.stringify(extractAfterNavigateEvent());

  return /* javascript */ `(function () {
  if (customElements.get("site-search")) return; // guard double-registration

  var PAGE_SIZE = 10;
  var nextId = 0;

  function categoryOf(entry, prefixes) {
    var id = String(entry.id || "");
    if (id.startsWith("asset:")) return "assets";
    var parts = id.split("/");
    var section = prefixes.has(parts[0]) ? parts[1] : parts[0];
    if (section === "claude" || section === "codex") return "agents";
    if (section === "blog" || section === "changelog" || section === "components") return section;
    return "docs";
  }

  // Allowlist-based href sanitizer: only relative paths and http(s) URLs are
  // permitted. Anything else (e.g. javascript:, data:) falls back to "#" so a
  // malicious entry in search-index.json cannot turn a result link into a
  // script-injection vector.
  function safeHref(url) {
    if (!url) return "#";
    var s = String(url);
    if (s.startsWith("/") || s.startsWith("http://") || s.startsWith("https://")) {
      return s;
    }
    return "#";
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegExp(text) {
    return text.replace(/[.*+?^\${}()|[\\]\\\\]/g, "\\\\$&");
  }

  function parseTerms(query) {
    return query.trim().split(/\\s+/).filter(Boolean);
  }

  // scoreEntry / prepareLc: embedded verbatim (via Function.prototype.toString(),
  // captured once at package build time by scripts/gen-search-widget-script.mjs)
  // from the real, unit-tested implementation in ./scoring.ts — see the module
  // header comment there and search-widget-script/__tests__/scoring.test.ts.
  // This keeps the shipped inline script and the tested source identical by
  // construction instead of relying on a hand-copied mirror staying in sync.
  ${prepareLcSrc}

  ${scoreEntrySrc}

  function highlightTerms(text, terms) {
    if (!terms.length) return escapeHtml(text);
    var escaped = terms.map(function(t) { return escapeRegExp(t); });
    var pattern = new RegExp("(" + escaped.join("|") + ")", "gi");
    return text.split(pattern).map(function(seg, i) {
      return i % 2 === 1
        ? "<mark>" + escapeHtml(seg) + "</mark>"
        : escapeHtml(seg);
    }).join("");
  }

  function truncate(text, query, max) {
    max = max || 200;
    if (text.length <= max) return text;
    var terms = parseTerms(query);
    var lower = text.toLowerCase();
    var best = -1;
    for (var i = 0; i < terms.length; i++) {
      var idx = lower.indexOf(terms[i].toLowerCase());
      if (idx !== -1 && (best === -1 || idx < best)) best = idx;
    }
    if (best === -1) return text.slice(0, max) + "\\u2026";
    var half = Math.floor(max / 2);
    var start = Math.max(0, best - half);
    var end = start + max;
    if (end > text.length) { end = text.length; start = Math.max(0, end - max); }
    var result = text.slice(start, end);
    if (start > 0) result = "\\u2026" + result;
    if (end < text.length) result += "\\u2026";
    return result;
  }

  var SEARCH_COMMAND_EVENT = "zudo-doc:search-command";

  customElements.define("site-search", class SiteSearch extends HTMLElement {
    constructor() {
      super();
      this._dialog = null;
      this._openBtn = null;
      this._closeBtn = null;
      this._input = null;
      this._results = null;
      this._countWide = null;
      this._countNarrow = null;
      this._entries = null;
      this._loading = false;
      this._indexUnavailable = false;
      this._debounce = null;
      this._currentQuery = "";
      this._resultsId = "zd-search-results-" + ++nextId;
      this._category = "all";
      this._activeIndex = -1;
      this._pointerMove = null;
      this._allResults = [];
      this._shownCount = 0;
      this._shortcut = "";
      this._resultCountTemplate = "";
      // Locale-aware status strings (threaded from the SSR component via
      // data-* attributes, same mechanism as _resultCountTemplate). English
      // literals below in connectedCallback are fallbacks only.
      this._searchUnavailable = "";
      this._loadingIndex = "";
      this._noResults = "";
      this._keydownHandler = null;
      this._commandHandler = null;
      // Child listeners are stored so disconnect/reconnect and child-node
      // replacement remove the previous binding before adding another.
      this._openClick = null;
      this._closeClick = null;
      this._dialogClose = null;
      this._dialogClick = null;
      this._inputHandler = null;
      this._dialogKeydown = null;
      // Delegated click handler on the results container: closing the dialog
      // when a result link is activated (epic #2148). Held so disconnectedCallback
      // can detach it on body swap.
      this._resultsClickHandler = null;
      this._observer = null;
      this._sentinel = null;
      this._isLoadingBatch = false;
      // Snapshot of the initial results-area HTML (includes SSR placeholder).
      // Captured in connectedCallback so we can restore it on input-clear
      // without re-querying the DOM (the placeholder node is replaced once
      // search results are rendered).
      this._placeholderHtml = "";
      this._placeholderHtmlCaptured = false;
      // Held so we can remove the document-level after-navigate listener
      // in disconnectedCallback. zudolab/zudo-doc#1523 — under Strategy B
      // SPA navigation a non-persisted <site-search> element would leak
      // one document listener per nav without this hook.
      this._afterNavHandler = null;
      // Monotonic id for search-index fetches. A completion whose id is not
      // current must not write entries or loading/error state.
      this._loadGeneration = 0;
      this._abort = null;
      // Scroll lock is instance-owned. Closing restores the overflow value
      // this instance saved, including a lock another component already held
      // on documentElement. body overflow is never touched.
      this._scrollLockOwned = false;
      this._previousOverflow = "";
    }

    connectedCallback() {
      this.readStatusStrings();
      this.applyShortcutLabel();
      this.wireChildren();
      if (!this._placeholderHtmlCaptured && this._results) {
        this._placeholderHtml = this._results.innerHTML;
        this._placeholderHtmlCaptured = true;
      }
      this.ensureDocumentListeners();
    }

    disconnectedCallback() {
      if (this._debounce) {
        clearTimeout(this._debounce);
        this._debounce = null;
      }
      // Invalidate in-flight index work before aborting so a late resolution
      // cannot write into this instance after it leaves the document.
      this._loadGeneration += 1;
      this._loading = false;
      this._isLoadingBatch = false;
      if (this._abort) {
        this._abort.abort();
        this._abort = null;
      }
      this.closeDialog();
      this.removeDocumentListeners();
      this.unwireChildren();
      this.teardownSentinel();
    }

    readStatusStrings() {
      this._resultCountTemplate = this.dataset.resultCountTemplate || "{count} results";
      this._searchUnavailable = this.dataset.searchUnavailable || "Search unavailable";
      this._loadingIndex = this.dataset.loadingIndex || "Loading search index\\u2026";
      this._noResults = this.dataset.noResults || "No results found.";
    }

    applyShortcutLabel() {
      var nav = navigator;
      var isMac = /Mac|iPhone|iPad|iPod/i.test(
        (nav.userAgentData && nav.userAgentData.platform) || nav.userAgent
      );
      this._shortcut = isMac ? "\\u2318K" : "Ctrl+K";
      var kbdEl = this.querySelector("[data-kbd-shortcut]");
      if (kbdEl) kbdEl.textContent = this._shortcut;
    }

    // The first connected <site-search> owns document-level shortcut and
    // command handling so a supported page never opens two modals.
    isPrimarySearch() {
      var nodes = document.querySelectorAll("site-search");
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].isConnected) return nodes[i] === this;
      }
      return true;
    }

    applyInputHints() {
      if (!this._input) return;
      this._input.setAttribute("type", "search");
      this._input.setAttribute("autocapitalize", "off");
      this._input.setAttribute("autocorrect", "off");
      this._input.setAttribute("autocomplete", "off");
      this._input.spellcheck = false;
    }

    unwireChildren() {
      if (this._openBtn && this._openClick) {
        this._openBtn.removeEventListener("click", this._openClick);
      }
      if (this._closeBtn && this._closeClick) {
        this._closeBtn.removeEventListener("click", this._closeClick);
      }
      if (this._dialog && this._dialogClose) {
        this._dialog.removeEventListener("close", this._dialogClose);
      }
      if (this._dialog && this._dialogClick) {
        this._dialog.removeEventListener("click", this._dialogClick);
      }
      if (this._input && this._inputHandler) {
        this._input.removeEventListener("input", this._inputHandler);
      }
      if (this._results && this._pointerMove) {
        this._results.removeEventListener("pointermove", this._pointerMove);
        this._pointerMove = null;
      }
      if (this._dialog && this._dialogKeydown) {
        this._dialog.removeEventListener("keydown", this._dialogKeydown);
      }
      if (this._results && this._resultsClickHandler) {
        this._results.removeEventListener("click", this._resultsClickHandler);
      }
      this._openBtn = null;
      this._closeBtn = null;
      this._dialog = null;
      this._input = null;
      this._results = null;
      this._countWide = null;
      this._countNarrow = null;
      this._openClick = null;
      this._closeClick = null;
      this._dialogClose = null;
      this._dialogClick = null;
      this._inputHandler = null;
      this._dialogKeydown = null;
      this._resultsClickHandler = null;
    }

    wireChildren() {
      this.unwireChildren();
      var self = this;
      this._dialog = this.querySelector("[data-search-dialog]");
      this._openBtn = this.querySelector("[data-open-search]");
      this._closeBtn = this.querySelector("[data-close-search]");
      this._input = this.querySelector("[data-search-input]");
      this._results = this.querySelector("[data-search-results]");
      this._countWide = this.querySelector("[data-search-count]");
      this._countNarrow = this.querySelector("[data-search-count-narrow]");
      this.applyInputHints();
      this._categories = Array.from(this.querySelectorAll("[data-search-category]"));
      this.updateCategories();

      if (this._openBtn) {
        // The visible trigger always refreshes so a runtime-regenerated
        // index is fetched without a page reload.
        this._openClick = function() { self.openDialog(true); };
        this._openBtn.addEventListener("click", this._openClick);
      }
      if (this._closeBtn) {
        this._closeClick = function() { self.closeDialog(); };
        this._closeBtn.addEventListener("click", this._closeClick);
      }
      if (this._dialog) {
        this._dialogClose = function() { if (!self._dialog.open) self.closeDialog(); };
        this._dialog.addEventListener("close", this._dialogClose);
        this._dialogClick = function(e) {
          if (e.target === self._dialog) self.closeDialog();
          var button = e.target.closest("[data-search-category]");
          if (!button) return;
          self._category = button.dataset.searchCategory;
          self.updateCategories();
          self.flushSearch();
          if (e.detail && self._input) self._input.focus({ preventScroll: true });
        };
        this._dialog.addEventListener("click", this._dialogClick);
        this._dialogKeydown = function(e) { self.handleKeydown(e); };
        this._dialog.addEventListener("keydown", this._dialogKeydown);
      }
      if (this._input) {
        this._inputHandler = function() { self.handleInput(); };
        this._input.addEventListener("input", this._inputHandler);
      }

      // Close-on-result-click (epic #2148): result links are created dynamically
      // in renderResult(), so use one delegated listener on the results container
      // instead of per-link handlers. We do NOT preventDefault — the link's own
      // navigation (zfb Strategy-B SPA swap or a plain load) must still proceed;
      // we only close the <dialog> so it does not linger over the swapped page.
      if (this._results) {
        this._resultsClickHandler = function(e) {
          var t = e.target;
          while (t && t !== self._results) {
            if (t.tagName === "A") {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && self._input) {
                self._input.value = "";
                self._currentQuery = "";
                self._category = "all";
                self.updateCategories();
              }
              self.closeDialog();
              return;
            }
            t = t.parentNode;
          }
        };
        this._results.addEventListener("click", this._resultsClickHandler);
        this._pointerMove = function(e) {
          if ((!e.movementX && !e.movementY) || self._debounce) return;
          var link = e.target.closest("article a");
          if (link) self.selectResult(Number(link.dataset.searchIndex), false);
        };
        this._results.addEventListener("pointermove", this._pointerMove);
      }
    }

    ensureDocumentListeners() {
      if (this._keydownHandler || this._commandHandler || this._afterNavHandler) {
        this.removeDocumentListeners();
      }
      var self = this;
      var shortcutDisabled = this.hasAttribute("data-disable-built-in-shortcut");
      if (!shortcutDisabled && this.isPrimarySearch()) {
        this._keydownHandler = function(e) {
          if (e.isComposing || e.keyCode === 229 || !self.isPrimarySearch()) return;
          if (self.hasAttribute("data-disable-built-in-shortcut")) return;
          if ((e.metaKey || e.ctrlKey) && e.key === "k") {
            e.preventDefault();
            self.openDialog(false);
          }
        };
        document.addEventListener("keydown", this._keydownHandler);
      }
      // Every connected widget listens, and only the first connected one
      // acts, so disconnecting the current owner does not drop host commands
      // and two widgets cannot open together.
      this._commandHandler = function(event) {
        if (!self.isPrimarySearch()) return;
        var detail = event && event.detail ? event.detail : {};
        if (detail.type === "open") self.openDialog(detail.refresh !== false);
        else if (detail.type === "close") self.closeDialog();
        else if (detail.type === "refresh") self.refreshIndex();
      };
      document.addEventListener(SEARCH_COMMAND_EVENT, this._commandHandler);
      // View-Transitions compat: re-run on the v2 after-navigate event.
      // Stored on the instance so disconnectedCallback can detach it on
      // body swap when this element is NOT persisted via
      // data-zfb-transition-persist (zudolab/zudo-doc#1523).
      this._afterNavHandler = function() {
        var replaced = self._openBtn !== self.querySelector("[data-open-search]")
          || self._closeBtn !== self.querySelector("[data-close-search]")
          || self._dialog !== self.querySelector("[data-search-dialog]")
          || self._input !== self.querySelector("[data-search-input]")
          || self._results !== self.querySelector("[data-search-results]");
        if (replaced) {
          self.readStatusStrings();
          self.wireChildren();
          self.applyShortcutLabel();
          if (self._results && self.querySelector("[data-search-placeholder]")) {
            self._placeholderHtml = self._results.innerHTML;
          }
          self.flushSearch();
        }
        if (self._dialog && self._dialog.open) self.closeDialog();
        var kbdEl2 = self.querySelector("[data-kbd-shortcut]");
        if (kbdEl2) kbdEl2.textContent = self._shortcut;
      };
      document.addEventListener(${afterNavigateEventLiteral}, this._afterNavHandler);
    }

    removeDocumentListeners() {
      if (this._keydownHandler) {
        document.removeEventListener("keydown", this._keydownHandler);
        this._keydownHandler = null;
      }
      if (this._commandHandler) {
        document.removeEventListener(SEARCH_COMMAND_EVENT, this._commandHandler);
        this._commandHandler = null;
      }
      if (this._afterNavHandler) {
        document.removeEventListener(${afterNavigateEventLiteral}, this._afterNavHandler);
        this._afterNavHandler = null;
      }
    }

    acquireScrollLock() {
      if (this._scrollLockOwned) return;
      this._previousOverflow = document.documentElement.style.overflow;
      document.documentElement.style.overflow = "hidden";
      this._scrollLockOwned = true;
    }

    releaseScrollLock() {
      if (!this._scrollLockOwned) return;
      document.documentElement.style.overflow = this._previousOverflow;
      this._scrollLockOwned = false;
    }

    openDialog(refresh) {
      if (!this._dialog) return;
      if (!this._dialog.open) {
        this.acquireScrollLock();
        try {
          this._dialog.showModal();
        } catch (err) {
          if (!this._dialog.open) {
            this.releaseScrollLock();
            return;
          }
        }
      }
      if (this._input && this._results) {
        if (!this._results.id) this._results.id = this._resultsId;
        this._input.setAttribute("aria-controls", this._results.id);
      }
      if (this._input) {
        this._input.focus();
        this._input.select();
      }
      // refresh === true drops the cache. Otherwise reuse it, and still load
      // when there is nothing cached (including the failure-retry path).
      if (refresh === true || (!this._entries && !this._loading)) {
        this.refreshIndex();
      } else {
        this.flushSearch();
      }
    }

    closeDialog() {
      if (this._dialog && this._dialog.open) {
        this._dialog.close();
      }
      this.releaseScrollLock();
      // The SPA router compares the live header's IDs and child topology
      // with SSR before a swap. Keep transient result markup inside open sessions.
      if (!this.isConnected || !this._results || !this._input) return;
      if (this._debounce) clearTimeout(this._debounce);
      this._debounce = null;
      this.teardownSentinel();
      this.selectResult(-1);
      this._input.removeAttribute("aria-controls");
      if (this._results.id === this._resultsId) this._results.removeAttribute("id");
      this._results.innerHTML = this.placeholderHtml();
      this._allResults = [];
      this._shownCount = 0;
      this.updateCount();
    }

    updateCategories() {
      var available = this._entries && new Set(this._entries.map(function(entry) {
        return entry._category;
      }));
      if (available) {
        available.add("all");
        if (available.has("components")) available.add("docs");
        if (!available.has(this._category)) this._category = "all";
      }
      for (var button of this._categories) {
        var id = button.dataset.searchCategory;
        button.hidden = !!available && !available.has(id);
        button.setAttribute("aria-pressed", String(id === this._category));
      }
    }

    flushSearch() {
      if (this._debounce) clearTimeout(this._debounce);
      this._debounce = null;
      this.search();
    }

    selectResult(index, scroll) {
      if (!this._results || !this._input) return;
      if (index >= 0 && index === this._activeIndex && !scroll) return;
      var previous = this._results.querySelector("a[aria-current]");
      if (previous) previous.removeAttribute("aria-current");
      this._activeIndex = index;
      if (index < 0) {
        this._input.removeAttribute("aria-activedescendant");
        this._results.scrollTop = 0;
        return;
      }
      var link = this._results.children[index].querySelector("a");
      link.setAttribute("aria-current", "true");
      this._input.setAttribute("aria-activedescendant", link.id);
      if (scroll) link.scrollIntoView({ block: "nearest" });
    }

    handleKeydown(e) {
      if (e.isComposing || e.keyCode === 229 || e.altKey || e.metaKey || e.ctrlKey) return;
      // Chromium clears type=search on Escape unless we cancel the default.
      if (e.key === "Escape") {
        e.preventDefault();
        this.closeDialog();
        return;
      }
      var category = e.target.closest("[data-search-category]");
      if (category && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        var buttons = this._categories.filter(function(button) { return !button.hidden; });
        var offset = e.key === "ArrowRight" ? 1 : -1;
        var target = buttons[(buttons.indexOf(category) + offset + buttons.length) % buttons.length];
        target.focus();
        target.click();
        return;
      }
      if (!this._input || !this._results) return;
      var result = e.target.closest("article a");
      if (!category && !result && e.target !== this._input) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" &&
          !(e.key === "Enter" && e.target === this._input)) return;
      if (this._debounce || this._currentQuery !== this._input.value.trim()) this.flushSearch();
      var count = this._allResults.length;
      if (!count) return;
      e.preventDefault();
      if (e.key === "Enter") {
        this._results.children[Math.max(this._activeIndex, 0)].querySelector("a").click();
        return;
      }
      var current = result ? Number(result.dataset.searchIndex) : this._activeIndex;
      var down = e.key === "ArrowDown";
      var next = current < 0 ? (down ? 0 : count - 1) : (current + (down ? 1 : -1) + count) % count;
      while (this._shownCount <= next) this.loadMore();
      this._input.focus({ preventScroll: true });
      this.selectResult(next, true);
    }

    handleInput() {
      this.selectResult(-1);
      var self = this;
      if (this._debounce) clearTimeout(this._debounce);
      this._debounce = setTimeout(function() {
        self._debounce = null;
        if (!self.isConnected) return;
        self.search();
      }, 150);
    }

    loadIndex() {
      if (this._loading || this._entries) return;
      this.refreshIndex();
    }

    refreshIndex() {
      if (!this.isConnected) return;
      this.selectResult(-1);
      this._loadGeneration += 1;
      var generation = this._loadGeneration;
      var wasUnavailable = this._indexUnavailable;
      this._entries = null;
      this._indexUnavailable = false;
      this._loading = true;
      this._allResults = [];
      this._shownCount = 0;
      this.teardownSentinel();
      this.updateCount();
      var hasQuery = this._input && this._input.value.trim();
      // An empty field keeps the placeholder on the first load. A retry after
      // "Search unavailable" still has to replace that message, or the error
      // stays on screen until the user types.
      if (this._dialog && this._dialog.open && this._results && (hasQuery || wasUnavailable)) {
        this._results.innerHTML = "<p class=\\"text-small text-muted\\">" + escapeHtml(this._loadingIndex) + "</p>";
      }
      if (this._abort) {
        this._abort.abort();
        this._abort = null;
      }
      var controller = typeof AbortController === "undefined" ? null : new AbortController();
      this._abort = controller;
      var self = this;
      var base = this.dataset.base || "/";
      var init = controller ? { signal: controller.signal } : undefined;
      fetch(base + "search-index.json", init)
        .then(function(r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function(data) {
          if (!self.isConnected || generation !== self._loadGeneration) return;
          self._entries = Array.isArray(data) ? data : (data && data.entries) || [];
          prepareLc(self._entries);
          var prefixes = new Set((self.dataset.searchLocales || "").split(" ").filter(Boolean));
          for (var entry of self._entries) entry._category = categoryOf(entry, prefixes);
          self.updateCategories();
          self._loading = false;
          self._abort = null;
          // Clear the unavailable flag BEFORE re-running search so a successful
          // retry (e.g. via the openDialog() reload path) fully recovers (#2062).
          self._indexUnavailable = false;
          // search() restores the placeholder when the field is empty, so a
          // successful retry does not leave "Search unavailable" behind.
          if (self._dialog && self._dialog.open) self.search();
        })
        .catch(function(err) {
          if (!self.isConnected || generation !== self._loadGeneration) return;
          if (err && err.name === "AbortError") return;
          self._loading = false;
          self._abort = null;
          self._indexUnavailable = true;
          if (self._dialog && self._dialog.open && self._results) {
            self._results.innerHTML = "<p class=\\"text-small text-muted\\">" + escapeHtml(self._searchUnavailable) + "</p>";
          }
        });
    }

    search() {
      this.selectResult(-1);
      var query = this._input ? this._input.value.trim() : "";
      this._currentQuery = query;

      if (!query && !this._indexUnavailable) {
        this.teardownSentinel();
        this._allResults = [];
        this._shownCount = 0;
        if (this._results) this._results.innerHTML = this.placeholderHtml();
        this.updateCount();
        return;
      }

      if (!this._entries) {
        // Index failed to load: show the terminal "Search unavailable" state and
        // stop — do NOT show "Loading search index…" or refetch on every
        // keystroke (#2062). The openDialog() reload path is the intended retry
        // trigger. Clear any stale result state/count/sentinel first.
        if (this._indexUnavailable) {
          this.teardownSentinel();
          this._allResults = [];
          this._shownCount = 0;
          if (this._results) {
            this._results.innerHTML = "<p class=\\"text-small text-muted\\">" + escapeHtml(this._searchUnavailable) + "</p>";
          }
          this.updateCount();
          return;
        }
        if (this._results) {
          this._results.innerHTML = "<p class=\\"text-small text-muted\\">" + escapeHtml(this._loadingIndex) + "</p>";
        }
        if (!this._loading) this.loadIndex();
        return;
      }

      // Lowercase the query terms once here so scoreEntry() can do plain
      // indexOf() against pre-lowercased entry fields without repeating
      // toLowerCase() across the entire index on every keystroke.
      var terms = parseTerms(query).map(function(t) { return t.toLowerCase(); });
      var scored = [];
      for (var i = 0; i < this._entries.length; i++) {
        var category = this._entries[i]._category;
        if (this._category !== "all" && this._category !== category &&
            !(this._category === "docs" && category === "components")) continue;
        var s = scoreEntry(this._entries[i], terms);
        if (s > 0) scored.push({ entry: this._entries[i], score: s });
      }
      scored.sort(function(a, b) { return b.score - a.score; });
      this._allResults = scored;
      this._shownCount = 0;
      this.teardownSentinel();
      this.updateCount();

      if (!scored.length) {
        if (this._results) {
          this._results.innerHTML = "<p class=\\"text-small text-muted\\">" + escapeHtml(this._noResults) + "</p>";
        }
        return;
      }

      if (this._results) this._results.innerHTML = "";
      this.loadMore();
      if (this._shownCount < this._allResults.length) {
        this.setupSentinel();
      }
    }

    loadMore() {
      if (this._isLoadingBatch) return;
      if (this._shownCount >= this._allResults.length) return;
      this._isLoadingBatch = true;
      try {
        var batch = this._allResults.slice(this._shownCount, this._shownCount + PAGE_SIZE);
        var self = this;
        for (var i = 0; i < batch.length; i++) {
          var article = self.renderResult(batch[i].entry, this._shownCount + i);
          if (self._sentinel && self._sentinel.parentNode === self._results) {
            self._results.insertBefore(article, self._sentinel);
          } else if (self._results) {
            self._results.appendChild(article);
          }
        }
        this._shownCount += batch.length;
        if (this._shownCount >= this._allResults.length) {
          this.teardownSentinel();
        }
      } finally {
        this._isLoadingBatch = false;
      }
    }

    setupSentinel() {
      this.teardownSentinel();
      if (!this._results) return;
      var sentinel = document.createElement("div");
      sentinel.setAttribute("data-search-sentinel", "");
      sentinel.setAttribute("aria-hidden", "true");
      sentinel.style.height = "1px";
      sentinel.style.width = "100%";
      this._results.appendChild(sentinel);
      this._sentinel = sentinel;
      var self = this;
      this._observer = new IntersectionObserver(function(entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) self.loadMore();
        }
      }, { root: this._results, rootMargin: "200px 0px" });
      this._observer.observe(sentinel);
    }

    teardownSentinel() {
      if (this._observer) { this._observer.disconnect(); this._observer = null; }
      if (this._sentinel) { this._sentinel.remove(); this._sentinel = null; }
    }

    updateCount() {
      var count = this._allResults.length;
      var template = this._resultCountTemplate;
      var text = count > 0 ? template.replace("{count}", String(count)) : "";
      var show = !!text;
      if (this._countWide) {
        this._countWide.textContent = text;
        this._countWide.classList.toggle("hidden", !show);
      }
      if (this._countNarrow) {
        this._countNarrow.textContent = text;
        this._countNarrow.classList.toggle("hidden", !show);
      }
    }

    placeholderHtml() {
      return this._placeholderHtml;
    }

    renderResult(entry, index) {
      var article = document.createElement("article");
      article.className = "-mx-hsp-lg border-b border-muted";
      var link = document.createElement("a");
      link.href = safeHref(entry.url);
      link.id = this._resultsId + "-" + index;
      link.dataset.searchIndex = String(index);
      link.className =
        "group block px-hsp-lg py-vsp-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
      var title = document.createElement("span");
      title.className =
        "font-semibold text-fg group-hover:text-accent group-hover:underline group-focus-visible:underline";
      var terms = parseTerms(this._currentQuery);
      title.innerHTML = highlightTerms(entry.title || "", terms);
      link.appendChild(title);
      var text = entry.description || entry.body;
      if (text) {
        var excerpt = document.createElement("p");
        excerpt.className =
          "mt-vsp-2xs text-caption text-muted leading-relaxed group-hover:underline group-focus-visible:underline zd-search-excerpt-decoration";
        var truncated = truncate(text, this._currentQuery, 200);
        excerpt.innerHTML = highlightTerms(truncated, terms);
        link.appendChild(excerpt);
      }
      article.appendChild(link);
      return article;
    }
  });
})();`;
}

// ── CLI entry: write-if-changed ─────────────────────────────────────────────
// Realpath both sides: Node resolves the ESM entry's `import.meta.url` to its
// REAL path (default --preserve-symlinks=false) while `process.argv[1]` keeps
// whatever spelling the invoker typed, so under a symlinked checkout a plain
// `resolve()` comparison silently mismatches and the CLI becomes an exit-0
// no-op — leaving generated-script.ts missing (hard tsup failure later) or,
// worse, stale.
const isMainModule = (() => {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(resolve(process.argv[1])) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();

if (isMainModule) {
  const script = buildSearchWidgetScript();

  const banner = `// GENERATED FILE — do not edit by hand.
// Produced by scripts/gen-search-widget-script.mjs (zudolab/zudo-doc#3412)
// from src/search-widget-script/scoring.ts (prepareLc/scoreEntry,
// type-stripped) and src/transitions/page-events.ts (AFTER_NAVIGATE_EVENT).
// Re-run \`pnpm --filter @takazudo/zudo-doc gen:search-widget-script\` (or any
// build/dev entry point, which already runs it) to regenerate after editing
// either source file.
//
// This file is committed to git (zudolab/zudo-doc#3421 / #3431) — a
// deliberate departure from this repo's usual gitignored-generated-file
// convention (routes-src/, virtual-modules.d.ts). Regenerate AND commit the
// result after editing either source file; \`pnpm check:search-widget-drift\`
// (b4push + CI) fails on a stale commit here.
`;

  const output = `${banner}
/** Composes the frozen \`<site-search>\` client IIFE script. Exported so the
 * vitest drift guard can prove SEARCH_WIDGET_SCRIPT below still matches this
 * literal (a re-generation of it would be a no-op, not a rebuild). */
export function buildSearchWidgetScript(): string {
  return ${JSON.stringify(script)};
}

/** Client-side script string for the SiteSearch custom element. See the
 * module header of this generator for the embedding contract; see
 * scoring.ts / transitions/page-events.ts for the frozen sources. */
export const SEARCH_WIDGET_SCRIPT: string = buildSearchWidgetScript();
`;

  const existing = existsSync(OUTPUT_PATH)
    ? readFileSync(OUTPUT_PATH, "utf8")
    : null;

  if (existing === output) {
    process.stdout.write(
      "[gen-search-widget-script] generated-script.ts unchanged, skip write\n",
    );
  } else {
    writeFileSync(OUTPUT_PATH, output, "utf8");
    process.stdout.write(
      "[gen-search-widget-script] generated-script.ts written\n",
    );
  }
}
