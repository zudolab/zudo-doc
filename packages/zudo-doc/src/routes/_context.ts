// routes/_context — thin route-context shim for the package-owned route
// entrypoints (epic Package-First Finale #2356, A1 #2361; ADR
// docs/adr/route-injection-seam.md, Decision 1).
//
// The reconstruction logic is the public, shared route-context builder
// (`@takazudo/zudo-doc/route-context`, CTX #2423). This module is the seam
// that:
//   1. imports the SERIALIZABLE payload from the virtual module
//      `virtual:zudo-doc-route-context` (resolved by the routes plugin), and
//   2. re-exports the payload-only bindings (settings and friends) the
//      entrypoints read without content.
//
// Everything that reads docs goes through the request's zfb `ContentView`
// (`ctx.content`): the entrypoints call `loadPage(ctx.content)` from
// `_chrome.tsx`, which returns the route context and chrome for that view's
// content revision. There is no module-level content state.

// Virtual module, resolved by the routes plugin at build via
// addVirtualModule("virtual:zudo-doc-route-context", …). Not present on disk;
// the package ships ambient typings for it (routes/_virtual.d.ts).
import { routeContext } from "virtual:zudo-doc-route-context";

import type { Settings } from "../settings.js";
import type { ColorScheme } from "../color-scheme-utils.js";
import type { ThemePackRegistry } from "../theme-packs-registry/index.js";
import type { AssetManifest } from "../route-context-payload/types.js";
import type { RouteContextPayload } from "../route-context/index.js";

export type { RouteContextPayload, TagInfo } from "../route-context/index.js";

/** The serializable route-context payload (from the virtual module). */
export const ctx = routeContext as unknown as RouteContextPayload;

export const settings: Settings = ctx.settings;
export const defaultLocale: string = settings.defaultLocale;
/** Host color-scheme palette map. `null` when not supplied — the chrome falls
 *  back to `DEFAULT_SCHEME` in that case. */
export const colorSchemes: Record<string, ColorScheme> | null = ctx.colorSchemes ?? null;
/** Resolved, enabled, ordered theme-pack registry. `null` when the routes
 *  plugin did not thread one (ADR `docs/adr/theme-packs.md`, Decision 2). */
export const themePackRegistry: ThemePackRegistry | null = ctx.themePackRegistry ?? null;
export const assetManifest: AssetManifest | null = ctx.assetManifest ?? null;
