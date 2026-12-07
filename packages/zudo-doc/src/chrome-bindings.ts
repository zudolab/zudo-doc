// chrome-bindings — `defineChromeBindings`, the compile-time-checked widening
// adapter for a host's `ChromeHostBindings` object (zudolab/zudo-doc#2694, part
// of #2674).
//
// ## Why this exists
//
// `ChromeHostBindings` (in `./factory-context`) types every host slot with the
// WIDE structural shapes the chrome's own call sites need to compile:
// `FactoryComponent = Component<Record<string, unknown>>`,
// `(...args: unknown[]) => unknown[]`, `Record<string, unknown>`. Those wide
// types make a plain assignment of a REAL host binding fail under
// `strictFunctionTypes`: a concrete `DocHistory` component is
// `(props: { slug: string; … }) => Child`, and by parameter contravariance a
// function requiring `{ slug }` is not assignable to one that will be called
// with an arbitrary `Record<string, unknown>`. The showcase absorbed that today
// with a wall of `as` / `as unknown as` casts (`src/chrome-bindings.tsx`) —
// which ALSO erases the one check that matters: whether each provided value
// actually accepts the props the chrome passes it (#2674).
//
// `defineChromeBindings` restores that check. Its input type declares, per slot,
// the EXACT call-side contract the package uses (sourced from the real chrome
// call sites — see each `*SlotProps` doc). A provided value must ACCEPT those
// props, so a component that REQUIRES a prop the chrome never passes is a
// COMPILE ERROR — the drift-detection goal of #2674. The unsafe widening to the
// structural `ChromeHostBindings` happens exactly ONCE, internally and audited
// (see the return statement), and runtime is pure pass-through.
//
// ## Placement (types-only import of factory-context)
//
// `factory-context` is TYPES-ONLY (enforced by `foundation-eval-graph.test.ts`).
// This runtime helper therefore does NOT live there — it lives here and imports
// the types with `import type`. Shipped as its own subpath
// `@takazudo/zudo-doc/chrome-bindings` (NOT folded into `./chrome`, which would
// drag the whole `createChrome` tree into hosts that only want the helper).

import type { Child, Component } from "@takazudo/zfb/zudo-react";
import type { BreadcrumbItem } from "./breadcrumb/index.js";
import type { DocPageNavNode } from "./doc-page-shell/index.js";
import type { HeadingItem } from "./toc/index.js";
import type { ChromeHostBindings } from "./factory-context/index.js";
import type { DocsBridge } from "./docs-corpus/index.js";
import type { HeaderRightComponentRegistry } from "./header/types.js";
import type { ResolvedDateFormats } from "./settings.js";

// ===========================================================================
// Per-slot CALL-SIDE prop/arg contracts.
//
// Each type below is the props/args object the PACKAGE actually constructs at
// the slot's real call site — the narrow contract the wide `ChromeHostBindings`
// slot type erases. A provided value's parameter must be a SUPERTYPE of this
// (i.e. it may read a subset, but must not REQUIRE anything not listed here).
// ===========================================================================

/**
 * Props the header passes to the `SearchWidget` slot — the 7 locale-aware
 * strings from `header-with-defaults`'s `<SearchWidget … />` render (via
 * `deriveSearchWidgetSlot`'s `SearchWidgetBound`, `chrome/derive.tsx`). NOTE
 * the package's own `SearchWidget` also takes `base`, but the chrome binds that
 * internally — a host-supplied widget is called with these 7 props ONLY, so
 * requiring `base` here would (correctly) be drift.
 */
export interface SearchWidgetSlotProps {
  placeholderText: string;
  shortcutHint: string;
  resultCountTemplate: string;
  searchLabel: string;
  searchUnavailableText: string;
  loadingIndexText: string;
  noResultsText: string;
}

/**
 * Props the chrome passes to the `BodyEndIslands` slot — matches
 * `BodyEndIslandsProps` (`doc-body-end-islands`); called as
 * `<BodyEndIslands basePath={…} />` in `home-page` / `doc-body-end`.
 */
export interface BodyEndIslandsSlotProps {
  basePath: string;
  aiChatBodyLabel?: string;
  /** Asset image pages force one ImageEnlarge mount independently of the site setting. */
  forceImageEnlarge?: boolean;
}

