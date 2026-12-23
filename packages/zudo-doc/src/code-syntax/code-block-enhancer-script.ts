// Browser init script for the code block enhancer.
//
// Converted from the TypeScript <script> block in
// the legacy `code-block-enhancer` component — TypeScript syntax stripped
// so the string can be emitted via `dangerouslySetInnerHTML` and parsed
// by the browser directly.
//
// Wrapped in an IIFE to avoid polluting the global scope.
// Kept in a separate module (rather than inlined in the TSX file) so
// future edits can be reviewed in isolation — same pattern as
// `src/header/nav-overflow-script.ts`.
//
// Lifecycle vocabulary: the cleanup-before-navigate and re-init-after-
// navigate hooks pull their event names from `BEFORE_NAVIGATE_EVENT`
// and `AFTER_NAVIGATE_EVENT` in `transitions/page-events.ts`. Under
// zfb's Strategy B SPA navigation those resolve to
// `zfb:before-preparation` and `zfb:after-swap` respectively. The
// before-navigate handler runs while the OLD body is still live (so
// it can unobserve old `<pre>` nodes and clear the wrapButtons Map);
// the after-swap handler runs after the NEW body has been inserted.

import {
  AFTER_NAVIGATE_EVENT,
  BEFORE_NAVIGATE_EVENT,
} from "../transitions/page-events.js";

/** Highlighted blocks emitted by the current class-mode highlighter. */
export const HIGHLIGHTED_CODE_BLOCK_SELECTOR = "pre.hi-root";

/** Highlighted blocks plus the intentional raw-code fallback inside tabs. */
export const CODE_BLOCK_ENHANCER_SELECTOR = `${HIGHLIGHTED_CODE_BLOCK_SELECTOR}, .tab-panel pre`;

/**
 * sessionStorage key holding the page-wide word-wrap preference (`"1"` / `"0"`).
 *
 * Deliberately session-scoped, not `localStorage`: wrapping is a transient
 * reading mode, and the flow it exists for is the doc-writing loop (edit MDX →
 * reload the tab), which a per-tab session already spans.
 */
export const CODE_WRAP_STORAGE_KEY = "zudo-doc-code-wrap";

