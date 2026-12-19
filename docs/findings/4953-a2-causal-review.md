# A2 causal review — starter nav/footer epic (#4953, PR #4960)

Captured locally with `ZUDO_A2_CAPTURE_DIR` on the A2 subset of
`route-injection-build.slow.test.ts`: before = `3727076b` (main), after =
`bcf15d17` (PR head). Line-split `diff` of the normalized HTML; every hunk is
classified below. Nothing else changed.

| Page | Raw bytes | New sha256Html |
| --- | --- | --- |
| `404.html` | 57252 → 57799 | `b0ac556a…36ee89` |
| `docs/getting-started/index.html` | 69019 → 69564 | `ecd76405…bed3be96` |
| `docs/getting-started/coverage/index.html` | 80328 → 80878 | `8c4047dd…46a36f6a` |

Hunks (all three pages unless stated):

- `<body>` `min-h-screen antialiased` → `flex min-h-dvh flex-col antialiased` (#4955).
- `.zd-sidebar-content-wrapper` gains `flex grow flex-col` (#4955).
- Content row `flex min-h-[calc(100vh_-_3.5rem)] justify-center` → `flex grow justify-center` (#4955).
- 404 only: `min-h-[60vh]` → `zd-not-found` (#4955).
- Coverage only: desktop TOC `h-[calc(100vh_-_3.5rem)]` → `max-h-[calc(100dvh_-_3.5rem)]` (#4955).
- Inline nav-overflow script: `withCategoryIcon()` (4 occurrences) and the active-chevron selector `svg:not([data-zd-category-icon])` (#4954). The fixture sets no `categoryIcons`, so no icon markup is rendered.
- `data-zfb-build` → `c83b74913b90a833` (island source changes).