/**
 * Props the chrome passes to the `DocHistory` server boundary slot — matches
 * `DocHistoryProps` (`doc-history/index.tsx`) / `DocHistoryComponent`
 * (`doc-history-area`), rendered as
 * `<DocHistory slug=… locale=… basePath=… displayLocale=… dateFormats=… />`.
 */
export interface DocHistorySlotProps {
  /** Server-only fallback consumed by the boundary, never serialized as client props. */
  ssrFallback?: Child;
  slug: string;
  locale?: string;
  basePath?: string;
  /** Display locale for revision dates — NOT the storage-path `locale` (#4073). */
  displayLocale?: string;
  /** Per-role date patterns resolved for `displayLocale` at SSR (#4075). */
  dateFormats?: ResolvedDateFormats;
}

/**
 * Props the chrome passes to the `DesignTokenPanelBootstrap` slot — NONE. It is
 * a server boundary rendered with zero props behind the package settings gate.
 * Return a Fragment containing an Island with a statically imported client
 * target; do not pass the raw client component. The package owns the toggle
 * shim but does not add an Island around this boundary.
 * An empty object type (no index signature) so a
 * zero-prop or all-optional-prop component is accepted while a component that
 * REQUIRES any prop is drift.
 */
export type DesignTokenPanelBootstrapSlotProps = Record<never, never>;

/**
 * One footer tag entry the `loadTagsForLocale` result is read for —
 * `footer-with-defaults` maps over the array reading `{ tag, count }`. The
 * return contract is a `readonly` array of these (extra per-entry fields, e.g.
 * the `docs` on `collectTags`' `TagInfo`, are allowed — a supertype element).
 */
export interface FooterTagEntry {
  tag: string;
  count: number;
}

/**
 * Props the chrome passes to each `frontmatterRenderers[key]` renderer —
 * mirrors `FrontmatterCellRendererProps` at the real call site
 * (`metainfo/frontmatter-preview.tsx`: `rendererFn({ value, entryKey, data,
 * locale })`). A provided renderer's parameter must be a SUPERTYPE of this (it
 * may read a subset), so a renderer REQUIRING a prop the chrome never passes is
 * a compile error — the #2674 drift check this slot would otherwise erase.
 */
export interface FrontmatterRendererSlotProps {
  value: NonNullable<unknown>;
  entryKey: string;
  data: Record<string, unknown>;
  locale?: string;
}

/**
 * Props supplied at every package `Header` replacement call site. `lang` is
 * always present; the remaining fields are route-specific.
 */
export interface HeaderSlotProps {
  lang: string;
  currentPath?: string;
  currentVersion?: string;
  currentSlug?: string;
  navSection?: string;
  /** Omit the mobile sidebar toggle and its drawer landmark. */
  hideSidebarToggle?: boolean;
}

/** Props supplied at every package `Footer` replacement call site. */
export interface FooterSlotProps {
  lang: string;
}

/**
 * Props supplied to the doc-route `Sidebar` replacement. Properties whose
 * values may be absent remain present with `undefined`, matching the real JSX
 * call site.
 */
export interface SidebarSlotProps {
  currentSlug: string;
  lang: string;
  navSection: string | undefined;
  currentVersion: string | undefined;
  currentPath: string;
}

/** Props supplied to the desktop `Toc` replacement. */
export interface TocSlotProps {
  headings: readonly HeadingItem[];
  title: string;
}

/**
 * Props supplied to `Breadcrumb` replacements. All package call sites provide
 * pre-built items; doc routes additionally provide the optional right slot.
 */
export interface BreadcrumbSlotProps {
  items: BreadcrumbItem[];
  rightSlot?: Child;
}

/** Props supplied to the doc-route `DocPager` replacement. */
export interface DocPagerSlotProps {
  prev: DocPageNavNode | null;
  next: DocPageNavNode | null;
  locale: string;
  /** Page that owns the pager. Optional for replacements that ignore it. */
  currentSlug?: string;
}

