// Host route-context payload for the showcase's own pages (the custom home
// pages, through `_chrome.ts`) and for unit tests.
//
// Kept SEPARATE from `_chrome.ts` so tests can import the payload without the
// chrome host bindings, which pull in the build-time `#doc-history-meta`
// alias and island components that do not resolve under vitest.
//
// Docs come from the request's zfb content view, so this module exports the
// payload only. A test builds a context with
// `createRouteContext(routeContextPayload, { stableDocs })`.

import type { RouteContextPayload } from "@takazudo/zudo-doc/route-context";
import type { ColorScheme } from "@takazudo/zudo-doc/color-scheme-utils";
import { defaultColorSchemes as colorSchemes } from "@takazudo/zudo-doc/color-schemes-defaults";
import { settings } from "@/config/settings";
import { translations } from "@/config/i18n";
import { tagVocabulary } from "@/config/tag-vocabulary";

export const routeContextPayload: RouteContextPayload = {
  settings,
  translations,
  tagVocabulary,
  colorSchemes: colorSchemes as unknown as Record<string, ColorScheme>,
  // `null` here on purpose: the resolved theme-pack registry is produced by
  // the routes plugin's fs scan and only reachable through
  // `virtual:zudo-doc-route-context`, which this module must NOT import
  // (vitest cannot resolve virtual modules). `_chrome.ts` layers the real
  // registry over this payload for the pages that render `<head>`. See ADR
  // docs/adr/theme-packs.md Decision 2.
  themePackRegistry: null,
  assetManifest: null,
};
