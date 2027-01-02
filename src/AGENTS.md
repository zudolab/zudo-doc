# Source Code Rules

Before writing or editing CSS, Wind classes, color tokens or component markup, read the `zudo-doc-design-system` skill (`.claude/skills/zudo-doc-design-system/SKILL.md`). Token values live in `packages/zudo-doc/src/theme.css`; this file keeps only the rules.

## Components

- All components are **zudo-react `.tsx`** (no `.astro`). Default to server-rendered components; promote to a client island only for interactivity. Islands are wired by direct `<Island>` wrapping — no central registry.
- Chrome is package-owned: the doc-route stubs (`pages/docs/[[...slug]].tsx` and its `[locale]`/`v/**` variants) call the package chrome loader with `chromeBindings`. Showcase-only overrides (e.g. `pages/lib/_body-end-islands.tsx`) are threaded through `src/chrome-bindings.tsx` and `zfb.config.ts`'s `chromeBindingsModule`.
- `DocHistory` is **not** auto-defaulted (its package default is a no-op stub); a project wanting real history must thread it through `chromeBindingsModule`, as this showcase does. `DesignTokenPanelBootstrap` is package-owned and needs no threading.
- Package islands are scanned from their npm-dist `"use client"` modules; fixed-target boundaries need a static import path. **Do not add local scanner-visible re-export shims** for package islands — they create island marker-name collisions. The only local islands are in `src/components/` (`preset-generator.tsx` registers through `pages/lib/_preset-generator.tsx`; see that file's header for why the static import chain matters).
- Content typography components and the MDX component map are package-owned (`packages/zudo-doc/src/content/`, wired by `@takazudo/zudo-doc/mdx-components`). Import `CodeGroup`/`ContentAdmonition` etc. from their package subpaths. Ejectable components are listed in `packages/zudo-doc/src/eject/index.ts`.

## Design Token System

A `ColorScheme` is `{ ramps, map }`, package-owned in `packages/zudo-doc/src/color-schemes-defaults/index.ts`. Full model: the `color-scheme-a11y` skill and `src/content/docs/reference/color.mdx`.

### Three-Tier Color Strategy

- **Tier 1 — ramps** (`--zd-bg`/`--zd-fg`, `--palette-*`), injected on `:root`. No Wind utilities exist for raw ramp stops; ramps feed Tier 2 only.
- **Tier 2 — semantic tokens** (`bg`, `fg`, `surface`, `muted`, `accent`, `code-bg`, `danger`, …) in `theme.css`, resolved per scheme. These are the only Wind-facing color surface.
- **Tier 3 — component tokens**, e.g. `.zd-content` in the shared `content.css`.

Each tier references only the tier above it.

### Color Rules

- `--color-zd-*` exists for embedders; package and showcase code keep bare tokens (`text-fg`, `bg-surface`). Never migrate chrome call sites to `zd-` ad hoc.
- **Never** use unconfigured default colors (`bg-gray-500`) or hardcoded values (`#hex`, `rgb()`, `rgba()`) — use semantic tokens or `color-mix()` with tokens. Exceptions (raw `var(--palette-*)`, overlays, highlight tokens) are listed in the `zudo-doc-design-system` skill.

### Link Color Rule

Canonical (epic #4235). Every link in package chrome and the showcase falls under exactly one rule:

1. **Prose and inline sentence links** (`ContentLink`, a link in running text such as a version banner) are `text-accent underline`.
2. **Inline link rows in tertiary chrome** (home hero links line incl. showcase `extras`, footer copyright line) are `text-fg` + static `underline` + `hover:text-accent`.
3. **Every other link** is `text-fg` (or `text-muted` for footer columns, TOC, breadcrumb) with `hover:text-accent` / `focus-visible:text-accent`, and accent or the `bg-fg text-bg` / `aria-current` treatment for the current item. It must carry a structural affordance: a visible list, a card box, or a leading glyph. Descendant icons follow via `group-hover:text-accent` / `group-focus-visible:text-accent`.
4. **No static `underline` outside rules 1–2.** Nav lists, cards, chips, pager and breadcrumb use `hover:underline` only.

`--zdc-doc-link-decoration` (selector `a.text-accent.underline`) targets rule 1 only. A theme pack recoloring a rule-3 card link must also reach the descendant spans — see the theme-pack contract in `packages/zudo-doc/AGENTS.md`.

### Schemes

- Select with `colorScheme` in `src/config/settings.ts`. Only `Default Light` and `Default Dark` ship; add schemes in the package defaults or via a `colorSchemes` override to `zudoDoc({...})`.
- Any scheme add/edit/tweak must clear WCAG contrast floors — consult the `color-scheme-a11y` skill first.

### Design Token Panel (zdtp)

- Enabled with `designTokenPanel: true`. The static route → chrome → derive → bootstrap import chain is load-bearing for island registration; `@takazudo/zdtp` itself is lazy-loaded on first toggle or when persisted panel state exists (contract: `design-token-panel-bootstrap.tsx` docblock and `src/content/docs/reference/design-token-panel.mdx`).
- **The storage prefix `zudo-doc-tweak` must never change** — it carries existing user saves. zdtp owns its persisted format; the host must not read or rewrite its private keys.
- Toggling light/dark never deletes saved tweaks. Color overrides are scheme- and mode-scoped; Palette, Spacing, Font and Size overrides are global within the active theme pack. Browser contract: `e2e/theme-panel-persistence.spec.ts`.

### Three-Tier Font-Size Strategy

- **Tier 1 — `--text-scale-*`** raw values, kept in `:root` outside the Wind token map so no `text-scale-*` utilities exist. **Never** use them in components.
- **Tier 2 — semantic roles** (`text-micro`, `text-caption`, `text-small`, `text-body`, `text-title`, `text-heading`, `text-display`), each a pure `var(--text-scale-*)` reference. Name roles broadly by role (`title` covers h2/card/modal headings); a role used in one place should be a scoped Tier 3 token instead.
- **Tier 3 — usage** in markup and `.zd-content`. A genuinely component-specific size gets a scoped custom property (e.g. `--_card-amount`), never a widened Tier 2 role.

To add a size: Tier 1 value, then a Tier 2 role, then the role→scale entry in `FONT_ROLE_TO_SCALE` (`packages/zudo-doc/src/design-token-panel-config/index.ts`).

## Two-Tier Size Strategy

- **Semantic tokens** (e.g. `icon-sm`, used as `w-icon-sm h-icon-sm`) only when 2+ unrelated components share a size for the same role.
- **Arbitrary values** (`w-[1.575rem]`) for one-offs, layout dimensions and modal sizes, until the pattern recurs.
- No abstract numeric scale (`size-4`, `w-72`) — semantic names only.

## Z-index tokens

The semantic `--z-index-*` tiers ship from `@takazudo/zudo-doc/theme.css`. To customize one, override that token in the `:root` block at the bottom of `src/styles/global.css` (after the package imports).

## CSS & Components

- Content typography: major elements are package-owned components; everything else lives in `.zd-content` in `packages/zudo-doc/src/content.css`, the single source of truth — never re-inline it into any `global.css` (#2188). `global.css` keeps only `:root` tokens, feature styles and slots.
- No Tailwind imports and no `--color-*: initial` reset; CSS imports contain no engine directives.
- **Component-first:** use Wind utilities directly in markup; unsupported utility forms need explicit authored `zd-` rules.
- **Tight token strategy:** prefer existing spacing (`hsp-*`, `vsp-*`), typography and color tokens over arbitrary values (`text-[0.8rem]`) when a token is close enough.
