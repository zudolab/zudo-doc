/** @jsxRuntime automatic */
// toc-prepaint — factories for the desktop TOC visibility feature (epic #3252, #3254).
//
// This module owns TWO pieces of the desktop TOC-toggle feature, mirroring
// sidebar-prepaint/index.tsx 1:1:
//
//   1. createTocVisibilityPrepaint — the pre-paint inline `<script>` that
//      restores the persisted "hidden" preference to `<html data-toc-hidden>`
//      BEFORE first paint. It is emitted into the page `<head>` (see
//      doc-page-shell's `head` slot) so it runs before the `.zd-toc-col`
//      wrapper is parsed/painted. Body-end / afterSidebar placement is too
//      late — the browser can paint the expanded TOC before an in-body
//      script runs, producing a hard-reload flash (mirrors zudolab/zudo-doc#2571).
//
//   2. createTocPrepaint — the `afterSidebar` slot content: the
//      `DesktopTocToggle` Island (the collapse/expand button). This stays in
//      the body because it is an interactive island, not a pre-paint script.
//
// The toggle button is gated on `tocPrepaintActive` (`tocToggle` AND a real
// default TOC). The head script uses `tocVisibilityPrepaintActive`, which is
// that same case PLUS a reserved empty default column. Client-side navigation
// preserves `html[data-toc-hidden]`, so a headingless page that only added
// `.zd-toc-col` would reload at a different width than a transition unless
// the script restores the preference there too. The button stays off that
// page: an empty column has no TOC control. Neither factory runs when
// `tocToggle` is off, so stale storage cannot override the author, and
// neither runs for a custom `hostBindings.Toc` (`data-toc-hidden` would
// otherwise follow the reader onto that slot).

import type { Description } from "@takazudo/zfb/zudo-react";
import type { JSX } from "@takazudo/zfb/zudo-react/jsx-runtime";
import { Island } from "@takazudo/zfb";
import { DesktopTocToggle } from "../desktop-toc-toggle-island/index.js";
import { TOC_STORAGE_KEY } from "../desktop-toc-toggle-island/storage.js";

export interface TocPrepaintProps {
  /**
   * Whether the page actually renders the package's own default TOC (i.e.
   * `shouldRenderToc && !customTocIsPresent`, computed by the shell). When
   * false there is no default TOC for the toggle to collapse — the shell
   * either has no TOC at all or renders a custom `hostBindings.Toc` override.
   */
  shouldRenderDefaultToc?: boolean;
  /**
   * Whether this page reserves an empty default TOC column. The head script
   * restores the reader's collapsed preference before paint. The toggle
   * button ignores this flag.
   */
  restoreReservedColumn?: boolean;
  /** Resolved toggle strings; English when omitted. */
  labels?: { show: string; hide: string };
}

/** Settings subset read by the toc-prepaint factories. */
export interface TocPrepaintSettings {
  tocToggle?: boolean;
}

/**
 * Gate for the `afterSidebar` toggle Island. True only on a real default TOC
 * while `tocToggle` is enabled. A reserved empty column does not get a button.
 */
export function tocPrepaintActive(
  settings: TocPrepaintSettings,
  shouldRenderDefaultToc?: boolean,
): boolean {
  return Boolean(settings.tocToggle) && Boolean(shouldRenderDefaultToc);
}

/**
 * Gate for the head pre-paint script. Runs for a real default TOC and for a
 * reserved empty default column, and never when `tocToggle` is off.
 */
export function tocVisibilityPrepaintActive(
  settings: TocPrepaintSettings,
  options?: {
    shouldRenderDefaultToc?: boolean;
    restoreReservedColumn?: boolean;
  },
): boolean {
  return (
    Boolean(settings.tocToggle) &&
    (Boolean(options?.shouldRenderDefaultToc) ||
      Boolean(options?.restoreReservedColumn))
  );
}

/**
 * Pre-paint inline script body: restore persisted TOC visibility to
 * `<html data-toc-hidden>` before first paint to avoid a hard-reload flash.
 *
 * A tiny synchronous IIFE that reads `localStorage[TOC_STORAGE_KEY]` and
 * sets `data-toc-hidden` only when the stored value is exactly "false"
 * (the collapsed preference) — the default (visible) needs no attribute and
 * causes no layout shift. Silently no-ops in privacy / disabled-storage modes.
 *
 * The storage key is interpolated from `TOC_STORAGE_KEY` so it stays in
 * sync with the island's reader; the `data-toc-hidden` attribute name is a
 * literal here (the island's `setDataAttribute` hardcodes the same literal —
 * keep the two in sync). Intended for `<head>` placement so it executes before
 * the `.zd-toc-col` TOC column is painted.
 */
export const TOC_VISIBILITY_PREPAINT_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(
  TOC_STORAGE_KEY,
)})==='false'){document.documentElement.setAttribute('data-toc-hidden','');}}catch(e){}})();`;

/**
 * Create a `TocVisibilityPrepaint` component bound to the host's settings.
 *
 * Returns the pre-paint `<script>` (for the page `<head>`) when
 * `settings.tocToggle` is enabled AND the page renders the default TOC or
 * reserves its empty column. Returns `undefined` when the toggle is off, so
 * a stored "hidden" preference cannot collapse the author's column.
 * The toggle button ({@link createTocPrepaint}) stays on the real TOC only.
 */
export function createTocVisibilityPrepaint(
  settings: TocPrepaintSettings,
): (props: TocPrepaintProps) => JSX.Element | undefined {
  function TocVisibilityPrepaint({
    shouldRenderDefaultToc,
    restoreReservedColumn,
  }: TocPrepaintProps): JSX.Element | undefined {
    if (
      !tocVisibilityPrepaintActive(settings, {
        shouldRenderDefaultToc,
        restoreReservedColumn,
      })
    ) {
      return undefined;
    }

    return (
      <script
        rawHtml={TOC_VISIBILITY_PREPAINT_SCRIPT}
      />
    );
  }

  return TocVisibilityPrepaint;
}

/**
 * Create a `TocPrepaint` component bound to the host's settings.
 *
 * The host stub calls this once with `{ tocToggle: settings.tocToggle }`
 * and re-exports the result.
 */
export function createTocPrepaint(
  settings: TocPrepaintSettings,
): (props: TocPrepaintProps) => JSX.Element | undefined {
  /**
   * The `afterSidebar` slot content shared by all 4 doc-route page components.
   *
   * Returns the `DesktopTocToggle` Island when `settings.tocToggle` is
   * enabled AND the page actually renders the default TOC; returns
   * `undefined` otherwise. The pre-paint visibility-restore `<script>` is NOT
   * emitted here — it is hoisted into the page `<head>` via
   * {@link createTocVisibilityPrepaint} so it runs before the TOC column
   * paints (mirrors zudolab/zudo-doc#2571).
   */
  function TocPrepaint({
    shouldRenderDefaultToc,
    labels,
  }: TocPrepaintProps): JSX.Element | undefined {
    if (!tocPrepaintActive(settings, shouldRenderDefaultToc)) return undefined;

    return (
      <>
        {Island({
          when: "load",
          children: <DesktopTocToggle labels={labels} />,
        }) as unknown as Description}
      </>
    );
  }

  return TocPrepaint;
}
