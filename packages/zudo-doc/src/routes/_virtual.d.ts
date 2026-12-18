// Ambient typing for the route-context virtual module emitted by the routes
// plugin (`addVirtualModule("virtual:zudo-doc-route-context", …)`). The module
// has no on-disk source — it is materialised at build by the zfb plugin runtime
// — so this declaration gives the package route entrypoints a typed import.
//
// The payload is SERIALIZABLE DATA ONLY (ADR Decision 1): `settings`,
// `translations`, `tagVocabulary`, `colorSchemes`. `_context.ts` narrows it
// to the concrete `RouteContextPayload` at the seam. The route-only loader
// also carries prepared homepage introductions in `homeIntros`.
//
// Source of truth for package route types and the generated host-facing
// virtual-modules.d.ts. copy-virtual-modules.mjs rewrites parent-relative
// type imports to public package subpaths for the consumer's node_modules.
declare module "virtual:zudo-doc-route-context" {
  export const routeContext: {
    settings: unknown;
    translations: Record<string, Record<string, string>>;
    tagVocabulary: ReadonlyArray<Record<string, unknown>>;
    /** Host color-scheme palette map. `null` when the caller did not pass
     *  `colorSchemes` to `zudoDocPreset` — `_chrome.tsx` falls back to
     *  `DEFAULT_SCHEME` in that case. */
    colorSchemes: Record<string, unknown> | null;
    /** Resolved, enabled, ordered theme-pack registry (ADR
     *  `docs/adr/theme-packs.md`, Decision 2). `null` when the routes plugin
     *  did not thread one. */
    themePackRegistry: Array<Record<string, unknown>> | null;
    assetManifest: import("../route-context-payload/types.js").AssetManifest | null;
    categoryIcons?: import("../category-icons/index.js").PreparedCategoryIcons;
    homeIntros: import("../home-intro/types.js").PreparedHomeIntros;
  };
}

declare module "virtual:zudo-doc-asset-bodies" {
  const records: Record<string, unknown>;
  export default records;
}

// Ambient typing for the chrome-bindings virtual module emitted by the routes
// plugin (`addVirtualModule("virtual:zudo-doc-chrome-bindings", …)`, #2501).
// No on-disk source — materialised at build, either as a re-export of the
// host's `settings.chromeBindingsModule` file or as an empty-object fallback
// when the setting is absent. See `plugins/routes.ts` and
// `docs/adr/route-injection-seam.md` ("Host-callables channel —
// chromeBindingsModule").
//
// Typed via an INLINE `import(...)` type (not a top-level import, which would
// break this file's ambient module declarations) — see the package's
// factory-context module (`src/factory-context/index.ts`) for the
// `ChromeHostBindings` shape.
declare module "virtual:zudo-doc-chrome-bindings" {
  export const chromeBindings: import("../factory-context/index.js").ChromeHostBindings;
}

// Ambient typing for the design-token-panel-config virtual module emitted by
// the routes plugin (`addVirtualModule("virtual:zudo-doc-design-token-panel-config",
// …)`, #2658). No on-disk source — materialised at build, either as a
// re-export of the host's `settings.designTokenPanelConfigModule` file or as
// a re-export of the package default (`@takazudo/zudo-doc/design-token-panel-config`)
// when the setting is absent. Since #3396 its SOLE importer is the
// routes-only wrapper `./_design-token-panel-bootstrap.tsx` — the generic
// `design-token-panel-bootstrap.tsx` binds the package default directly, so
// `@takazudo/zudo-doc/chrome` bundles without the routes plugin. See
// `plugins/routes.ts` and that bootstrap module for the full contract.
//
// Typed via an inline `import(...)` type (not a top-level import, for the
// same ambient-module-declaration reason as `chromeBindings` above) — see
// `@takazudo/zdtp`'s `PanelConfig`.
//
// `@takazudo/zdtp` is an OPTIONAL peer, and this file ships to every host as
// `virtual-modules.d.ts`. The `@ts-ignore` lets a strict host without zdtp
// (`skipLibCheck: false`) type-check it; the builder then reads as `any`. With
// zdtp installed the type stays exactly `PanelConfig` (#4938). It must be
// `@ts-ignore`, not `@ts-expect-error`, which would fail whenever zdtp IS installed.
declare module "virtual:zudo-doc-design-token-panel-config" {
  export const buildDesignTokenPanelConfig: (
    mode: "light" | "dark",
    // @ts-ignore -- optional peer; see above
  ) => import("@takazudo/zdtp").PanelConfig;
}