export const CODE_BLOCK_ENHANCER_SCRIPT = `(function () {
  // Word wrap is a PAGE-WIDE preference, not a per-block one: toggling any
  // button wraps every code block on the page and is remembered for the
  // browser-tab session. Per-block persistence was rejected because every
  // candidate key (block index, code content hash) is invalidated by editing
  // the document — which is exactly the flow this persistence exists for.
  var wrapMode = readWrapMode();

  // Single shared ResizeObserver for all code blocks on the page.
  var wrapButtons = new Map();
  // applyWrapState, not just updateWrapVisibility: a block that was hidden at
  // enhancement time (a closed tab panel) is measured here on the frame it
  // becomes visible, and only then can the stored preference be applied to it.
  // This settles in one extra observer cycle — toggling to the class a block
  // already has produces no further size change.
  var resizeObserver = new ResizeObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var btn = wrapButtons.get(entries[i].target);
      if (btn) applyWrapState(entries[i].target, btn);
    }
  });

  function readWrapMode() {
    // Storage access throws in Safari private mode and under some
    // cookie-blocking configurations — fall back to unwrapped.
    try {
      return sessionStorage.getItem(${JSON.stringify(CODE_WRAP_STORAGE_KEY)}) === "1";
    } catch (_) {
      return false;
    }
  }

  function setWrapMode(next) {
    wrapMode = next;
    try {
      sessionStorage.setItem(${JSON.stringify(CODE_WRAP_STORAGE_KEY)}, next ? "1" : "0");
    } catch (_) {}
    // Map iteration order is insertion order, so this walks every enhanced
    // block currently on the page. forEach yields (value, key) = (btn, pre).
    wrapButtons.forEach(function (btn, pre) {
      applyWrapState(pre, btn);
    });
  }

  function applyWrapState(pre, btn) {
    // Measure FIRST, while the block is still unwrapped — wrapping destroys
    // the overflow signal the toggle's visibility depends on.
    updateWrapVisibility(pre, btn);

    // A block inside a closed tab panel has no layout box, so it yields no
    // measurement and must not be wrapped yet: wrapping it now would freeze it
    // at that unknown state and hide its toggle for good. The ResizeObserver
    // re-runs this the moment the block gains a box (its tab is opened), which
    // happens before paint — so the wrap still lands without a visible flash.
    if (pre.dataset.codeOverflow === undefined) return;

    pre.classList.toggle("word-wrap", wrapMode);
    btn.classList.toggle("active", wrapMode);
    btn.setAttribute("aria-pressed", String(wrapMode));
  }

  function enhanceCodeBlocks() {
    // Selector covers two shapes:
    //   1. pre.hi-root from the class-mode highlighter.
    //   2. bare pre inside .tab-panel (TabItem) wrappers where some
    //      pipelines emit class-less pre elements.
    // No backticks in this comment: this whole script body lives inside
    // a template literal in the host .ts module, so an inline backtick
    // would close the literal and make 'panel' a free identifier.
    var pres = document.querySelectorAll(
      ${JSON.stringify(CODE_BLOCK_ENHANCER_SELECTOR)},
    );

    for (var pi = 0; pi < pres.length; pi++) {
      var pre = pres[pi];
      if (pre.dataset.enhanced) continue;
      pre.dataset.enhanced = "true";

      var codeEl = pre.querySelector("code");
      if (!codeEl) continue;
      var rawCode = codeEl.textContent || "";

      // Wrap <pre> in a container so buttons stay fixed during horizontal scroll.
      var wrapper = document.createElement("div");
      wrapper.className = "code-block-wrapper";
      var parent = pre.parentNode;
      if (!parent) continue;
      parent.insertBefore(wrapper, pre);
      wrapper.appendChild(pre);

      // Button group (appended to wrapper, not pre).
      var group = document.createElement("div");
      group.className = "code-buttons";

      // Word wrap toggle (only shown when content overflows).
      var wrapBtn = createWrapButton();
      group.appendChild(wrapBtn);

      // Copy button.
      var copyBtn = createCopyButton(rawCode);
      group.appendChild(copyBtn);

      wrapper.appendChild(group);

      // Track and observe for overflow changes. applyWrapState measures the
      // block before applying the stored preference to it.
      wrapButtons.set(pre, wrapBtn);
      applyWrapState(pre, wrapBtn);
      resizeObserver.observe(pre);
    }
  }

  function label(name, fallback) {
    var region = document.querySelector(".code-block-sr-announce");
    return (region && region.dataset[name]) || fallback;
  }

  function createCopyButton(code) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "code-btn code-btn-copy";
    btn.setAttribute("aria-label", label("copy", "Copy code"));
    btn.innerHTML =
      '<svg class="code-icon code-icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>' +
        '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>' +
      '</svg>' +
      '<svg class="code-icon code-icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<polyline points="20 6 9 17 4 12"/>' +
      '</svg>';

    var copyTimeout;
    var announce = document.querySelector(".code-block-sr-announce");

    btn.addEventListener("click", async function () {
      var success = true;
      try {
        await navigator.clipboard.writeText(code);
      } catch (_) {
        // Fallback for older browsers.
        var textarea = document.createElement("textarea");
        textarea.value = code;
        textarea.style.cssText = "position:fixed;opacity:0;pointer-events:none";
        document.body.appendChild(textarea);
        textarea.select();
        success = document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      if (success) {
        btn.classList.add("copied");
        if (announce) announce.textContent = label("copied", "Copied!");
        clearTimeout(copyTimeout);
        copyTimeout = setTimeout(function () {
          btn.classList.remove("copied");
          if (announce) announce.textContent = "";
        }, 1500);
      }
    });

    return btn;
  }

  function createWrapButton() {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "code-btn code-btn-wrap";
    btn.setAttribute("aria-label", label("wrap", "Toggle word wrap"));
    btn.setAttribute("aria-pressed", "false");
    btn.innerHTML =
      '<svg class="code-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<polyline points="17 10 21 6 17 2" />' +
        '<path d="M3 6h18" />' +
        '<path d="M21 18H7" />' +
        '<polyline points="11 22 7 18 11 14" />' +
      '</svg>';

    // Page-wide toggle: setWrapMode re-syncs every tracked block, this one
    // included, so the handler needs no reference to its own <pre>.
    btn.addEventListener("click", function () {
      setWrapMode(!wrapMode);
    });

    return btn;
  }

  function updateWrapVisibility(pre, btn) {
    // The button is offered only for blocks that actually overflow. Two
    // readings are unusable and must not overwrite the cached one:
    //   - a wrapped block never overflows, which is the whole point of the
    //     cache (otherwise switching the page-wide preference on would reveal
    //     a wrap button on every short block that never needed one);
    //   - a block with no layout box (a closed tab panel) measures 0/0, which
    //     means "unknown", not "fits".
    if (!pre.classList.contains("word-wrap") && pre.clientWidth > 0) {
      pre.dataset.codeOverflow = pre.scrollWidth > pre.clientWidth ? "1" : "0";
    }
    btn.style.display = pre.dataset.codeOverflow === "1" ? "" : "none";
  }

  // Clean up stale references before navigating away. Under zfb's
  // Strategy B SPA navigation the body is replaced in place (head and
  // html survive), so the OLD pre nodes the ResizeObserver was watching
  // go away — unobserve them so the observer doesn't keep detached
  // references, then clear the wrapButtons Map so the next
  // enhanceCodeBlocks pass can repopulate it cleanly. wrapMode itself
  // lives in this closure and deliberately survives the swap.
  document.addEventListener(${JSON.stringify(BEFORE_NAVIGATE_EVENT)}, function () {
    wrapButtons.forEach(function (_btn, el) {
      resizeObserver.unobserve(el);
    });
    wrapButtons.clear();
  });

  // Run on initial load.
  enhanceCodeBlocks();

  // Re-run after every page-navigate-end signal (zfb:after-swap under
  // Strategy B SPA navigation). The IIFE itself only runs on the first
  // load — zfb's deselectScripts marks identical inline scripts in
  // the new body as already-executed — so this listener is the path
  // by which the new body's <pre> elements get enhanced.
  document.addEventListener(${JSON.stringify(AFTER_NAVIGATE_EVENT)}, enhanceCodeBlocks);
})();`;