// ===========================================================================
// ChromeBindingsInput — the compile-time-checked input surface.
//
// Every `ChromeHostBindings` slot appears here, optional, typed
// to its call-side contract above. Component slots are `(props: Expected) =>
// unknown` (accept the chrome's props, return anything renderable). Function
// slots carry their real param + return contract. Data/record slots use the
// LOOSE shapes the chrome treats them as — and deliberately do NOT force a
// `Record`-shaped object on `sidebarsConfig` (a concrete interface-typed
// sidebars object has no index signature; requiring one is the exact cast the
// showcase needs today). The two arg-object RENDERER slots
// (`docContentHeaderExtras` / `homeExtras`) reuse the `ChromeHostBindings`
// types verbatim — those are already call-side-precise there (not widened to
// `FactoryComponent`), so they need no narrowing and carry no widening friction.
// ===========================================================================

/**
 * The compile-time-checked input for {@link defineChromeBindings}. See the
 * module header for the drift-detection rationale.
 */
export interface ChromeBindingsInput {
  /** Primary header replacement — see {@link HeaderSlotProps}. */
  Header?: Component<HeaderSlotProps>;
  /** Primary footer replacement — see {@link FooterSlotProps}. */
  Footer?: Component<FooterSlotProps>;
  /** Primary doc-sidebar replacement — see {@link SidebarSlotProps}. */
  Sidebar?: Component<SidebarSlotProps>;
  /** Primary desktop TOC replacement — see {@link TocSlotProps}. */
  Toc?: Component<TocSlotProps>;
  /** Primary breadcrumb replacement — see {@link BreadcrumbSlotProps}. */
  Breadcrumb?: Component<BreadcrumbSlotProps>;
  /** Primary previous/next pager replacement — see {@link DocPagerSlotProps}. */
  DocPager?: Component<DocPagerSlotProps>;
  /** Header search widget — see {@link SearchWidgetSlotProps}. */
  SearchWidget?: Component<SearchWidgetSlotProps>;
  /**
   * Named header-right renderers. Values are callable-only and receive the
   * exact `HeaderRightComponentProps` used by the header renderer.
   */
  headerRightComponents?: HeaderRightComponentRegistry;
  /** Body-end bootstrap islands — see {@link BodyEndIslandsSlotProps}. */
  BodyEndIslands?: Component<BodyEndIslandsSlotProps>;
  /** Fixed-target DocHistory server boundary — see {@link DocHistorySlotProps}. */
  DocHistory?: Component<DocHistorySlotProps>;
  /** Server boundary for the design-token-panel bootstrap — see {@link DesignTokenPanelBootstrapSlotProps}. */
  DesignTokenPanelBootstrap?: Component<DesignTokenPanelBootstrapSlotProps>;
  /**
   * Per-page git-history meta manifest (data slot). Read as
   * `Record<string, DocHistoryMetaEntry>` inside `doc-metainfo-area` /
   * `doc-history-area`; the loose `Record<string, unknown>` is the boundary shape.
   */
  docHistoryMeta?: Record<string, unknown>;
  /**
   * Sidebar section config (opaque data blob — the chrome casts it to `never`
   * before handing it to `buildSidebarForSection`). Typed `object` NOT
   * `Record<string, unknown>` on purpose: a concrete interface-typed sidebars
   * object (no index signature) must be accepted WITHOUT a cast.
   */
  sidebarsConfig?: object;
  /** Footer tag vocabulary (data slot); read structurally by `footer-with-defaults`. */
  tagVocabulary?: readonly unknown[];
  /**
   * Frontmatter preview renderers keyed by field (renderer record). Each value
   * must be callable with {@link FrontmatterRendererSlotProps} (the fixed
   * package call-side contract), so a non-function or a renderer requiring an
   * unpassed prop is a compile error. Narrow-props renderers still work
   * (parameter contravariance). Unlike `mdxExtras`, this slot has a fixed call
   * site, so it carries the real contract rather than a loose `Record`.
   */
  frontmatterRenderers?: Record<
    string,
    Component<FrontmatterRendererSlotProps>
  >;
  /**
   * MDX content-component overrides (heterogeneous component registry). There
   * is no package call-side contract: each component's props are authored at
   * its MDX call site, so any parameter shape is accepted — including required
   * typed props such as `(props: { html: string }) => Child` (#4530) and the
   * showcase's `MdxStub = (_props: unknown) => null`. `Component<never>` still
   * requires every entry to be a component returning a `Child`.
   */
  mdxExtras?: Record<string, Component<never>>;
  /**
   * Frontmatter preview entry builder. `doc-content-header` calls it with the
   * page `data` (`Record<string, unknown>`) and spreads the result into
   * `<FrontmatterPreview entries={…} />`, which destructures each entry as
   * `[key, value]` — so the return must be an array of `[string, unknown]`
   * tuples, not merely an array.
   */
  buildFrontmatterPreviewEntries?: (
    data: Record<string, unknown>,
  ) => readonly (readonly [string, unknown])[];
  /**
   * Footer tag-list loader. `footer-with-defaults` calls it with the locale and
   * the page's docs bridge (identity-stable, draft-filtered entries per
   * collection, from the request's content view) and maps the result reading
   * `{ tag, count }` — see {@link FooterTagEntry}. A wrong return type (e.g. a
   * non-array) is a compile error.
   */
  loadTagsForLocale?: (lang: string, stableDocs: DocsBridge) => readonly FooterTagEntry[];
  /**
   * Extra content rendered inside the doc content header. An arg-object
   * RENDERER — the `ChromeHostBindings` type is already call-side-precise, so
   * reuse it verbatim (no widening friction).
   */
  docContentHeaderExtras?: ChromeHostBindings["docContentHeaderExtras"];
  /**
   * Extra content rendered in the home hero. An arg-object RENDERER — reuse the
   * already call-side-precise `ChromeHostBindings` type verbatim.
   */
  homeExtras?: ChromeHostBindings["homeExtras"];
  /**
   * Bindings derived from one content revision's route context. Return the
   * result of `defineChromeBindings(...)` so each slot is checked.
   */
  routeBindings?: ChromeHostBindings["routeBindings"];
}

