/** @jsxRuntime automatic */
// Shared server-rendered icons. All are decorative and need a nearby text label.

import type { Child } from "@takazudo/zfb/zudo-react";

export interface IconProps {
  /** CSS class string forwarded to the root `<svg>` element. */
  class?: string;
}

// ---------------------------------------------------------------------------
// Chevron — right-pointing (d="M9 5l7 7-7 7")
// ---------------------------------------------------------------------------

export function ChevronRight({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Chevron — left-pointing (d="M15 19l-7-7 7-7")
// ---------------------------------------------------------------------------

export function ChevronLeft({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Search (magnifying glass)
// ---------------------------------------------------------------------------

export function Search({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// History (clock with a circular arrow)
// ---------------------------------------------------------------------------

export function History({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Close (×)
// ---------------------------------------------------------------------------

export function Close({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// ArrowLeft (← with horizontal bar)
// ---------------------------------------------------------------------------

export function ArrowLeft({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M19 12H5M12 19l-7-7 7-7" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// GitHub logo
// Sourced from the GitHub Logos and Usage page (github.com/logos).
// The path is the canonical mark used throughout this project.
// ---------------------------------------------------------------------------

export function GitHub({ class: className }: IconProps): Child {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      class={className || undefined}
      aria-hidden="true"
    >
      <path d="M12 .5C5.649.5.5 5.649.5 12a11.5 11.5 0 0 0 7.86 10.915c.575.106.785-.25.785-.556 0-.274-.01-1-.016-1.962-3.198.695-3.873-1.541-3.873-1.541-.523-1.327-1.277-1.68-1.277-1.68-1.044-.714.079-.699.079-.699 1.154.082 1.761 1.186 1.761 1.186 1.026 1.758 2.692 1.25 3.348.956.104-.743.401-1.25.73-1.537-2.553-.29-5.238-1.276-5.238-5.682 0-1.255.448-2.282 1.182-3.086-.119-.29-.512-1.458.111-3.04 0 0 .964-.309 3.159 1.18A10.98 10.98 0 0 1 12 6.036c.977.005 1.963.132 2.883.387 2.193-1.49 3.155-1.18 3.155-1.18.625 1.582.232 2.75.114 3.04.736.804 1.18 1.831 1.18 3.086 0 4.417-2.689 5.389-5.25 5.673.412.355.779 1.056.779 2.129 0 1.538-.014 2.778-.014 3.156 0 .31.207.668.79.555A11.502 11.502 0 0 0 23.5 12C23.5 5.649 18.351.5 12 .5Z" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Folder (closed)
// ---------------------------------------------------------------------------

export function Folder({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Folder — open
// ---------------------------------------------------------------------------

export function FolderOpen({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M3 18V7a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v1"
      />
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M3 18l2.4-6.4A1 1 0 0 1 6.3 11H22l-2.4 6.4a1 1 0 0 1-.9.6H3z"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// File — generic
// ---------------------------------------------------------------------------

export function FileGeneric({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
      />
      <path stroke-linecap="round" stroke-linejoin="round" d="M14 3v5h5" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// File — code
// ---------------------------------------------------------------------------

export function FileCode({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
      />
      <path stroke-linecap="round" stroke-linejoin="round" d="M14 3v5h5" />
      <path stroke-linecap="round" stroke-linejoin="round" d="m10 13-2 2 2 2" />
      <path stroke-linecap="round" stroke-linejoin="round" d="m14 13 2 2-2 2" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// File — text
// ---------------------------------------------------------------------------

export function FileText({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
      />
      <path stroke-linecap="round" stroke-linejoin="round" d="M14 3v5h5" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M9 13h6" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M9 17h6" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// File — image
// ---------------------------------------------------------------------------

export function FileImage({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="8.5" cy="10" r="1.5" />
      <path stroke-linecap="round" stroke-linejoin="round" d="m21 16-5-5L6 21" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// File — video
// ---------------------------------------------------------------------------

export function FileVideo({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <rect x="3" y="6" width="13" height="12" rx="2" />
      <path stroke-linecap="round" stroke-linejoin="round" d="m16 10 5-3v10l-5-3" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// File — PDF
// ---------------------------------------------------------------------------

export function FilePdf({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"
      />
      <path stroke-linecap="round" stroke-linejoin="round" d="M14 3v5h5" />
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M8.5 17v-5h1.75a1.5 1.5 0 0 1 0 3H8.5"
      />
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M13 12v5h1.2a2.5 2.5 0 0 0 0-5z"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// File — archive
// ---------------------------------------------------------------------------

export function FileArchive({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path
        stroke-linecap="round"
        stroke-linejoin="round"
        d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"
      />
      <path stroke-linecap="round" stroke-linejoin="round" d="M10 12h4" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// FocusFrame — four open corners (sidebar "focus on this branch")
// ---------------------------------------------------------------------------

export function FocusFrame({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// RestoreArrow — counter-clockwise reset arrow
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Signpost — a link whose document lives in another navigation section
// ---------------------------------------------------------------------------

export function Signpost({ class: className }: IconProps): Child {
  return (
    <svg
      class={className ? `zd-section-cue-icon ${className}` : "zd-section-cue-icon"}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
      data-zd-section-cue-icon=""
    >
      <path d="M9 3v2m0 9v7M4 5h12l5 4.5-5 4.5H4z" />
    </svg>
  );
}

export function RestoreArrow({ class: className }: IconProps): Child {
  return (
    <svg
      class={className || undefined}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 10a9 9 0 1 1 2.6 8.4M3 4v6h6" />
    </svg>
  );
}
