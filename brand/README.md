# zudo-doc brand assets

This directory holds the official docs-site source files for the social card
and the matching favicon. Published files live under `public/`.

## Files

| File | Contents |
| --- | --- |
| `source/social-card.svg` | Approved 07-doc-grid 1200×630 path-only OGP source |
| `source/render-social-card.cjs` | Rasterizes the SVG to `public/img/social-card.png` |
| `../public/img/social-card.png` | 1200×630 opaque PNG used for `og:image` / `twitter:image` |
| `../public/favicon.svg` | `#111111`, or `#ffffff` under `prefers-color-scheme: dark` |
| `../public/favicon.ico` | `#111111` mark on white backing, frames 16/32/48 |
| `../public/favicon-16x16.png`, `favicon-32x32.png` | `#111111` mark on white backing, exact sizes |

The social-card SVG is self-contained: outlined wordmark, no fonts, no external
assets. Both site locales share the same PNG.

## Regenerating the social card

Normal docs builds use the committed PNG. To rebuild it, install the optional
render tools into a temporary directory and run the script from the repository
root:

```sh
social_tools="$(mktemp -d)"
npm install --prefix "$social_tools" --no-save --package-lock=false \
  @resvg/resvg-js@2.6.2 sharp@0.35.6
NODE_PATH="$social_tools/node_modules" node brand/source/render-social-card.cjs
```

The renderer rasterizes the SVG at 3600 px wide, removes the alpha channel,
resizes to 1200 px wide, and writes an opaque PNG.
