/** @jsxRuntime automatic */
import { Close } from "../icons/index.js";
import type { Child } from "@takazudo/zfb/zudo-react";
import type { LocaleLink } from "./types.js";

import type { LanguageSwitcherConfig } from "./switcher-url-state.js";
export { switchLocaleHref, type LanguageSwitcherConfig } from "./switcher-url-state.js";

/**
 * Inline init script that keeps the switcher's per-page hrefs correct inside a
 * persisted header. Mounted once wherever a header is rendered (see
 * `header.tsx`), it registers a document-level `zfb:after-swap` listener on
 * first load and re-runs {@link switchLocaleHref} against the live pathname —
 * the same rebind-on-navigate contract `VERSION_SWITCHER_INIT_SCRIPT` uses.
 *
 * `window[FLAG]` stores the live-DOM refresh function: the tag may re-execute
 * after a cross-locale header repaint, but document-level delegation is
 * registered exactly once per page lifetime and the replacement markup is
 * refreshed immediately.
 *
 * The pathname fed to `switchLocaleHref` comes from the embedded
 * `readCurrentPath`, which prefers the `data-zd-current-path` override over
 * `location.pathname` — the same explicit current-route reader
 * `nav-overflow-script.ts` / `sidebar-tree-island` / `version-switcher.tsx`
 * use (zudolab/zudo-doc#3398, consolidated by #3408).
 */
export { LANGUAGE_SWITCHER_INIT_SCRIPT } from "./switcher-generated-scripts.js";

export interface LanguageSwitcherProps {
  /**
   * Pre-built locale links, ordered as they should appear in the bar.
   * The host project typically derives this with its own
   * `buildLocaleLinks(currentPath, currentLang)` helper before passing.
   */
  links: LocaleLink[];
  /**
   * When provided, the switcher container emits `data-*` config so
   * {@link LANGUAGE_SWITCHER_INIT_SCRIPT} can re-compute each anchor's href
   * from the live pathname after a same-locale SPA navigation (the header is
   * persisted, so SSR hrefs would otherwise go stale). Omit for a purely
   * static / no-JS render.
   */
  config?: LanguageSwitcherConfig;
  /**
   * The active locale code, recorded as `data-current-locale` so the re-wire
   * script knows which locale segment to strip. Only read when `config` is set.
   */
  currentLocale?: string;
  /** Localized accessible name for the dialog trigger. */
  accessibleLabel: string;
  closeLabel?: string;
  /** Optional suffix used to keep trigger/menu ids unique on the page. */
  idSuffix?: string;
}

export function LanguageSwitcher({
  links,
  config,
  currentLocale,
  accessibleLabel,
  closeLabel = "Close",
  idSuffix = "",
}: LanguageSwitcherProps): Child {
  if (links.length <= 1) return null;

  const menuId = `language-menu${idSuffix ? `-${idSuffix}` : ""}`;
  const toggleId = `language-toggle${idSuffix ? `-${idSuffix}` : ""}`;
  const activeLink = links.find((link) => link.active) ?? links[0];
  // ZFB's base rewrite would append "/" to the already-prefixed 404.html link.
  // Localized error pages are directory indexes and keep normal rewriting.
  const defaultErrorHref = config?.base && config.trailingSlash ? `${config.base}/404` : undefined;

  // Config attributes drive the SPA re-wire script; omitted when no config
  // is supplied so static callers render exactly as before.
  const rewireAttrs = config
    ? {
        "data-base": config.base,
        "data-default-locale": config.defaultLocale,
        "data-trailing-slash": String(config.trailingSlash),
        "data-current-locale": currentLocale ?? config.defaultLocale,
      }
    : {};

  return (
    <div
      class="relative flex items-center text-small"
      data-language-switcher
      {...rewireAttrs}
    >
      <button
        type="button"
        id={toggleId}
        class="flex cursor-pointer items-center gap-hsp-xs whitespace-nowrap rounded text-small font-medium text-muted hover:text-fg focus-visible:text-fg focus-visible:outline-2 focus-visible:outline-accent"
        aria-label={accessibleLabel}
        aria-controls={menuId}
        aria-haspopup="dialog"
        aria-expanded="false"
        data-language-toggle
      >
        <TranslationIcon />
        <span>{activeLink?.code.toUpperCase()}</span>
        <ChevronDownIcon />
      </button>

      <dialog
        id={menuId}
        aria-labelledby={toggleId}
        class="rounded-lg border border-muted bg-surface text-small text-fg shadow-lg"
        data-language-menu
      >
        <div class="flex items-center gap-hsp-md border-b border-muted px-hsp-lg py-vsp-xs">
          <TranslationIcon />
          <h2 class="flex-1 text-body font-semibold">{accessibleLabel}</h2>
          <button
            type="button"
            class="flex cursor-pointer items-center justify-center rounded text-muted hover:bg-accent/10 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            data-language-close
            aria-label={closeLabel}
          >
            <Close class="h-icon-md w-icon-md" />
          </button>
        </div>
        <ul class="grid gap-vsp-3xs px-hsp-md py-vsp-2xs">
          {links.map((link) => (
            <li key={link.code}>
              {link.active ? (
                <button
                  type="button"
                  lang={link.code}
                  aria-current={idSuffix === "drawer" ? "true" : "page"}
                  tabindex={-1}
                  class="flex w-full cursor-pointer items-center justify-between gap-hsp-xs rounded bg-accent/10 px-hsp-md text-left font-semibold text-accent focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <span>{link.label}</span>
                  <svg class="h-icon-md w-icon-md shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m5 12 4 4L19 6" />
                  </svg>
                </button>
              ) : (
                <a
                  href={link.href}
                  data-no-base={link.code === config?.defaultLocale && link.href === defaultErrorHref ? "" : undefined}
                  lang={link.code}
                  hreflang={link.code}
                  class="flex items-center rounded px-hsp-md text-fg hover:bg-accent/10 hover:text-accent hover:underline focus-visible:text-accent focus-visible:underline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {link.label}
                </a>
              )}
            </li>
          ))}
        </ul>
      </dialog>
    </div>
  );
}

function TranslationIcon(): Child {
  return (
    <svg class="h-icon-md w-icon-md shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path stroke-linecap="round" stroke-linejoin="round" d="M3 5h11M8 3v2m4 0c-1 5-4 8-9 11m2-8 6 6m1 7 5-11 5 11m-8-4h6" />
    </svg>
  );
}

function ChevronDownIcon(): Child {
  return (
    <svg
      class="h-icon-xs w-icon-xs shrink-0"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M19 9l-7 7-7-7"
      />
    </svg>
  );
}

// Re-export the type so consumers can import LocaleLink from this module
// without reaching into ./types directly.
export type { LocaleLink };