/**
 * Reject unknown slot names. Generic inference (below) turns OFF the
 * excess-property check that a plain `input: ChromeBindingsInput` parameter
 * would get for an object literal, so re-impose it explicitly: any key of `T`
 * that is NOT a `ChromeBindingsInput` slot is mapped to `never`, making a real
 * value for it fail to assign.
 */
type NoExtraKeys<T> = ChromeBindingsInput &
  Record<Exclude<keyof T, keyof ChromeBindingsInput>, never>;

/**
 * Widen a compile-time-checked host bindings object to `ChromeHostBindings`.
 *
 * The generic `T` captures the caller's exact object so {@link NoExtraKeys}
 * can reject unknown slot names; `T extends ChromeBindingsInput` enforces every
 * slot's per-call-site contract (a component requiring a prop the chrome never
 * passes, or a function slot with an incompatible return type, is a COMPILE
 * ERROR). Runtime behaviour is pure PASS-THROUGH — the returned object IS the
 * input.
 */
export function defineChromeBindings<T extends ChromeBindingsInput>(
  input: T & NoExtraKeys<T>,
): ChromeHostBindings {
  // The SINGLE, audited widening cast. It is SOUND because `ChromeBindingsInput`
  // has already proven each provided value ACCEPTS the props the chrome passes
  // it: every component slot's parameter is a supertype of the exact
  // `*SlotProps` the call site constructs. `ChromeHostBindings` merely re-types
  // those same values with the WIDE structural shapes (`FactoryComponent`,
  // `(...args: unknown[]) => unknown[]`, `Record<string, unknown>`) its own call
  // sites need — a claim strictly weaker than what we verified, but not
  // directly assignable under `strictFunctionTypes` (parameter contravariance).
  // Since the chrome only ever invokes each value with the `*SlotProps` we
  // checked against, no widened call can reach a prop the value did not accept,
  // so bridging the structural gap through `unknown` here introduces no runtime
  // risk. `mdxExtras` is the one registry without a chrome call-side contract:
  // its props come from the MDX author's call site, which is where they belong. Do NOT weaken any input slot type to avoid this cast (that would
  // re-erase the #2674 check); do NOT scatter more casts — this is the only one.
  return input as unknown as ChromeHostBindings;
}
