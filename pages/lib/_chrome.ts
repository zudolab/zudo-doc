// Chrome loader for the showcase's KEPT custom home pages (pages/index.tsx,
// pages/[locale]/index.tsx — collision-precedence overrides of the
// package-injected `/` and `/[locale]` routes, #2653 Decision 4).
//
// The real host bindings live in `src/chrome-bindings.tsx` and arrive through
// the same `virtual:zudo-doc-chrome-bindings` channel the doc-route stubs use,
// so the home pages and the doc pages resolve the SAME bindings.
//
// `_route-context.ts` threads `themePackRegistry: null` because it must stay
// importable from vitest (no virtual modules). The home pages render
// `<head>`, so they need the REAL resolved registry, or a hard reload of `/`
// would drop the visitor's selected theme pack. This build-time-only module
// layers the routes plugin's resolved values over the test-safe payload.
// ADR docs/adr/theme-packs.md Decision 2.

import { routeContextPayload } from "./_route-context";
import { routeContext as virtualRouteContext } from "virtual:zudo-doc-route-context";
import { createChromeLoader } from "@takazudo/zudo-doc/chrome";
import type { RouteContextPayload } from "@takazudo/zudo-doc/factory-context";
import { chromeBindings } from "virtual:zudo-doc-chrome-bindings";

const resolved = virtualRouteContext as unknown as RouteContextPayload;

/** Route context + chrome for a request's content view. */
export const loadPage = createChromeLoader(
  {
    ...routeContextPayload,
    themePackRegistry: resolved.themePackRegistry ?? null,
    assetManifest: resolved.assetManifest ?? null,
    homeIntros: resolved.homeIntros ?? {},
    ...(resolved.categoryIcons ? { categoryIcons: resolved.categoryIcons } : {}),
  },
  chromeBindings,
);
