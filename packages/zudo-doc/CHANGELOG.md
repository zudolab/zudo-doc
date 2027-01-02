# Changelog

All notable changes to `@takazudo/zudo-doc` are documented in this file.

The format is based on Keep a Changelog, and release notes are generated from the changelog MDX pages.

## [Unreleased]

No unreleased changes yet.

## [19.4.0] - 2027-01-01

### Features

- Use `clientRouterFallback` to choose how the router navigates in browsers without the View Transitions API. Omitting it preserves the existing `"animate"` behavior. [#5012](https://github.com/zudolab/zudo-doc/issues/5012)

### Bug Fixes

- Package-owned 404 pages now use the configured language for the title, message and home link. On multilingual sites, switching languages opens the corresponding error page even when the original URL is missing. [#5004](https://github.com/zudolab/zudo-doc/issues/5004)

## [19.3.3] - 2026-12-30

### Bug Fixes

- Site tree navigation now uses native lists inside the navigation landmark. Removing the redundant `role="list"` attribute from each `<ul>` fixes `no-redundant-role` errors in HTML validation (#5009).

## [19.3.2] - 2026-12-30

### Bug Fixes

- Encode document path segments consistently so links to reserved characters and Japanese filenames work across navigation and search.
- Avoid misleading missing-route warnings when host-owned documents are served by existing or dynamic routes.
- Improve the contrast of highlighted comments in the Foundry light theme.

### Other Changes

- Update the default browser Mermaid module to 12.4.1 with KaTeX 0.18.10 while retaining classic rendering and custom module URL support.
- The minimum supported ZFB version is now 10.2.1. Update `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` together.

## [19.3.1] - 2026-12-26

### Other Changes

- Update `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` together. Their minimum supported version is now 10.2.0. ZFB 10.2.0 fails the build on previously warned page, frontmatter, island, and MDX cases.
- The workspace pins `@takazudo/zdtp` at 0.12.0. Its optional peer is now `^0.11.0 || ^0.12.0`, which admits 0.12.0 and keeps 0.11.x.
- Pin `@takazudo/zudo-icons` at 0.2.0.
- The optional `diff` peer now also admits `^10.0.0`. Compare view still calls `diffLines` and reads `added`, `removed`, and `value`.

## [19.3.0]

Release date: 2026-12-24

### Features

- `zudo-doc --version` (`-v`) prints the package version, and `zudo-doc help` prints the usage. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))
- `zfb build` and `zfb dev` warn when `docsDir` or a locale `dir` does not exist or contains no `.md` or `.mdx` files. The build still succeeds. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))

### Bug Fixes

- `zudo-doc theme`, `zudo-doc check`, `zudo-doc sources` and `zudo-doc eject` without an action print that group's usage and exit with status 1, instead of "Unknown subcommand" or `Unknown "theme" action "undefined"`. `zudo-doc <group> --help` prints the group usage. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))

## [19.2.0] - 2026-12-23

### Features

- Japanese sites now get Japanese text for admonition titles without their own title, the sidebar filter, tree expand and collapse buttons, the sidebar, table-of-contents and width handles, the mobile drawer button, code-block buttons, and heading anchors. Projects can override the new keys through `translations`; see Navigation and code-block controls. ([#4950](https://github.com/zudolab/zudo-doc/issues/4950))
- `Breadcrumb` accepts optional `labels` (`nav`, `home`), and package call sites pass them to replacements through `BreadcrumbSlotProps`.
- `@takazudo/zudo-doc/footer-clearance` exports `keepAboveFooter(selector)`, which the package's fixed handles use.

### Bug Fixes

- The mobile drawer shows the page tree on doc pages that belong to no `headerNav` category, as the desktop sidebar does. It used to show only the main menu there. ([#4927](https://github.com/zudolab/zudo-doc/issues/4927))
- The breadcrumb home icon link has an accessible name. ([#4950](https://github.com/zudolab/zudo-doc/issues/4950))
- Keyboard focus on a heading anchor is visible: the heading shows the focus ring, because the anchor itself has no width. ([#4950](https://github.com/zudolab/zudo-doc/issues/4950))
- The drawer main menu button that returns to the page tree says so, instead of "Back to main menu". ([#4950](https://github.com/zudolab/zudo-doc/issues/4950))
- Sidebar collapse buttons have a right border. A long site name in the home hero shrinks on narrow phones so that a word such as "Documentation" stays whole. ([#4950](https://github.com/zudolab/zudo-doc/issues/4950))
- The fixed sidebar and table-of-contents handles stay above the footer instead of crossing its top border. ([#4961](https://github.com/zudolab/zudo-doc/issues/4961))
- The published npm metadata includes `gitHead`. ([#4910](https://github.com/zudolab/zudo-doc/issues/4910))

## [19.1.4] - 2026-12-23

### Other Changes

- Update `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` together. Their minimum supported version is now 10.1.0. ZFB 10.1.0 accepts the HTML `enterkeyhint` attribute in zudo-react, and `zfb build` finds `@takazudo/zfb-runtime` when an npm workspace hoists it to an ancestor `node_modules`.
- The workspace pins `@takazudo/zdtp` at 0.11.5. Its optional peer stays `^0.11.0`, which admits 0.11.5.
- Raise the `@inquirer/prompts` dependency floor to `^10.0.2`.

## [19.1.3] - 2026-12-21

### Other Changes

- The workspace pins `@takazudo/zdtp` at 0.11.4. Its optional peer stays `^0.11.0`, which admits 0.11.4. zdtp 0.11.4 updates its own toolchain and docs host and does not change the package API. Its optional `@takazudo/zfb` peer stays `^9.0.1 || ^10.0.0`.

## [19.1.2] - 2026-12-21

### Other Changes

- Raise the `@babel/parser` dependency floor to `^8.1.9` and the `@inquirer/prompts` floor to `^10.0.1`.

## [19.1.1] - 2026-12-20

### Other Changes

- Raise the `tsx` dependency floor to `^4.23.16` and the `typescript` floor to `^7.1.2`.

## [19.1.0] - 2026-12-20

### Features

- Set `loading="manual"` on `HtmlPreview` or set `htmlPreview.loading` to `"manual"` site-wide to let readers inspect source before choosing **Run**. **Stop** removes the iframe. Running again starts fresh. Explicit per-preview settings win, and eager loading remains the default ([#4971](https://github.com/zudolab/zudo-doc/issues/4971)).

### Other Changes

- Update `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` together. Their minimum supported version is now 10.0.1.

## [19.0.1] - 2026-12-20

### Bug Fixes

- The published Wind manifest (`@takazudo/zudo-doc/wind.json`) no longer lists `container`. zudo-doc never used that class; the candidate came from an unrelated string value, and it made every host build emit Wind's unlayered `.container` width rules, which overrode a host's own `.container`. Hosts that set `wind.authoredClasses: { container: true }` only to suppress this can drop that setting ([#4968](https://github.com/zudolab/zudo-doc/issues/4968)).

## [19.0.0] - 2026-12-19

### Breaking Changes

- The peer floors for `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` move from `^9.2.0` to `^10.0.0`. ZFB 9.x is unsupported. Upgrade the ZFB family to 10.0.0 with this package.
- The optional `@takazudo/zudo-doc-history-server` peer floor is raised to `^19.0.0` for this major release.
- ZFB 10.0.0 writes static output under decoded UTF-8 paths. Route URLs, `route_key`, and generated links keep the canonical percent-encoded form. Rebuild after upgrading, and drop host rules that rewrote requests to encoded on-disk names. Static page filenames containing `?` are rejected. Static page filenames with a leading `:` or any `*` are rejected as route syntax.

### Other Changes

- The workspace pins `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` at 10.0.0. `@takazudo/zfb-runtime@10.0.0` requires `@takazudo/zfb` 10.0.0 exactly.
- The workspace pins `@takazudo/zdtp` at 0.11.3. Its optional peer stays `^0.11.0`, which admits 0.11.3. zdtp 0.11.3 widens its own `@takazudo/zfb` peer from `^9.0.1` to `^9.0.1 || ^10.0.0` and does not change the package API.
- `@takazudo/zudo-icons` moves from 0.1.0 to 0.1.1.
- The workspace pins `@takazudo/mdx-formatter` at 1.3.2.

## [18.0.0] - 2026-12-19

### Breaking Changes

- The optional `@takazudo/zudo-doc-history-server` peer floor is raised to `^18.0.0` for this major release.
- The generated logo mark (`logo: "auto"`), the `zudo-doc eject logo` output and the automatic favicon (`favicon: "auto"`) now draw their glyph from Zudo Icons (the rounded family of `@takazudo/zudo-icons`) instead of eight hand-drawn glyphs. The glyph is one of 16 fixed subjects (`book-open`, `bookmark`, `braces`, `circuit`, `code`, `compass`, `components`, `cube`, `file-text`, `globe`, `layers`, `lightbulb`, `message`, `rocket`, `terminal`, `tree`), still chosen deterministically from `siteName`. An existing site's automatic mark can change subject and appearance after the upgrade; there is no compatibility mode. To keep the current mark, run `zudo-doc eject logo` on your current version **before** upgrading: it writes `public/img/logo.svg` and pins `logo` to it. The automatic favicon follows the same subject; to keep the old favicon, ship a real favicon file and point `favicon` at it. Ejected logos, custom `logo` paths, `logo: false`, `home.image` and explicit favicon settings are unaffected ([#4958](https://github.com/zudolab/zudo-doc/issues/4958)).

### Features

- `categoryIcons.headerNav` (default `false`) also draws a 16px category icon before a header navigation label. An entry resolves its icon only through its own `categoryMatch`, so flat links, dropdown parents, dropdown children and overflow menu rows show an icon only when that slug is a mapped top-level category. Unmapped and `"!"` entries stay text only, a dropdown parent never borrows a child's icon, and chevrons are unchanged. With the option off, the header markup is unchanged. See Header navigation icons ([#4954](https://github.com/zudolab/zudo-doc/issues/4954)).
- With `categoryIcons` on, the main menu of the mobile sidebar drawer and the desktop sidebar's main menu show the mapped icon for top-level entries whose own `categoryMatch` is mapped, independent of `headerNav`. Dropdown children keep their chevrons ([#4949](https://github.com/zudolab/zudo-doc/issues/4949)).

### Bug Fixes

- Short doc pages no longer scroll by the footer's height: the footer now sits at the bottom of the viewport when the content is shorter than the window, and follows the content on longer pages. The sticky desktop table of contents uses a maximum height with its own scrolling instead of a fixed viewport height, and the 404 body fills the content area instead of a fixed `60vh` ([#4955](https://github.com/zudolab/zudo-doc/issues/4955)).

### Other Changes

- The inline nav-overflow script changed to carry header category icons into overflow menu rows. Sites whose Content Security Policy pins that script by hash must update the hash ([#4954](https://github.com/zudolab/zudo-doc/issues/4954)).

## [17.1.1] - 2026-12-19

### Bug Fixes

- Videos and audio now play after a dynamic page transition. The client router builds the next page in a detached document. A `<video>` or `<audio>` element created there ended with no source and did not retry when it was moved into the page, so the asset viewer's video could not play until a reload. After each swap, zudo-doc reloads every media element left without a source (#4933).
- The published category-icon declarations no longer import `@takazudo/zudo-icons`. They carry a generated copy of its icon types, so a pnpm consumer that type-checks the package declarations with `skipLibCheck: false` no longer fails with `TS2307: Cannot find module '@takazudo/zudo-icons/validate'`. Runtime validation still uses `@takazudo/zudo-icons`. A test keeps the copy equal to the installed `@takazudo/zudo-icons`, and a packed-consumer check type-checks the declarations under TypeScript 6 and 7 ([#4934](https://github.com/zudolab/zudo-doc/issues/4934)).
- `virtual-modules.d.ts` no longer requires the optional `@takazudo/zdtp` peer to type-check. A strict consumer without zdtp no longer fails with `TS2307: Cannot find module '@takazudo/zdtp'`. With zdtp installed, the design-token-panel builder keeps its exact `PanelConfig` type ([#4938](https://github.com/zudolab/zudo-doc/issues/4938)).

## [17.1.0] - 2026-12-18

### Features

- New `categoryIcons` setting replaces the double chevron on selected top-level categories with artwork from `@takazudo/zudo-icons` 0.1.0, now a dependency. Set `style` to one of `fine-line`, `rounded`, `chisel`, `solid`, `duotone`, `folded`, `pixel`, `reverse`, `copper` or `prism`, and map canonical top-level category slugs to subject IDs in `bySlug`. The home category grid, MDX ``, and linked root rows in the desktop and mobile sidebars (including note-tray roots) share one style. The default is `false`: omitting the option, `false`, or an empty map keep the chevrons and emit no category artwork. Unassigned categories and secondary links keep their chevrons. Unknown styles, unknown subject IDs and nested slugs fail configuration validation. The build emits one shared SVG per required subject.
- New `@takazudo/zudo-doc/category-icons` export provides `categoryIconLookup` and `projectCategoryIcons` for custom hosts. Route context exposes `resolveCategoryIcons`, and `toSidebarClientData` accepts the lookup as its third argument.

### Other Changes

- The workspace pins `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` at 9.2.0. The peer floors for `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` are `^9.2.0`, the caret of that exact pin. `@takazudo/zfb-runtime@9.2.0` requires `@takazudo/zfb` 9.2.0 exactly. `@takazudo/zdtp` stays at 0.11.2. Its optional peer stays `^0.11.0`.
- ZFB 9.2.0 is a bug-fix release. `zfb dev` serves `public/` directory indexes, public HTML verbatim and top-level error pages at their output paths. The build applies the base prefix to resource URLs, keeps the space between inline elements when minifying, and derives heading slugs from the rendered heading text. `@takazudo/zfb-runtime` fixes client-router history and fragment navigation and activates link prefetch from the ClientRouter shim. `@takazudo/zfb-adapter-cloudflare` has no package-specific changes. The four md-wasm WASM digests change because the artifacts embed the release version. The release-contract suite checks the published manifest.
- The optional `@modelcontextprotocol/sdk` peer for the MCP route is exactly 1.32.3. Projects that enable the MCP server update the SDK to 1.32.3.

## [17.0.2] - 2026-12-16

### Other Changes

- The workspace pins `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` at 9.1.0. The peer floors for `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` are `^9.1.0`, the caret of that exact pin. `@takazudo/zfb-runtime@9.1.0` requires `@takazudo/zfb` 9.1.0 exactly.
- The workspace pins `@takazudo/zdtp` at 0.11.2. Its optional peer stays `^0.11.0`, which admits 0.11.2. zdtp 0.11.2 keeps its own `@takazudo/zfb` peer at `^9.0.1` and does not change the package API.
- ZFB 9.1.0 adds zudo-wind utilities: gradient masks, language revision 15, rings, animation, gradients, filters, responsive containers, and theme tokens for animations, blurs, drop shadows, and keyframes. Conflicting wind defaults are rejected. `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` have no package-specific API changes. The published md-wasm WASM artifact manifest is checked by the release-contract suite.
- Node.js 26.15.0 is the minimum. `engines.node` is `>=26.15.0`. CI verifies Node.js 26.15.0.

## [17.0.1] - 2026-12-14

### Bug Fixes

- `zudo-doc eject` now preserves import examples in comments, strings and JSX. It recognizes static imports and re-exports even with intervening comments. If `.zudo-doc.json` is unreadable or invalid, the CLI stops before copying or editing files. Repair the file and retry.

### Other Changes

- The workspace pins `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` at 9.0.3. The peer floors for `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` are `^9.0.3`, the caret of that exact pin. `@takazudo/zfb-runtime@9.0.3` requires `@takazudo/zfb` 9.0.3 exactly. The workspace pins `@takazudo/zdtp` at 0.11.1. Its optional peer stays `^0.11.0`, which admits 0.11.1. zdtp 0.11.1 keeps its own `@takazudo/zfb` peer at `^9.0.1` and does not change the package API.
- ZFB 9.0.2 makes `getCloudflareContext()` throw outside a Cloudflare Worker request, including `zfb dev` and build-time rendering. Read the incoming request from the page's `ctx.request`. The AI catalog and MCP server card routes do that. The MCP route and the host AI chat route still call `getCloudflareContext()` for Worker bindings (`env`, `waitUntil`). The chat demo reply uses `ctx.request` and does not call `getCloudflareContext()` while demo mode is on.
- ZFB 9.0.3 makes Cloudflare Build Output packaging accept a project root reached through a symlink. `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` have no other package-specific API changes. The published md-wasm WASM artifact manifest is checked by the release-contract suite.

## [17.0.0] - 2026-12-12

### Breaking Changes

- The optional `@takazudo/zudo-doc-history-server` peer floor is raised to `^17.0.0` for this major release.
- The optional `@takazudo/zdtp` peer now requires `^0.11.0` (zdtp 0.11.0 is the first release whose own `@takazudo/zfb` peer accepts ZFB 9). Hosts that enable the design token panel must install `@takazudo/zdtp` 0.11.0 or later.
- The `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` peers now require `^9.0.1`; ZFB 8.x is no longer supported. ZFB 9.0.0 was not fully published to npm, so 9.0.1 is the first usable 9.x release. ZFB 9's breaking change is in adapter-mode `zfb preview`: with `@takazudo/zfb-adapter-cloudflare` it no longer runs `wrangler dev`. It serves the packaged Cloudflare Build Output in `.cloudflare/output/v1/` through Workerd. That needs a `cloudflare.config.ts` (convert an old Wrangler config with `pnpm exec cf migrate`) and `zfb-adapter-cloudflare package --mode preview` after `zfb build`. The Wrangler minimum-version check and `ZFB_SKIP_WRANGLER_VERSION_CHECK` are gone. A static site without the adapter previews as before. 9.0.1 also makes `zfb dev` refresh pages when the root `mdx-components.tsx` map changes and pick up files newly created in watched directories. See the read-only MCP server guide for the adapter preview setup.
- The public `@takazudo/zudo-doc/routes-src/*` imports and physical `routes-src/` files are removed without a deprecation period (#4837). This affects consumers importing route TSX or helpers directly, for example `@takazudo/zudo-doc/routes-src/docs-slug.tsx`. Use the corresponding existing public route export when available, for example `@takazudo/zudo-doc/routes/docs-slug` (no `.tsx`); helpers without a declared export have no supported replacement. Do not import private `dist/` paths. Sites using normal package-owned route injection through `zudoDoc()` need no migration. User-defined routes still take priority. This requires a major release; versioning and publication are separate work.

### Bug Fixes

- `getDocPageStaticProps` accepts the `DocRouteProps` value a doc route's `paths()` returns, for both the entry and auto-index variants. An alias route can call `getDocPageStaticProps({ content, props: item.props }, settings)` with no cast. A zfb `StaticPropsContext` still typechecks. Entry preparation, TOC heading selection, and the empty auto-index props shape are unchanged. (#4875)
- Optional peers `katex`, `diff`, and `@takazudo/zdtp` stay off the default bundle graph when the matching feature is off, including a consumer config that ends in `plugins: []` (#4877, #4882). The always-bundled graph imports disabled gates (`katex-loader-gate`, `diff-loader-gate`, `zdtp-loader-gate`). `zudoDoc()` registers the matching loader plugin only when the feature is on, and that plugin swaps the gate for the real loader. A host's own import of those packages is left alone. Clearing the plugin list while a feature is on keeps the disabled gate; keep that one loader plugin to opt in. `katex` is included because `MathBlock` is always on the MDX graph. If the feature stays on and the loader plugin is missing, a `MathBlock` page fails the build, Compare throws when opened, and a host-mounted panel throws on activation. Each message names the dropped plugin and `plugins: []`, including when the peer is already installed. The public `@takazudo/zudo-doc/math-block` entry still loads `katex` directly.

### Search

- The search widget accepts `disableBuiltInShortcut` and `@takazudo/zudo-doc/search-widget-script` exports `openSearch`, `closeSearch`, `refreshSearch`, and `SEARCH_COMMAND_EVENT` (`zudo-doc:search-command`). Hosts can own Cmd/Ctrl+K and show a runtime-regenerated index without reloading the page.

## [16.0.1] - 2026-12-09

### Other Changes

- The workspace uses `@takazudo/zdtp` 0.10.5. The optional peer stays `^0.10.0`. 0.10.5 adopts ZFB 8.3.0 inside that package; its `@takazudo/zfb` peer stays `^8.0.0`. The published package still accepts Node.js `>=24`.
- The minimum supported versions of `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` are now 8.3.0. zfb 8.3.0 reports the prepared representation on the dev server's content-prepare line and carries a failed dev tick's page selection and entry-runner work into the next tick. CLI, package README, and scaffold template links point at `zfb.zudolab.dev`. `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-adapter-cloudflare` have no package-specific changes. The published md-wasm artifact hashes changed; their byte lengths did not.

## [16.0.0] - 2026-12-08

### Breaking Changes

- Node.js 26.13.1 is the minimum. `engines.node` is `>=26.13.1`. Node 24 is outside the supported range. CI verifies Node.js 26.13.1.
- The history-server peer floor is `^16.0.0`.
- Tag IDs and display labels are now separate. A tag ID must match `^[a-z0-9]+(?:-[a-z0-9]+)*$` in frontmatter and in the vocabulary, in every governance mode, and is used verbatim as the tag-page URL segment. Each vocabulary entry needs a nonblank `label` and may add `locales.<code>.label` / `.description`. Chips, tag pages, breadcrumbs, the home tag list, the footer taglist, `CategoryList` and accessible names show the label resolved for the page locale; IDs drive membership, counts and URLs. Duplicate vocabulary IDs, blank labels and malformed entries fail at config resolution. Colon IDs such as `type:guide` are no longer valid; rename them in the vocabulary and frontmatter together (no aliases or redirects). This also fixes tag links such as `/docs/tags/type%3Aguide/` returning 404 on Cloudflare.
- `tagVocabulary: true` now provides labels, translations and groups in every `tagGovernance` mode, including `"off"`. Governance only decides whether valid unregistered IDs are allowed; under `"strict"` an enabled empty vocabulary rejects any tag reference.
- The footer taglist now builds its columns from the same per-locale tag data as the tag pages. The `loadTagsForLocale` and `tagVocabulary` chrome bindings, and the `FooterTagEntry` type, are removed; pass the vocabulary through `tagVocabularyEntries` instead.
- Tag view data uses `{ id, label, href }`: `TagItem`, `TagLink`, `ResolvedTag` (DocTags), `FooterTagItem` and `CategoryListItem.tags` changed shape, `TagInfo.tag` is now `TagInfo.id`, and `TagDetailPageView` takes `id` instead of `tag`.
- The tag audit reports invalid tag IDs in every mode (always a non-zero exit) and reports unknown IDs only under `"warn"` / `"strict"`.

### Features

- Sidebar rows, the mobile drawer, category cards, document cards and the previous/next pager now show a small signpost when the link opens a document in a different header section. Hover or keyboard focus names that section (`Move to another category, "Markdown Features"` / `別カテゴリ「Markdown Features」へ移動`). The same sentence is the link's description. Pages in the current section, headings without a link, external URLs and same-section pager neighbors stay plain. An explicit `pagination_prev` or `pagination_next` that leaves the section is marked. (#4870)
- Desktop docs with no eligible table-of-contents headings now reserve that column and its gap by default (`reserveTocSpace`, default `true`). A headingless page, an authored category index, and a generated category index line up with a comparable page that has a TOC from 1280px up. The reserved column is empty: no TOC landmark, list, title, mobile disclosure, or toggle. Upgrading projects that want the previous full-width headingless layout set `reserveTocSpace: false`, or `reserve_toc_space: false` on one page. A page can set `reserve_toc_space: true` when the project opts out. `hide_toc: true` and `standalone: true` still remove the TOC and the reserved space. Pages with eligible headings still render the real TOC when reservation is off. With `tocToggle` enabled, collapsing the TOC also releases the empty column; with it disabled, a stored reader preference does not apply. Below 1280px the spacer and its gap are absent. (#4868)

### Other Changes

- The minimum supported versions of `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` are now 8.2.0. zfb 8.1.5 and 8.2.0 have no package-specific changes in `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`, or `@takazudo/zfb-adapter-cloudflare`. zfb 8.2.0 drops the macOS read-start mtime slack that flipped dev-server readiness after boot, refreshes yanked `pin-project-lite` and vulnerable `serde_json`, and points the missing Darwin binary diagnostic at the moved troubleshooting page. zfb 8.1.5 reports startup progress and identifies dist seed pages, retains startup telemetry through server supervision, scopes the dist seed source header to the HTML the dev server serves, and suppresses the ready banner during graceful shutdown.
- The workspace uses `@takazudo/zdtp` 0.10.4. The optional peer stays `^0.10.0`. 0.10.4 adopts ZFB 8.2.0 inside that package; its `@takazudo/zfb` peer stays `^8.0.0`. The published package still accepts Node.js `>=24`.

## [15.0.3] - 2026-12-02

### Bug Fixes

- `run-parallel` tells npm to use the `--` separator and tells pnpm, Yarn and Bun to pass script flags directly. (#4864)

### Other Changes

- The minimum supported versions of `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` are now 8.1.4. zfb 8.1.3 has no package-specific changes. zfb 8.1.4 keeps a rendered page when a public file would overwrite it, including destinations that collide only by case. Preview serves browser-encoded public filenames and keeps middleware query strings. Markdown and MDX keep reference links and images, soft breaks, and root-relative links.
- The repository `dev:stable` watcher follows `pages/` recursively and watches `zfb.config.ts` by filename, so a save that replaces the config file rebuilds and build output stays outside the watch. (#4864)
- The workspace uses `@takazudo/zdtp` 0.10.3. The optional peer stays `^0.10.0`. 0.10.3 adopts ZFB 8.1.4 inside that package; its `@takazudo/zfb` peer stays `^8.0.0`.

## [15.0.2] - 2026-12-01

### Bug Fixes

- Root-hosted MCP sites register the AI Catalog at the literal `/.well-known/ai-catalog.json` URL using ZFB 8.1.2.
- Development sites with a non-root base serve the search index, llms text, and document history at URLs containing the base path once.

### Other Changes

- The minimum supported versions of `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` are now 8.1.2.
- Fixed `createRouteContextLoader` and `createChromeLoader` sharing a route context across independent content providers that report the same revision (for example two memory providers both at `memory@m1`). A context is now reused only when the revision, the docs collection names and the arrays `content.list()` returned all match. Views over the same snapshot still share one context, and at most four contexts are kept. zfb's native host provider, which the `zfb dev` server uses, opens a new generation per view, so in development the context is rebuilt on every request.

## [15.0.1] - 2026-11-30

### Other Changes

- The zfb peer floors move to `^8.1.0` (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm`). zfb 8.1.0 only adds the opt-in `injectHeadAssets = false` page export; no project change is needed beyond installing the 8.1.0 family.
- The workspace uses `@takazudo/zdtp` 0.10.1. The optional peer stays `^0.10.0`.

## [15.0.0] - 2026-11-29

### Breaking Changes

- Pages read docs from zfb's per-request content view (`ctx.content`) instead of the removed `getCollection` snapshot. This requires the ZFB 8.0.0 family. Peer floors are `^8.0.0` only; 7.x has no content view. Upgrade `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm` and, when used, `@takazudo/zfb-adapter-cloudflare` together.
- Doc routes list metadata in `paths(ctx)` and prepare the document in `getStaticProps(ctx)`, which must return `{ props }`. The TOC comes from the prepared document's headings. Use `createChromeLoader(payload, hostBindings)` from `@takazudo/zudo-doc/chrome` (or `createRouteContextLoader` from `@takazudo/zudo-doc/route-context`) in hand-written routes, and `getDocPageStaticProps` for their `getStaticProps`. `createRouteContext(payload, { stableDocs })` now requires the docs bridge.
- Doc entries use zfb's `EntryMeta` shape: `entry.id` replaces `entry.slug`, and `entry.Content` moved to the page's `prepared.Content`. `DocPageEntryProps` adds `prepared`; `paths()` props use `DocRouteProps`.
- The `loadTagsForLocale` binding is called as `loadTagsForLocale(lang, stableDocs)`. A new `routeBindings` slot returns bindings built from each content revision's route context, for replacements that read docs.
- The history-server peer floor is `^15.0.0`.
- The optional `@takazudo/zdtp` peer is `^0.10.0` only. Versions 0.5 through 0.9 are outside the range. 0.10.0 requires zfb `^8.0.0` and Node.js `>=24`.

### Other Changes

- Removed the persisted-focus settle script. zfb 8 keeps the final scroll position when a persisted element stays focused.
- The asset viewer watches asset and content directories that exist when `pnpm dev` starts. Adding, removing, or renaming a file there refreshes the viewer without a restart. A directory created after startup still needs a restart.
- The workspace uses `@takazudo/zdtp` 0.10.0.
- Fixed sidebar scroll restoration when going Back or Forward between different sections. Each history entry keeps its own position.
- Added **Copy Markdown** to article headers with an existing Markdown export, with site and page overrides and a manual-copy fallback.
- Agent Markdown preserves code in indented tabs, renders standard admonitions, and follows SiteTreeNav grouping, order, and locale rules. The sitemap lists Git-derived update dates for indexed asset viewer pages when history is available.
- Anchored the mobile sidebar to the viewport bottom so the menu scrolls within the area below the header.
- Fixed `docSources` links with labels that span lines. Mapped links resolve to the generated page, and unmapped references stay readable and emit a build warning.
- Gave default SiteTreeNav category cards the same padding as the described variant, including the smaller padding in narrow containers.
- Package-owned routes now load the package's compiled route modules directly. Builds no longer copy route sources into a project's `.zudo-doc/routes-src/` directory. An existing `.zudo-doc/` directory is left in place and can be deleted. The `./routes-src/*` export is still published.

## [14.0.0] - 2026-11-24

### Breaking Changes

- The `@takazudo/zudo-doc-history-server` peer floor moves from `^13.0.0` to `^14.0.0`. Projects that enable document history need history-server 14.x.
- The `claudeResources` and `codexResources` settings, and the `@takazudo/zudo-doc/plugins/claude-resources` and `plugins/codex-resources` plugins, are removed without compatibility shims. Configure the same content through `docSources` with the `claude-code` and `codex` presets. The old routes (`/docs/claude-md/…`, `/docs/claude-commands/…`, `/docs/claude-skills/…`, `/docs/claude-agents/…`, `/docs/codex-agents-md/…`, `/docs/codex-config/…`, `/docs/codex-agents/…`, `/docs/codex-hooks/…`, `/docs/codex-rules/…`, `/docs/codex-skills/…`) are not redirected; their pages now live below each source's mount, such as `/docs/claude/skills/…`. Update `headerNav` items, `defaultLocaleOnlyPrefixes` entries and inbound links, and rename `resource.*` translation overrides to the matching `docSources.*` keys. See the migration section of Document Sources.
- One-time cleanup for existing checkouts: the old generators left gitignored output in `claude/`, `claude-agents/`, `claude-commands/`, `claude-md/`, `claude-skills/`, `codex/`, `codex-agents/`, `codex-agents-md/`, `codex-config/`, `codex-hooks/`, `codex-rules/` and `codex-skills/` under the default content directory and each locale directory. The new engine refuses to overwrite files it does not own under `claude/` and `codex/`. Before the first build, list the files in those directories whose frontmatter has `generated: true` (for example with `grep -rl '^generated: true'`), review the list, and delete only those files. Keep anything else for manual review. The guide has a ready-made snippet.

### Features

- New optional `docSources` setting (default `[]`) publishes files from outside `docsDir` as generated sections at `/docs/<mount>/<section>/<path>/`. Entries are bundled presets (`{ id, preset: "claude-code" | "codex", root, scanRoot?, mount? }`) or custom sources with explicit mappings (`{ id, title, mount?, mappings }`), each mapping selecting files by glob from a root (relative, absolute or `~/`) and rendering them as `markdown`, `code` or `skill`. `index.md`, `index.mdx` and `README.md` become directory landings, indexes are synthesized only where no document owns the route, and route collisions fail the build.
- Links between mapped files are rewritten to the generated pages (fragments and queries kept); unmapped targets stay readable text with a build warning, and mapped assets are copied to `public/doc-sources/<mount>/…`. Generated pages carry `generated: true` with `doc_source`, `doc_source_mapping` and `doc_source_path` provenance and show no document history or view-source link.
- Generated output is tracked in a build-local manifest (`.zfb/doc-sources/manifest.json`): only changed files are written, stale unchanged outputs are removed (also when `docSources` is `[]`), authored files are never overwritten, and a failed run keeps the previous output.
- New `zudo-doc sources watch` command regenerates document-source output beside `zfb dev` on file and directory changes. It replaces the repository's former `dev-claude-watch` and `dev-codex-watch` scripts.

### Other Changes

- Require the ZFB 7.2.0 family (`^7.2.0`). 7.2.0 keeps the Linux arm64 npm CLI and CSS carrier that 7.1.0 restored, and updates the `url` crate to 2.5.9 for RUSTSEC-2026-0592. The rest of 7.2.0 is dev-server recovery (trailing-slash request-time SSR, a rejected content snapshot that keeps the last good generation, and route reselection after a failed refresh) plus the optional `ZFB_DEV_PROVENANCE_TRACE` variable. Production bundles and the public config surface are unchanged. Upgrade `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-md-wasm` and, when used, `@takazudo/zfb-adapter-cloudflare` together.
- The workspace uses `@takazudo/zdtp` 0.9.10. The peer floor stays `^0.5.2 || ^0.6.0 || ^0.7.0 || ^0.8.0 || ^0.9.0`, which already admits 0.9.10. 0.9.10 keeps that zfb peer (`^5.1.2 || ^6.0.0 || ^7.0.0`) and builds against zfb 7.2.0 and zudo-doc 13.0.1.
- The `@inquirer/prompts` dependency floor moves from `^8.7.5` to `^8.8.1`.

## [13.0.1] - 2026-11-19

### Other Changes

- Require the ZFB 7.1.0 family (`^7.1.0`). 7.1.0 publishes `@takazudo/zfb-linux-arm64-gnu` again, so a Linux arm64 npm install receives the CLI and CSS carrier that 7.0.0 omitted. Linux x64, macOS and Windows npm installs are unchanged.
- The workspace uses `@takazudo/zdtp` 0.9.9. The peer floor stays `^0.5.2 || ^0.6.0 || ^0.7.0 || ^0.8.0 || ^0.9.0`, which already admits 0.9.9. 0.9.9 keeps that same zfb peer and builds against zfb 7.1.0.

## [13.0.0] - 2026-11-16

### Breaking Changes

- Require the ZFB 7.0.0 family (`^7.0.0`). ZFB 7 suspends the Linux arm64 npm CLI and CSS distribution, so a Linux arm64 npm install no longer receives `@takazudo/zfb-linux-arm64-gnu`. Linux x64, macOS and Windows npm installs are unchanged. Rust builds, GitHub Release archives and the standalone CLI still support Linux arm64. Removed bundler selectors must stay unset.
- A design-token panel needs `@takazudo/zdtp` 0.9.8 or newer. 0.9.7 and earlier do not accept the ZFB 7 peer.
- The `@takazudo/zudo-doc-history-server` peer floor moves from `^12.0.0` to `^13.0.0`. Projects that enable document history need history-server 13.x.

### Features

- New `` component and repeatable `category-list` entry for `home.sections` list the first `limit` documents of one category, such as a blog, a numbered note tray or an ordinary category, as cards (up to three columns) or a two-column list, with an optional "See all" link to the full category. Items follow the category's own order and public navigation visibility; note trays keep their sidebar numbers and dates. Both layouts render on the server without client JavaScript. The `@takazudo/zudo-doc/category-list` subpath exports the resolver and view, and the agent export renders the component as a link list. (#4802)

## [12.0.1] - 2026-11-14

- No package-specific changes.

## [12.0.0] - 2026-11-13

### Breaking Changes

- `zudoDoc()` now throws a `TypeError` when the settings still contain `findInPage`, the key that 11.0.0 removed, instead of ignoring it. The message tells you to remove the key. Configs without `findInPage` are unaffected. (#4763)
- The `@takazudo/zudo-doc-history-server` peer floor moves from `^11.0.0` to `^12.0.0`. Projects that enable document history need history-server 12.x.

### Features

- Pages that exist as real content in more than one locale now link each other with `<link rel="alternate" hreflang>` after the canonical link, including a self-reference and `x-default` for the default-locale page, and the sitemap lists the same pairs as `xhtml:link` alternates. This covers the home pages and latest document pages; fallback-only, versioned and tag pages stay unpaired. Nothing changes without `siteUrl` or on single-locale sites. `@takazudo/zudo-doc/route-enumerators` adds `getDocLocaleAlternates` and `getHomeLocaleAlternates`, and sitemap entries gain an optional `alternates` field. (#4787)

### Bug Fixes

- The sitemap's `<lastmod>` is now each document page's last-updated date from document history, the same date as its "Updated" label, instead of the build date on every URL. Routes with no known date (home and locale roots, tag, asset and versioned pages, or any page while `docHistory` is off or document history generation is skipped) have no `<lastmod>`. `@takazudo/zudo-doc/route-enumerators` adds `enumerateSitemapEntries`; `enumerateAllRoutes` is unchanged. (#4784)
- Page URLs in `llms.txt`, `llms-full.txt`, the browser search index (`search-index.json`), the agent export (manifest, items, search index) and MCP `search`/`fetch` results now follow the `trailingSlash` setting, the same as the built routes. With `trailingSlash: true` they end with `/` and no longer cite a URL that redirects; with `trailingSlash: false` output is unchanged. The schemas are unchanged and agent page IDs stay the same, but the `url` values, the `llms.txt` bytes and the agent corpus fingerprint change for sites with `trailingSlash: true`. (#4783)
- MCP `search` result titles name the part of a multi-part page once, for example `Read-only MCP server (en · part 1/2)` instead of `Read-only MCP server (part 1/2) (en · part 1/2)`. Stored item titles and `fetch` results are unchanged. (#4783)
- `/mcp` no longer approves the opaque `Origin: null` when `siteUrl` has no `http:` or `https:` scheme (for example `docs.example.com:8443`). Only an `http(s)` `siteUrl` adds an approved origin; requests without `Origin` and requests from the endpoint's own origin behave as before. (#4783)
- The agent export (`/agent/v1/` pages, items and search index) now turns admonitions, `` and `` into a bold label such as `**Note: Title**` followed by their body, and renders ``, ``, ``, `` and `` as Markdown link lists of the same locale's exported pages. These pages are no longer marked `unsupportedDynamicContent`. Other components, and components whose props are not plain literals, still become a placeholder that now names the component, for example `[Dynamic content unavailable in text export: MathBlock]`, and keep the flag. Item text and the corpus fingerprint change for pages that use these components. `llms-full.txt` is unchanged. (#4786)

## [11.0.0] - 2026-11-13

### Breaking Changes

- Tauri desktop app support is retired, together with the Tauri-only find-in-page feature. Versions already published keep the feature. The "Retired Tauri Desktop Modes" guide lists the clean-up steps. (#4758)
- The `findInPage` setting is removed from `ZudoDocConfig`, `Settings` and the defaults. Remove `findInPage` from your config. (#4758)
- The `@takazudo/zudo-doc/find-in-page` export and the `FindInPageInit` body-end island are removed. Remove direct imports of that subpath and any manual `FindInPageInit` mount in a `BodyEndIslands` override. Cmd/Ctrl+F is the browser's own find again. (#4758)
- The `.find-match` and `.find-match-active` styles, and the Beacon and E-Ink theme pack overrides for the native find bar, are removed. Matched-keyword search colours, the warning and accent tokens, and the Bauhaus search token settings are unchanged. (#4758)
- The `@takazudo/zudo-doc-history-server` peer floor moves from `^10.0.0` to `^11.0.0`. Projects that enable document history need history-server 11.x.

### Features

- New optional `home.image` setting (`{ src, alt?, width?, height?, darkSrc? }`) shows a full-colour picture in the home hero, in the box the logo uses, instead of the one-colour logo mask. `darkSrc` is shown in dark mode by CSS keyed on the colour mode, with no extra script. Paths must be root-absolute site paths; external URLs and malformed values throw a `TypeError` at config resolution. Output without `home.image` is unchanged. (#4750)
- New `home.imageLayout` (`"logo"`, `"large"`, `"banner"`, `"backdrop"`) gives `home.image` more room: a 560px side box, a full-width banner above the title, or a cropped backdrop behind a readable copy panel. The default `"logo"` keeps the current output. (#4751)
- New `@takazudo/zudo-doc/home-hero` export: `HomeHero` renders the home hero from plain props, so hosts can preview the exact hero outside the home route. (#4753)
- Social preview images per locale and per page: `locales.<code>.ogImage` (or `false`) and the `og_image` frontmatter field override `metaTags.ogImage`. (#4752)
- New `cover` frontmatter field shows a 1200×630 cover image on a top-level section's card in the home page site index. (#4754)
- With `mcp: true`, the Worker serves an MCP Server Card (SEP-2127) at `<base>/mcp/server-card` and, when `base` is `/`, an AI Catalog at `/.well-known/ai-catalog.json` that lists the card under the site name. Both are read-only JSON with CORS, caching and ETag revalidation. At a root base every page links the catalog with `<link rel="ai-catalog">`, and the `llms.txt` MCP section lists the card. `@takazudo/zudo-doc/mcp` keeps its existing exports and adds `buildMcpServerCard`, `buildAiCatalog`, the discovery URL helpers, and the media-type and path constants. The `/mcp` tools and their limits are unchanged. (#4769)
- New optional setting `contentSignals` (`{ search?, aiInput?, aiTrain? } | false`, default `false`) publishes [Content Signals](https://contentsignals.org) as a `Content-Signal` line in the `User-agent: *` group of `robots.txt`. `true` publishes `yes`, `false` publishes `no`, an omitted key expresses no preference, and the line stays under `noindex`. An unknown key or a non-boolean value is a `TypeError` at config resolution. `@takazudo/zudo-doc/robots` also exports `renderContentSignal` and `CONTENT_SIGNAL_KEYS`. Output is unchanged while `contentSignals` is unset. (#4767)
- Homepage navigation building blocks: `WideSectionHeading` (an MDX tag, also exported from `@takazudo/zudo-doc/content`), `SiteTreeNav variant="described"` with category descriptions and document counts, the server-rendered `DocCardNav` (`@takazudo/zudo-doc/doc-card-nav`, an MDX tag) and `DocCardGrid layout="auto"`. The optional `home.sections` setting composes one site tree and at most one card section on the home page, in either order, with per-locale heading and description overrides. Without `home.sections` the home page is unchanged. (#4771)

### Bug Fixes

- The home page and each locale home page emit a canonical link and `og:url` when `siteUrl` is set, using the same URL as the sitemap. (#4767)
- Pages in a configured non-default locale point their `llms.txt` alternate link at that locale's `/<locale>/llms.txt` instead of the default-locale index. (#4767)
- The MCP handler no longer fails every `/mcp` request when `siteUrl` is not an `http:` or `https:` URL (for example `docs.example.com:8443` without a scheme). Its citation URLs then use the request origin, the same origin the Server Card and AI Catalog advertise. (#4769)
- `SiteTreeNav` tree lines now meet their items: the rail starts at the first branch, chevrons sit on the child rail, and the last rail ends at its branch. Sidebar connectors are unchanged. (#4771)

## [10.0.3] - 2026-11-11

- No package-specific changes.

## [10.0.2] - 2026-11-11

### Other Changes

- The optional `diff` peer now admits `^8.0.0 || ^9.0.0`. (501d41ab)
- Adopt ZDTP 0.9.4.

## [10.0.1] - 2026-11-11

### Bug Fixes

- The theme CLI reads `themePack` next to interpolated template literals in `zfb.config.ts`. `${...}` spans stay opaque, so list and apply can still see a later `themePack`. An omitted `themePack` is reported as detected Graphite. A real config syntax error is printed instead of the generic unreadable fallback. Apply still refuses a value it cannot safely replace. (7e5c783b)

## [10.0.0] - 2026-11-10

### Breaking Changes

- `themePack: "default"` now selects Graphite instead of Classic: `default` is an alias for Graphite, the default look, and is no longer a pack of its own. The Classic pack moves to the slug `classic`. To keep the Classic look, change `themePack: "default"` to `themePack: "classic"`, and `"default"` to `"classic"` in an explicit `themePacks` list. `zudo-doc theme apply default` now writes `themePack: "graphite"`. (f3f3dd66)
- A `themePacks` list that contains both `"default"` and `"graphite"` now fails the build as a duplicate. (f3f3dd66)
- A reader who picked Classic in the switcher before this release has `default` stored in `localStorage["zudo-doc-theme-pack"]`; that slug no longer names a pack, so the page shows the configured pack until the reader picks again. (f3f3dd66)
- Package API: `DEFAULT_THEME_PACK_SLUG` is replaced by `CLASSIC_THEME_PACK_SLUG` (`"classic"`), and `DEFAULT_THEME_PACK_ALIAS` plus `resolveThemePackAlias()` are added to `@takazudo/zudo-doc/theme-packs-registry`. The bundled pack directory `theme-packs/default/` is now `theme-packs/classic/`, and a pack directory named `default` fails validation. (f3f3dd66)
- Require the ZFB 6.0.1 family (`^6.0.1`). ZFB 6 bundles with Rolldown, including TypeScript config and plugins, and removed bundler selectors must stay unset. (9e586638)
- The `@takazudo/zudo-doc-history-server` peer floor moves from `^9.0.0` to `^10.0.0`. Projects that enable document history need history-server 10.x.

### Other Changes

- Adopt ZDTP 0.9.3. (e7bd75da)

## [9.1.5] - 2026-11-08

### Bug Fixes

- When `docHistory` is enabled, the routes plugin now supplies the doc-history manifest (`.zfb/doc-history-meta.json`) as the default `docHistoryMeta` chrome binding, so the body-foot view-source link and the Created/Updated block render in projects that do not pass `hostBindings.docHistoryMeta` themselves. A missing manifest falls back to `{}`, host bindings still take precedence, and output with `docHistory` off is unchanged. (8df74e68)

## [9.1.4] - 2026-11-06

- No package-specific changes.

## [9.1.3] - 2026-11-06

### Bug Fixes

- Require the ZFB 5.2.2 family (`^5.2.2`) so client navigation submits forms like the browser does (native and `text/plain` encoding, URL-encoded entries with filenames and newline normalization, form ownership for adopted and external submitters, controls that shadow built-in form properties) and resolves SVG/xlink URLs against the document base. (3e7f4620)

## [9.1.2] - 2026-11-03

### Bug Fixes

- Require the ZFB 5.2.0 family (`^5.2.0`) so client navigation respects native link targets, including document base targets, resolves form actions against the document base, and cancels obsolete navigation when the browser traverses same-document history. This prevents a delayed navigation from overwriting the page selected by Back. (aaef3135)

## [9.1.1] - 2026-10-30

### Bug Fixes

- `categoryMatch` once again owns its dash "satellite" directories, fixing a 9.1.0 regression. With the 9.1.0 whole-segment rule, `categoryMatch: "claude"` stopped claiming the generated `claude-md/`, `claude-skills/`, and `claude-commands/` trees (and `"codex"` its `codex-*` trees), so those pages lost the Claude tab and its sidebar. A value now owns `foo`, `foo/...`, and `foo-*`, but still not `foo2`; the longest matching value wins, so an explicit `foo-bar` keeps its own section. (4975426b)

## [9.1.0] - 2026-10-28

### Features

- The sidebar's branch-focus control is now a four-corner focus frame (named "Focus sidebar on" plus the category) instead of "◎". Pointing at it or reaching it with the keyboard briefly highlights exactly the branch it would show, with a short tooltip and no layout, scope, filter or URL change; on touch, one tap focuses the branch. The frame of a branch already shown on its own is inactive (`aria-disabled`, out of the tab order). Restore uses a counter-clockwise reset arrow ("Restore current page's sidebar"). Japanese labels are included. (b918819b)

### Bug Fixes

- The page-loading scrim covers the full viewport again, including the header and sidebar, with the spinner centered in the viewport. Since #4580 its bootstrap clipped it to the content area at runtime. The header and an unchanged desktop sidebar still stay undimmed and still during the page animation, because they use their own transition snapshots and the scrim is excluded from the animation. (d453d849)
- A `categoryMatch` now matches only the whole top-level slug segment. Before, `categoryMatch: "foo"` also claimed `foo2/...` pages in the sidebar filter, in the `"!"` fallback exclusion, and when choosing a page's header section. (28808511)
- The vertical guide line under an expanded note-tray year or month group now runs from the center of the group's toggle, and each child's connector reaches its label. (6ac3b3c8)
- HtmlPreview's source toggle and inactive viewport buttons use the foreground color on hover, so their hover text keeps AA contrast. (6c82bb0c)

### Other Changes

- The optional `@takazudo/zdtp` peer now also accepts 0.9 (`^0.5.2 || ^0.6.0 || ^0.7.0 || ^0.8.0 || ^0.9.0`). zdtp 0.9.0 renders the design token panel without Preact, so a site on zdtp 0.9 installs no Preact at all; the panel's API, storage keys and CSS are unchanged. It also fixes undo on a generic token tab leaving the edited value on `:root` until reload. (09442500)
- Runtime dependency ranges are refreshed: `esbuild` `^0.28.2` (was `>=0.28.1`), `yaml` `^2.9.1`, `fs-extra` `^11.4.1`, `tsx` `^4.23.15` and `@inquirer/prompts` `^8.7.5`. (07381de5)

## [9.0.0] - 2026-10-27

### Breaking Changes

- Sites that do not set `themePack` change appearance to Graphite. Add `themePack: "default"` to keep the Classic look. (d8c2e5ae)
- A config with an explicit `themePacks` list that omits `"graphite"` and no `themePack` now fails the build with a hint: add `"graphite"` to `themePacks`, or set `themePack` (for example `"default"`). (d8c2e5ae)
- When using document history, upgrade `@takazudo/zudo-doc-history-server` to 9.x as well: its peer floor moves from `^8.0.0` to `^9.0.0`.

### Features

- Add three soft-tone theme packs: **Graphite**, **Warm Mineral** and **Quiet Slate**. Each defines paired light and dark palettes with readable muted text, quiet decorative rules, 3:1 control borders, a soft active state with an accent marker, opaque tag, admonition, code-highlight and diff fills, and a 2px accent focus ring that is never clipped. (d8c2e5ae, b3f5cda5)
- Graphite is the new default look: a project that omits `themePack` now gets Graphite. Projects that pass custom `colorSchemes` or set `colorMode: false` keep the previous look, and an explicit `themePack` always wins. (d8c2e5ae)
- The original look stays available as the **Classic** pack, still under the slug `default`. To keep it, set `themePack: "default"`. Stored reader selections stay valid. (d8c2e5ae)
- Tag chips and the footer tag counts gain stable theme-pack hooks (`data-zd-tag-chip`, `data-zd-tag-chip-outline`, `data-zd-tag-chip-label`, `data-zd-tag-count`); the rendered look on Classic is unchanged. (d8c2e5ae)

### Other Changes

- Requires zfb 5.1.5: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^5.1.4` to `^5.1.5`. zfb 5.1.5 builds the native binary against tokio 1.54.1 (RUSTSEC-2026-0386) and rebuilds the WASM binaries; the JavaScript API is unchanged. Update the zfb family (and `zfb-adapter-cloudflare` when used) to 5.1.5 together with this release. (c63f8df0)

## [8.1.3] - 2026-10-26

### Features

- Polish the document heading hierarchy in nine theme packs (drift, fjord, hollow, manuscript, matcha, nocturne, observatory, sakura, solar): h2 gets a 2px top rule with line-height 1.3, h3 a quieter 1px muted rule with line-height 1.4, and h4 no rule with line-height 1.45, with per-pack sizes and weights. Each pack keeps its rule inks, fonts, small caps and motifs; the rules apply only to document headings, so home and compact-prose headings are unchanged. (f0ac53df)

### Bug Fixes

- Observatory: the constellation star nodes now follow the same document-h2 selector as the constellation line, so they never appear without it. (d72441b4)

## [8.1.2] - 2026-10-26

### Other Changes

- Requires zfb 5.1.4: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^5.1.3` to `^5.1.4`. zfb 5.1.4 rebuilds the native engine and WASM binaries; the JavaScript API is unchanged. Update the zfb family (and `zfb-adapter-cloudflare` when used) to 5.1.4 together with this release. (833fbc78)

## [8.1.1] - 2026-10-26

### Bug Fixes

- Search-index bodies, llms.txt descriptions and agent-export fallback descriptions now read as plain prose.
  - Inline code keeps its text and only the backticks are dropped. Before, `` `pnpm approve-builds` `` was deleted, leaving fragments like "by default ()".
  - Whole-line directive fences are removed and their label or title text is kept. This covers `:::warning[Title]`, `:::note Title`, `:::name{attrs}`, nested `::::` and bare closing `:::`. (9d0bffb5, 64cae6a6)
- Sites that don't use math and don't install the optional `katex` peer no longer get a Rolldown `UNRESOLVED_IMPORT 'katex'` warning on every build.
  - math-block now loads KaTeX through the package-owned `@takazudo/zudo-doc/katex-loader` subpath. With `math` off, the preset replaces that subpath with a stub.
  - Bare `katex` imports in your own code are untouched.
  - `` now requires `math: true`, as already documented. With `math` off it reports the missing-katex error even when `katex` happens to be installed. (82c24ea5, 64cae6a6)
- Sites with `docHistory` off that don't install the optional `diff` peer no longer get an `UNRESOLVED_IMPORT 'diff'` warning.
  - The doc-history Compare view loads `diff` through the package-owned `@takazudo/zudo-doc/diff-loader` subpath. With `docHistory` off, the preset replaces that subpath with a stub.
  - The dates-only mode (`docHistoryUi: false`) keeps the real loader. (6e6434ca)
- Some row descendants now follow their own row's hover and focus-visible accent, while keeping their resting colors and the inverted current-item style. This covers:
  - numbered index ranks
  - linked note-tray dates (index, compact and wide card stamps)
  - sidebar tray and site-tree note-tray ranks and dates
  - asset-tree folder and file icons, names and metadata (4c271316, 0efa5cbf)

### Other Changes

- Requires zfb 5.1.3: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^5.1.2` to `^5.1.3`. zfb 5.1.3 rebuilds the native engine and WASM binaries; the JavaScript API is unchanged. Update the zfb family (and `zfb-adapter-cloudflare` when used) to 5.1.3 together with this release. (62648582)

## [8.1.0] - 2026-10-25

### Features

- Add the opt-in `headerBrand` setting (`false | { icon: string }`, default `false`): a decorative square icon painted with the text colour (CSS mask) before the site name in the header. `/`-prefixed paths receive the site `base` once, other URLs are used as-is, and an empty or missing `icon` (or `true`) throws at config resolution. The site name stays the link's accessible name, long names still ellipsize, and theme-pack leading emblems are hidden while an icon is set. (fb3358ca)
- Add a `data-zd-site-name` attribute to the home hero `<h1>` as a styling hook for the site name. (fb3358ca)

### Bug Fixes

- With dynamic page transitions enabled, navigating from a footer link (or any focused link in persisted chrome) now finishes at the top of the destination page on current Chromium builds instead of staying near the footer. A package-owned inline head script settles the browser's queued focus reveal after the persisted DOM move and before the router applies its top, hash or history scroll. Focus, persistence, transitions and scroll restoration are unchanged. Sites that pin inline-script hashes in a Content Security Policy need to add the new script's hash. (524a440f)
- In `SiteTreeNav`, labels now always start a small gap after the end of their dashed branch. On wide viewports the double-width homepage branches used to run into the label text. (3e6e720f)

### Other Changes

- Requires zfb 5.1.2: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^5.0.1` to `^5.1.2`. zfb 5.1.0 adds an islands build guard: the build now fails if an emitted islands chunk imports the islands entry, because that import would 404 in production. zfb 5.1.1 is a fix release for Windows hosts (bare-package subpath aliases and `pnpm.cmd` spawning) and for projects built from a symlinked path. zfb 5.1.2 ships rebuilt native engine and WASM binaries with no change to the JavaScript API. Chunking is otherwise unchanged. Upgrade the zfb family (and `zfb-adapter-cloudflare` when used) to 5.1.2 together with this release. (6eef9416, 44d7684b)

## [8.0.0] - 2026-10-24

### Breaking Changes

- Remove the `@takazudo/zudo-doc/plugins/optional-peers` export. Remove any explicit registration of that workaround plugin; ZFB now handles rejection-handled optional imports directly.
- Require ZFB 5.0.1 or later in the 5.x line. Upgrade the ZFB engine, runtime, and Markdown WASM packages together. When using document history, upgrade `@takazudo/zudo-doc-history-server` to 8.x as well. Node.js 24 remains the minimum.

### Features

- Add `siteTreeNavInitiallyCollapsed` to start exact nested category slugs collapsed in home-page and MDX site trees while preserving links and toggles. (fb4a6e3cf)

### Bug Fixes

- Adopt ZFB 5.0.1 to fix lazy island chunks requesting an unpublished `islands.js` asset.
- Restore prose spacing inside tab panels. (5c2f52b92)
- Clarify adjacent heading spacing and heading hierarchy across theme packs. (2969bd803)

### Other Changes

- Accept Node.js 24 or later without an upper version cap. Node 24 LTS remains the CI-verified line. (d5336a24b)
- Update the MCP SDK to 1.32.2.

## [7.1.0] - 2026-10-23

### Bug Fixes

- Inline code inside table cells no longer breaks mid-word. The narrow-width `overflow-wrap: anywhere` from 7.0.0 collapsed the min-content width of table columns, so short identifiers such as `slug` were split instead of the table wrapper scrolling. Code in `th` / `td` goes back to `overflow-wrap: break-word`. (9d36a247, a30cdd85)

### Other Changes

- Requires the published zfb 4.7.0 family: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^4.5.2` to `^4.7.0`. This picks up the 4.5.3 MDX compile fixes: multiline expressions such as HtmlPreview template-literal props keep their authored whitespace, and a template string that contains a decimal comparison no longer fails to compile with `Unexpected numeric literal`. It also picks up the 4.5.4 islands fix: edits outside the browser graph, such as a page title or a Markdown body, no longer change the shipped islands JavaScript. 4.6.0 adds the RUSTSEC-2026-0381 and RUSTSEC-2026-0382 fixes in the CLI's HTTPS client, stages only the pnpm store packages a page can actually reach into the build shadow, and fixes two Windows path bugs in the SSR shadow and plugin virtual modules. 4.7.0 makes Rolldown the page/SSR and island bundler in place of esbuild, so shipped island asset hashes change on the first build after upgrading (set `ZFB_BUNDLER=esbuild` to go back); it also applies a project's tsconfig JSX options to TSX shipped inside packages (zfb#4407), and fixes Windows island builds that import a `?url` resource such as `@takazudo/zfb-md-wasm/highlight` (zfb#4413). Under Rolldown the optional `katex` and `diff` peers stay optional: a new `optional-peers` plugin shadows a peer that is not installed, or whose `math` / `docHistory` feature is off, so the project still builds and an enabled feature shows its usual "install the peer" message (workaround for zfb#4429). Upgrade the zfb family (and `zfb-adapter-cloudflare` when used) together. (f118e4e0, 2b222e31, 957c252d, 81fcc982, 39f1e8a8, 2e6676db)

## [7.0.0] - 2026-10-15

### Breaking Changes

- The supported Node.js runtime moves to the current production LTS line, Node 24 (`>=24 <25`). Node 22 is no longer supported. (98c94df73)
- Raises the optional KaTeX peer floor to `^0.18.2 || ^0.19.0` for the GHSA-238p-pmpm-9mq7 patch; 0.16.x is no longer supported. Updates the internal KaTeX color selector while preserving server-only rendering, error fallback and math-disabled builds without KaTeX. Math-enabled hosts must install a supported version and import its local CSS. (9ee3950c9)
- Requires the published zfb 4.5.2 family: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^4.5.0` to `^4.5.2`. This picks up live `public/assets/` development serving, explicit and compact one-line MDX table fixes, and a `zfb dev` ready banner that waits until routes are published. Upgrade the zfb family (and `zfb-adapter-cloudflare` when used) together. (e5b7de457, d5e0d7078)
- The `@takazudo/zudo-doc-history-server` peer floor moves from `^6.0.0` to `^7.0.0` with this major release.

### Bug Fixes

- Keep the header stationary during dynamic page transitions, including when destination markup replaces it, and keep the desktop sidebar stationary within the same navigation category and locale/version/tree context. Fresh destination content and existing sidebar state handling are preserved; changing articles and table-of-contents content still animate. Sidebar entry and exit also cover `hide_sidebar` pages. Loading feedback now covers the content area without dimming the header or desktop sidebar, stays out of the page animation, and clears on the content swap or navigation cancellation. (ae7152ad5, 6abeadf5f, 479309f1f)
- Ordinary documentation prose and navigation labels now wrap at narrow widths instead of overflowing horizontally (`overflow-wrap: anywhere` on content). Preformatted code keeps its local scrolling. (648e38da8)

## [6.2.0] - 2026-10-14

### Features

- Adds optional `SidebarDefinition.scopeRoot?: "configured" | "editorial"` (default `"editorial"`, unchanged behavior). `"configured"` caps Broaden, branch focus, Restore, and route reconciliation at the authored forest: empty `items` stop at the category-filtered tree, one `autogenerated` directory stops at that directory, and an explicit list stops at that list. `initialPath` remains the starting view and the Restore baseline. At the cap the scope toolbar is omitted. An unsupported value fails the build. An omitted entry or an array stays editorial. (418b2f29c)

### Bug Fixes

- The shared `tsconfig.base.json` no longer sets `baseUrl`, which TypeScript 7 rejects with TS5102 in every project that extends it. Projects that relied on the inherited `baseUrl` for bare `paths` targets should write them as explicitly relative paths (for example `"@/*": ["./src/*"]`), which TypeScript 5.9 and 7 both resolve against the declaring tsconfig. (4d5e801ed)
- `buildSidebarForSection` now applies `initialPath` and `initialPathMode` to an object sidebar definition with empty `items`, matching `buildSidebarNavigation`. Previously the empty-items case returned the plain category-filtered tree and ignored those options. (31fe01015)
- Updates the lazy browser Mermaid URL from 11.15.0 to the exact 11.17.2 release, including the advisory fixes introduced in 11.16.1. Local npm audit does not cover the separately delivered CDN graph. (76d637663)
- The desktop sidebar and the mobile drawer each keep their scroll offset across client navigation, a full document load, reload, and Back/Forward, including after Broaden. Restoration runs after the destination tree can hold the offset, so a replaced sidebar or a temporary empty tree does not snap back to the top. A saved zero is restored. A missing snapshot is not written as zero. A closed drawer keeps its saved offset in history until it opens again. Article scroll, focus, filtering, and disclosure are left unchanged. (418b2f29c, 2b38ccf0a)
- The Appearance menu is a compact list of three rows (Light, Dark, System). The visible heading and the bottom helper are removed. The System row shows the device's current Light/Dark mode inline, and that status stays truthful while a manual Light or Dark preference is selected. The full localized helper remains the System option's accessible description. The popup is sized from its natural height at its final width, so its border no longer creates a spurious inner scrollbar. It opens above the trigger near the bottom edge and repositions when its content size changes. Opening, arrow keys, and focus return no longer scroll the page, and Tab / Shift+Tab leave the menu instead of cycling its rows. (37e3b8b42, 7aba63e28)

### Other Changes

- Requires zfb 4.5.0: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^4.3.3` to `^4.5.0`. zfb 4.4.0 updates its YAML frontmatter parser and fixes fragment Back/Forward navigation. zfb 4.5.0 also restores a previously rendered same-path query entry on Back/Forward, fixes sibling radio-group state on form reset, and adds opt-in CSS compiler and `ErrorBoundary` APIs. Upgrade the zfb family (and `zfb-adapter-cloudflare` when used) to 4.5.0 together with this release. (48a224468, 4f9d0c26f)
- Updates the Codex resource TOML parser to smol-toml `^1.9.1`, preserving configuration dates and agent metadata while including its bounded key-scanning fix. (05e3fb5e7)

## [6.1.1] - 2026-10-12

### Other Changes

- Requires zfb 4.3.3: the `@takazudo/zfb`, `zfb-runtime` and `zfb-md-wasm` peer floors move from `^4.3.2` to `^4.3.3`. zfb 4.3.3 moves its YAML frontmatter parser past [RUSTSEC-2026-0333](https://rustsec.org/advisories/RUSTSEC-2026-0333); frontmatter accepted by 4.3.2 is still accepted. Upgrade the zfb family (and `zfb-adapter-cloudflare` when used) to 4.3.3 together with this release. (bbc70837e)

## [6.1.0] - 2026-10-12

### Features

- Adds `SidebarDefinition.initialPathMode?: "children" | "node"` (default `"children"`, unchanged behavior). With `"node"`, the node selected by `initialPath` is itself the fresh/Restore baseline: a page-backed section keeps its linked overview row together with its pages, while the complete editorial tree stays available, so Broaden moves to its real parent with no duplicate or invented row. Applies equally to `buildSidebarForSection` and `buildSidebarNavigation`, and to the desktop sidebar and mobile drawer. An unknown mode fails the build. (6fc2200a4)

### Bug Fixes

- The sidebar now saves only the reader's explicit expand/collapse choices in `sessionStorage`. Automatically opening the current page's path on soft navigation, Back/Forward or at narrow viewports is no longer persisted, so later hard loads no longer show unrelated branches expanded. The reader can collapse the branch containing the current page; it stays collapsed for that page (hash changes, filtering and same-page reload included) and the next page reveals its own path. Restore clears the selected scope and saved choices, keeps the filter text, and updates the desktop sidebar and mobile drawer together. Expansion saved by earlier versions is discarded once on first load; a saved scope and filter text are kept. (98d1d223b, 1bbaa5f26, fbd694422)

## [6.0.2] - 2026-10-12

### Other Changes

- Requires zfb 4.3.2: the `@takazudo/zfb`, `zfb-runtime`, `zfb-md-wasm` and `zfb-adapter-cloudflare` peer floors move from `^4.3.1` to `^4.3.2`. zfb 4.3.2 makes zudo-wind honor `wind.sources.ignoreAttributes` for MDX components that come after frontmatter or prose, so markup inside ignored attributes such as the `html` prop of `HtmlPreview` no longer leaks class candidates into the Wind scan. Upgrade the zfb family to 4.3.2 together with this release. (a0997719)

## [6.0.1] - 2026-10-12

### Features

- Add `--zdc-header-logo-font` and `--zdc-header-logo-weight` to style the site-name anchor independently of navigation and controls. Shipped theme packs honor both tokens while preserving their existing defaults ([#4533](https://github.com/zudolab/zudo-doc/issues/4533)). (96243bc6)

### Bug Fixes

- `defineChromeBindings({ mdxExtras })` accepts MDX components with their own required typed props again (for example `(props: { html: string }) => Child`), fixing a 6.0.0 TS2322 regression. Entries must still be components returning a renderable `Child`; fixed chrome slots keep their call-side prop checks ([#4530](https://github.com/zudolab/zudo-doc/issues/4530)). (bd090491)
- The native sidebar islands (`SidebarToggle`, `SidebarTree`) no longer serialize page descriptions into their client payload, shrinking each page's hydration data. The new `toSidebarClientData(nodes, navigation?)` helper in `@takazudo/zudo-doc/sidebar` gives custom island hosts the same projection. Custom `sidebarNodes` arrays are now copied rather than passed by identity ([#4536](https://github.com/zudolab/zudo-doc/issues/4536)). (a1e01aad)

## [6.0.0] - 2026-10-11

### Breaking Changes

- Moves the framework to the zfb 4 engine family. `@takazudo/zfb`, `@takazudo/zfb-runtime` and `@takazudo/zfb-md-wasm` are now required at `^4.3.1`. Follow the [migration guide](https://zudo-doc.takazudomodular.com/docs/guides/migrating-to-zudo-doc-6/) to upgrade a 5.x project. (b9dd43b0d)
- Rendering uses zfb's owned zudo-react runtime instead of Preact, so Preact is no longer a peer of the core package. Extend `@takazudo/zudo-doc/tsconfig.base.json`, remove React→Preact compatibility paths, and port host or ejected components to zudo-react signals and `on:*` events. (b9dd43b0d)
- Styling uses the zudo-wind utility compiler instead of Tailwind. Remove Tailwind directives from your CSS entry and declare tokens as plain `:root` variables. The `./safelist.css` and `./theme-no-reset.css` exports are removed, and `./wind.json` is added and registered automatically by `zudoDoc()`. (b9dd43b0d)
- Public types move to zudo-react. Element descriptions use `Description`/`Child` and component callbacks use `Component`. Intrinsic-compatible components take `class` instead of `className`. `useModalDialog(...)` becomes `modalDialog(scope, options)`, and `ThemePackDialogProps.open` is a `ReadonlySignal<boolean>`. (b9dd43b0d)
- `DocHistory` and `DesignTokenPanelBootstrap` chrome-binding overrides are now server boundaries that own their Island mount. Use the exported `DocHistoryBoundary` for standard history. (84333fa7e)
- The optional `@takazudo/zudo-doc-history-server` peer now requires `^6.0.0`.

### Features

- Adds an opt-in agent-readable documentation export (`agentExport`) and a read-only MCP server (`mcp`) with full-text search and fetch tools, plus agent discovery links. Both default to `false`. (4591145b0, 860eda41e, 578abf4ec)
- Adds Broader Tree sidebar controls: broaden the tree to its editorial parent, show only one branch, and restore the current page's local tree. Object-form sidebar configs with `items` and `initialPath` supply editorial parents outside a local view. (9c9826dcc)

### Bug Fixes

- Heading references and code-fence anchors now match zfb's native heading IDs. (3f35bff85)
- The agent export honors `copyPublicWithBase: false` when it places `agent/v1`. (db8e8495d)
- The search shortcut placeholder survives reconnects. (05c35801e, dab099db9)

## [5.28.2] - 2026-09-28

### Bug Fixes

- Update the supported zfb family to 2.22.1, bringing fixes for development live reload stalls, lazy startup rendering, and content invalidation at startup. Development reverse proxies must forward WebSocket upgrades for live reload. (8f85de3d5)

## [5.28.1] - 2026-09-27

### Bug Fixes

- `Settings.searchMaxBodyLength` is optional again, so hosts using `satisfies Settings` can upgrade without adding the field. Omission still uses the 3000-character default. (e180761a0)

### Other Changes

- Update the supported zfb family to 2.22.0, which adds workerd-compatible md-wasm parse and highlight entries while retaining browser exports. (8083a1329)

## [5.28.0] - 2026-09-27

### Features

- Search now indexes up to 3000 characters per page instead of 300, making longer pages searchable beyond their opening paragraphs. Set `searchMaxBodyLength` to a positive integer to adjust the limit; result snippets retain their existing display length. (332a6184b)

### Bug Fixes

- Heading extraction for the table of contents and link checks ignores heading-like text inside multiline JSX expressions, comments, quoted attributes, and template-literal props, while preserving headings in JSX children. Multiline inline-code spans no longer confuse JSX detection. (b85fe3469, 99ad4252b)
- Escape closes the mobile drawer's Appearance menu and returns focus to its trigger; a second Escape closes the drawer and focuses the hamburger button. (66359d27c)

### Other Changes

- Raise the zfb, zfb-runtime, and zfb-md-wasm peer floors to `^2.21.1`, bringing single-Preact-runtime SSR fixes, collection include-filter handling, faster startup, and workspace-package staging and reload fixes. No configuration migration is required. (6686f2da6, e82e57551)

## [5.27.0] - 2026-09-24

### Features

- Added an accessible Appearance menu with Light, Dark, and System choices. System follows device changes, and the selected preference persists across navigation (5bb3d2175, d2146b6e0).

### Bug Fixes

- Grouped header icons into 40 px controls with no internal gap and 12 px boundaries beside other controls; the Appearance menu also returns keyboard focus to its trigger after closing (4c718aa02).
- Kept the Appearance menu above the design token panel and within the available viewport (1773a3a21).
- Corrected heading IDs and table-of-contents links when headings contain escaped punctuation or code spans (59d47f68a).

### Other Changes

- Raised the minimum supported zfb toolchain peer version to 2.20.2 (e22acafdf).

## [5.26.5] - 2026-09-23

### Bug Fixes

- Fixed package-owned route injection in nested pnpm workspace consumers. Published route sources are staged under the project root so the build shadow can resolve the generated 404, robots, and docs routes (848264b9c). Projects scaffolded on 5.26.4 or earlier should add `.zudo-doc/` to their `.gitignore`: the build now writes the staged route sources to `.zudo-doc/routes-src/`, and without the ignore entry `git status` will show it as an untracked directory. New scaffolds already ignore it; see the `create-zudo-doc` changelog.

## [5.26.4] - 2026-09-22

### Bug Fixes

- The mobile sidebar drawer now closes when Escape is pressed, and focus returns to the toggle button. The drawer is a modal-style surface — it renders above a full-viewport backdrop, locks body scroll while open, and is `inert` while closed — so Escape is the dismissal that keyboard-only and assistive-technology users reach for first, and it previously did nothing at all: the `SidebarToggle` island registered no key handler. The listener is now attached to `document` only while the drawer is open, so a closed drawer never swallows an Escape meant for another surface such as the language switcher or the theme-pack flyout. Focus is restored to the toggle as the drawer closes; because the panel becomes `inert` again, focus left inside it would otherwise strand on `<body>`. The handler ignores an Escape that ends an IME composition, so cancelling a Japanese conversion in the drawer's own filter field no longer dismisses the drawer. (10036db43, 4445f1972)
- The toggle's X now closes the drawer when clicked. While the drawer was open the toggle rendered the close icon but sat underneath the backdrop — `z-modal-backdrop` (50) covers the header's `z-toolbar` (20), so `document.elementFromPoint()` at the button's own centre returned the backdrop element and every real pointer event was intercepted. The toggle now joins the drawer's own tier (`relative z-modal`, 60) for exactly as long as the drawer is open, so the X dismisses the drawer as its icon implies; the rest of the header stays dimmed and non-interactive underneath, and the closed-state markup is unchanged. Together with the Escape fix above, this restores both the keyboard and the pointer dismissal — before the two, clicking the backdrop was the only working way out of an open drawer, and nothing in the interface advertised it. (ffe0f728b)

## [5.26.3] - 2026-09-21

### Bug Fixes

- The mobile sidebar toggle no longer renders both of its icons at once in a project whose global CSS contains an unlayered media reset such as `img, svg, video, canvas, audio, iframe, embed, object { display: block }`. The inactive icon used to be hidden with Tailwind's `.hidden` utility, which ships inside `@layer utilities` — an unlayered author rule outranks every layered rule by cascade-layer precedence regardless of source order, so both icons computed to `display: block`, stacked vertically, and made the toggle a 48px control showing the X and the hamburger together. The inactive icon is now hidden with an inline declaration, which no consumer stylesheet can outrank. (30d6625e8)

### Other Changes

- The `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` peer dependency floors are now `^2.20.1`. The 2.20.1 release is lockstep metadata only — no upstream package reports a package-specific change, and the published-tarball delta is limited to each package's own version field plus its platform-binary pins. No zudo-doc config migration is required. (07d700356)

## [5.26.2] - 2026-09-20

### Bug Fixes

- Homepage introductions now accept ordinary inline colon tokens such as `09:30`, `3:1`, and `word:word` without escaping. Actual directives and other unsupported Markdown constructs remain rejected. (1106bd884)

## [5.26.1] - 2026-09-20

### Other Changes

- The `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` peer dependency floors are now `^2.20.0`. zfb 2.20 narrows `allocate_build_tempdir` error context while preserving bundler error text byte-for-byte; the runtime has no package-specific change, and md-wasm moves its over-ceiling build opt-in from an environment variable to `--allow-over-ceiling` without changing artifact sizes. No zudo-doc config migration is required. (684014b4d)

## [5.26.0] - 2026-09-20

### Features

- Added a `bundleZdtp` setting so hosts can keep the real `@takazudo/zdtp` loader while mounting their own panel with `designTokenPanel: false`. The setting defaults to `designTokenPanel`, preserving existing behavior; the invalid `designTokenPanel: true` plus `bundleZdtp: false` combination is rejected before it can ship a mounted panel backed by the throwing stub. (28bb8e8e4)

### Bug Fixes

- `gen:changelog` now rewrites relative `.md`/`.mdx` links to emitted entries as in-file anchors and unlinks other relative document links, keeping published package changelogs free of source-tree-only URLs. It also preserves parenthesized link titles, accounts for Setext headings when suffixing duplicate anchors, and retains case-sensitive filename matching. (267b27d12, 290fb0214)
- Long site names no longer push the mobile header's right-side controls outside a narrow viewport at increased browser font sizes. The site-name link truncates with an ellipsis while its `title` preserves the full text, and the hamburger button no longer shrinks. Swissgrid and Riso also retain their flat truncation treatment with corrected marker baselines. (cc3a3b053, 104841612, 44fd94899)
- Home-page hero headings now wrap long unbroken words instead of overflowing their container. (c7e058f68)

### Other Changes

- The `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` peer dependency floors are now `^2.19.0`. zfb 2.19 adds an opt-in build-shadow diagnostic mode and a parser dependency patch verified equivalent across all 18 upstream baseline cases; it requires no zudo-doc config migration. (4c2048528)
- Investigated a reported package-route resolution failure on zfb 2.18.0 across 11 consumer topologies, including the reporter's pnpm-workspace symlink shape, without reproducing it. No runtime code or workaround changed; the diagnostic findings remain documented for affected users. (0bd27b8e9)

## [5.25.0] - 2026-09-16

### Features

- Added a `siteTreeNavSecondary` setting: top-level categories named here move out of the home page's card grid into a compact secondary link row, and the "See all tags" link was restyled to match it. There is no CLI or prompt surface yet — set it by hand in your config after scaffolding. (42bd642c5)
- Added an optional `sidebarNodes` prop to `HeaderWithDefaultsProps`, letting a host override the mobile-drawer sidebar tree per render (as a fixed array or a callback with a lazy `buildDefault()`) without replacing the whole `Header` chrome component. (01a7d088d)
- Added zfb-free asset-viewer subpaths — `./asset-page/{body,components,script}`, `./asset-index-page`, and `./asset-index-page/{body,tree,script}` — so `AssetPageBody` / `AssetIndexPageBody` and their `resolveAsset*Labels(t, locale)` helpers can be imported and rendered without a `ChromeContext` or any `@takazudo/zfb*` package. `./asset-page` and `./asset-index-page` remain the zfb-bound factories; neither body provides `DocLayout`, so the caller owns the outer page shell. (558aa58cf)
- Applied the sitewide link-color rule across package chrome, so link styling is now consistent everywhere instead of varying per component. Prose links stay accent + underline; every other link sits at `text-fg` (or `text-muted` in tertiary chrome) and turns accent on hover and focus, with static underlines removed outside prose and tertiary inline rows. This covers the footer, breadcrumb, and DocPager (ffef68952), nav-indexing lists, note-tray parts, and site-tree-nav focus (4ed4e2f7d), nav-indexing card grids (224232644), and the asset controls and image-caption viewer link (87ee6c1d5). Expect visible link-color and underline changes if you relied on the previous per-component styling.

### Bug Fixes

- The asset page no longer reuses a singleton prepaint-script VNode across SSR passes, which could let one render's prepaint state leak into another. (9bc892343)
- The `foundry` theme pack keeps its footer copyright underline, which the link-color rule work had removed. (dcec0daeb)

### Other Changes

- Removed the `.zudo-doc/routes-src` project-local staging step for package-owned route injection. It was a workaround for zfb not resolving `virtual:*` imports from route files under `node_modules`; zfb resolves those imports directly now, so the published `routes-src/` file is injected without a staging copy. If your project has a leftover `<project>/.zudo-doc/` directory, it is now inert and can be deleted. (c56b24342)
- The `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` peer dependency floors are now `^2.18.0` (e4d4b64b3). That release reworks package-injected routes and plugin virtual modules — the islands scanner resolves plugin virtual modules and is seeded with package-route entrypoints, dev CSS content globs are seeded from injected routes, and injected-route entrypoints are staged as exact files that SSR virtual modules may import. It changes no API, export, or config default, so existing projects need no migration beyond having zfb 2.18.0 installed.

## [5.24.2] - 2026-09-15

### Bug Fixes

- `katex` and `diff` are optional peers again in practice: a site with `math` and `docHistory` off now builds without either installed. Both are loaded through a rejection-handled dynamic import instead of a static or unguarded import that failed with `Could not resolve "katex"` / `Could not resolve "diff"` under `packageOwnedRoutes`. Rendering `` without `katex` installed throws a clear error telling you to install it and set `math: true`. (72f36d027)

## [5.24.1] - 2026-09-15

### Bug Fixes

- Home pages (`/` and every locale home) now emit `<meta name="description">` and `og:description`. The value is the locale description when one is set, otherwise `siteDescription`, and it respects `metaTags.description`. Empty or whitespace-only descriptions emit no tag (3246dd1ce)
- A site with `designTokenPanel` disabled no longer emits the optional `@takazudo/zdtp` lazy chunks into `dist/`. The panel loader now imports through the package-owned `@takazudo/zudo-doc/zdtp-loader` subpath, which is replaced with a stub when the panel is off. A host's own `@takazudo/zdtp` imports are unaffected, and an enabled panel still lazy-loads as before (768acaa0d)

### Other Changes

- The `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` peer dependency floors are now `^2.17.0` (a30a832b3)

## [5.24.0] - 2026-09-13

### Features

- Home-page h2 headings (compact intro, sitemap, and Tags) now share a unified `zd-home-heading` style that neutralizes theme-pack h2 decoration, and a divider now precedes the Tags section. (9ca2eef7)

### Bug Fixes

- Academia theme pack: the home hero title stays aligned with the identity block and home dividers are centered, instead of inheriting the pack's paper-title centering and left-set footnote rule. (81266a2b)

## [5.23.0] - 2026-09-13

### Features

- Added strict `zudo-doc check images` validation for missing local image and media references in built HTML. (90e513fa8)
- Expanded asset scanning to relative `src` values, `srcset`, media elements, SVG references, `<base href>`, and containment-safe path resolution. (9f1cf6e31)

### Bug Fixes

- Made generated Claude resource frontmatter stable across the MDX formatter, including legacy YAML scalar aliases. (9165c0547, db90c9685)
- Covered qualified SVG `xlink:href`, pnpm argument separators, empty base URLs, and literal percent characters in page paths. (48b0aa781, 994e6aec3, c9b772b76)

## [5.22.1] - 2026-09-13

### Bug Fixes

- Prevented long, unbroken home-sitemap labels—including depth-0 flex items—from causing horizontal page overflow at larger font sizes. (fd9ca5d2, 4215ba9b)

### Other Changes

- Expanded the optional `@takazudo/zdtp` peer range to support 0.8.x without requiring configuration or storage migrations. (f744769a)

## [5.22.0] - 2026-09-11

### Features

- Added `docMetainfoFields` to select the metadata fields displayed on documentation pages. It defaults to all fields; an empty array hides them all, and `["updated"]` displays Updated even when Created has the same formatted date. (`06044fa30`, `3832e08af`)
- Added `docHistoryUi: false` to retain generated git metadata while disabling the history viewer, history JSON generation, and development proxy. Configured view-source links remain available. (`84cd63af5`)
- Added a post-build check for missing site-absolute `<img src>` files, using the existing `onBrokenMarkdownLinks` severity setting. (`9cc259d65`)

### Bug Fixes

- Mirrored Claude commands and agents and shared Claude/Codex skills now render repository-relative links as labels when their targets are not emitted. Code examples and links to emitted skill-body sub-pages are preserved. (`bb6d0390c`)

## [5.21.0] - 2026-09-09

### Features

- Added compact Markdown introductions to the home pages. `home.introMarkdown` renders serializable Markdown below the home identity on `/`, and each non-default locale can override it with `LocaleConfig.introMarkdown`. Empty values keep the previous layout, so existing sites are unaffected. (`77ed96b3f`, `8e10ecbc1`)
- Added `home.sitemapHeading` and `LocaleConfig.sitemapHeading` to override the home sitemap section title. A blank value restores the translated package default. (`77ed96b3f`)

### Bug Fixes

- Rendered the home sitemap and tag section headings through one shared component, so both align with the full-width content band instead of the sitemap heading sitting on the narrower inner column. (`849e04a57`)

## [5.20.0] - 2026-09-09

### Features

- Added `dateFormat` patterns with per-role and per-locale overrides for page metadata, history, note trays, and navigation. Patterns support `YYYY`, `YY`, `MMMM`, `MMM`, `MM`, `M`, `DD`, `D`, and bracketed literal text; omitted roles retain locale-based formatting. (`2eeb42ce2`, `c126ecf8d`, `1d8ba74fa`, `10d5a90dc`, `3a2dc81fe`)
- Added optional `LocaleConfig.description` for each non-default locale's home hero. Omitted values use `settings.siteDescription`; an empty string intentionally leaves the description blank. This changes hero text only; `llms.txt` retains the global description. (`0ce449ba0`)
- Added namespaced `--color-zd-*` aliases and `theme-no-reset.css`, which preserves host color namespaces when stylesheet import order cannot be controlled. (`f3aae4442`, `ecdc23800`)

### Bug Fixes

- Rendered sidebar and site-tree dates in the page locale, including single-locale sites without language-switcher links. Japanese month groups now read `2026年8月` rather than `2026 August`; default numeric month/day and year-only labels retain their existing output. (`47bd00ff4`, `3c6c81c38`)
- Separated history display locale from its storage path and formatted history timestamps in UTC, preventing browser locale or timezone from changing the displayed revision date. (`30bcf88c8`)
- Let home hero links wrap without squeezing Japanese labels, and wrapped long terminal breadcrumb titles while preserving the version pill's spacing. (`be7b3de3b`, `173fdb77f`)
- Corrected theme-pack navigation hover contrast, including active items and text inside brutalist link cards. (`6e561da45`, `791ad2c92`, `c83b8bda5`)

### Other Changes

- Expanded the optional `@takazudo/zdtp` peer range to `^0.5.2 || ^0.6.0 || ^0.7.0`. Existing panel integrations need no configuration or storage migration, and downstream pnpm peer-range exceptions can be removed. Continue importing `@takazudo/zdtp/styles.css` explicitly. (`e0fc27fbd`, `9554dbbea`)

## [5.19.1] - 2026-09-08

### Other Changes

- Updated the zfb peer and development dependency family to 2.16.0 (`47c149385`). The upstream release carries one bug fix: zfb's esbuild version-gate spawn (`ensure_binary_verified`) now retries on `ETXTBSY` through zfb-build's existing retry loop instead of a bare `.output()`, so a build no longer dies with `Text file busy (os error 26)` on the first exec of a binary a packaged zfb has only just written to a tempdir. `@takazudo/zfb-md-wasm` changes only its README — every shipped artifact keeps its 2.15.1 byte size — and no public API, export, config default, or engine requirement moves.
- Raised the `@takazudo/zdtp` peer floor to `^0.5.2` (`47c149385`). The upstream release is additive for this consumer: a stable `data-zdtp-action` attribute on the header actions, and a fix keying popover and header items by that action id instead of by display label. There is no storage-key or config-shape migration, and the vendored design-token-panel constants mirror stays conformant against the real `@takazudo/zdtp/constants` leaf.

## [5.19.0] - 2026-09-07

### Bug Fixes

- The `gen-z-index` and `gen-component-tokens` bins report a descriptive error instead of a raw Node stack trace. A missing input file now names the path and says which file it is, while `EACCES` / `EISDIR` keep their own message rather than collapsing into a misleading "not found", and a top-level handler prints the message to stderr and exits 1 for any deliberate throw. A non-`Error` throw prints its string form rather than a bare `undefined`. (83a4c6f7a, 134248eba)

## [5.18.2] - 2026-09-06

### Bug Fixes

- A site with `designTokenPanel: false` (including the default) now builds without the optional `@takazudo/zdtp` peer installed. `chrome/derive` statically imported the Design Token Panel bootstrap, which imported `@takazudo/zdtp/constants`, so esbuild resolved that edge while bundling — before any runtime check of the setting could make it unreachable. A consumer that honored the published `peerDependenciesMeta` `optional: true` and omitted zdtp failed with `Could not resolve "@takazudo/zdtp/constants"`, and neither marking the package external nor an `addAlias` registration could route around it. The values the bootstrap needed are now vendored in-package, with a conformance test asserting them against the real `@takazudo/zdtp/constants` so the copies cannot drift, and a build-level test that installs a consumer without zdtp and proves the panel-disabled graph no longer reaches it. The affected published range is **5.18.0–5.18.1**; 5.17.2 was the last good release. (29b52ac5b, f6e293352)
- `gen-z-index` accepts single-quoted `name`, `kind`, and `purpose` values. It previously matched only double-quoted ones, so a single-quoted entry was skipped without comment and silently left out of the generated scale. (64f5a8be4)
- `gen-z-index` now fails loudly on a `purpose` or `kind` value it cannot read, instead of continuing and emitting a scale that quietly omits the unreadable entry. (0175bb5f6)

## [5.18.1] - 2026-09-06

### Bug Fixes

- The page-loading spinner no longer flips colour with the scheme. It previously took `--color-fg` while the scrim is deliberately theme-independent (always dark), which left the ring at only **3.02:1** against the scrim in a light scheme — over the WCAG 1.4.11 non-text 3:1 floor by 0.02. Both spinner declarations now read `var(--color-page-loading-spinner, #fff)`, a new optional host token with a light default: **6.18:1** in a light scheme and **20.13:1** in a dark one. The scrim itself is unchanged. (4fa1651b2)
- The `prefers-reduced-motion` spinner no longer dims to `opacity: 0.5`. A white ring at 50% composites to **2.85:1** on the light-scheme scrim — still under the floor — so fixing only the colour would have left the ring non-compliant for exactly the users who rely on a static indicator. It now matches the animated ring at 6.18:1 / 20.13:1. (4fa1651b2)

### Other Changes

- **Behavior note for hosts that styled the spinner via `--color-fg`:** that coupling was the defect and is gone. Use the new `--color-page-loading-spinner` token instead, and override it in step with `--color-page-loading-overlay` whenever you retone the scrim, so the pair stays above the contrast floor together. The token is optional and intentionally left undefined in the package — the `#fff` fallback is the fix. (4fa1651b2)
- `@takazudo/zdtp` peer floor moved to `^0.5.1`. zdtp 0.5.1 bounds its eager-load state-key gate to a new `READABLE_STATE_KEY_SUFFIXES` registry (`-state`, `-state-v2/v3/v4`) instead of accepting any `-state-vN`; this package already delegated to `EAGER_LOAD_GATE_STATE_FAMILY.matchesKey`, so runtime behavior follows upstream with no code change. Stale prose describing the old open-ended numeric family was corrected in the source docblock, `CLAUDE.md`, `API.md`, and the route-injection ADR. (4a72db50d, c9042f3ed, a61722e40)

## [5.18.0] - 2026-09-06

### Features

- The package-default Design Token Panel builder now declares zdtp's native tier previews, so a host that does not supply its own `buildDesignTokenPanelConfig` gets tier previews out of the box (`3f34e3d08`).

### Bug Fixes

- `design-token-panel-bootstrap` now adopts zdtp's isolated constants and exact activation gates instead of re-deriving them locally. The bootstrap had carried its own copies, which drifted from the package they mirror (`cb2daf973`).

### Other Changes

- Saved Color overrides are now scheme- and mode-scoped. The package-default builder declares separate Default Light / Default Dark identities in `panelSettings.colorMode`, so an edit made in one mode no longer replaces the other mode's default or saved mapping, and returning to a mode restores that identity's saved choice. Palette, Spacing, Font, and Size overrides remain shared across light/dark within the active theme pack (`026497e69`).
- The `@takazudo/zdtp` optional peer requirement moves to `^0.5.0` (was `^0.4.14`), across the 0.4.15 and 0.5.0 upstream releases (`744b5c96c`, `a55182f9c`).
- The `@takazudo/zudo-doc-history-server` optional peer floor moves to `^5.17.2` (`744b5c96c`). As always this names an already-published version and lags the in-flight release by design.

## [5.17.2] - 2026-09-05

### Bug Fixes

- Include configured base paths in `robots.txt` sitemap URLs (`2c989e7`)

## [5.17.1] - 2026-09-04

### Bug Fixes

- A cross-origin `headerNav` entry no longer steals the active-nav highlight. The header's inline script rebuilt its entries from the live DOM via `new URL(a.href, location.href).pathname`, which drops the origin, so an external entry pointing at another site's root contributed `"/"` and exact-matched this site's own root route (`384cfe1d3`, `440e366fb`).
- The client nav now reuses the active item SSR already resolved instead of re-deriving it from `location.pathname` alone. SSR prefers category matching and falls back to path matching; the client knew only the path half, so any page whose category picked an item that URL-prefix matching does not lost its highlight on load (`90b0f2904`).
- The nav repaint now waits until the content band is parsed. The script is inlined inside `<header>`, so at its top-level run the element carrying the section attribute does not exist yet — the repaint fell back to path-only matching and cleared SSR's highlight, and no navigation event fires on initial load to put it back (`76baaf3b1`).
- `navHref` passes an absolute cross-origin URL through untouched instead of concatenating the locale, version, and base prefixes onto it. Beyond producing a dead same-origin href, the mangled result defeated the cross-origin active-state guard above in exactly the locale and base configurations that need it most (`c6fe1bb08`).

### Other Changes

- The nav script's explanatory comments moved out of the emitted bytes into the generator source. The rationale for the fixes above had shipped inline in the `<head>` of every page, growing the script by 1273 bytes of prose; the net cost of the fix set is now +173 bytes (`4f4b73ce5`).
- Update the zfb peer and development dependency family to 2.15.1 (`e54438e96`). This is a documentation-only upstream release — the shipped wasm artifacts are byte-size identical to 2.15.0 and no public API, export, config default, or engine requirement moves.

## [5.17.0] - 2026-09-04

### Features

- The asset page's details side rail can now be collapsed and expanded with a toggle tab (`0eee44478`).

### Bug Fixes

- Route code assets through the shared details side rail instead of their own layout (`bcfd3c0dc`).
- Keep the details card at a fixed width while the rail collapses, so its contents no longer reflow mid-animation (`a052aac2e`).
- Collapse the details rail's grid row rather than only its paint, so the space is actually reclaimed (`856ad6dd6`).
- Stop the prose `dt`/`dd` rules from breaking the Details grid rows (`9422069e2`, `5beb96506`).
- Only inject `/sitemap.xml` when `settings.sitemap` is enabled (`40c89e59a`).
- Give the language disclosure list an accessible name (`597c74828`).

### Other Changes

- Update the zfb peer and development dependency family to 2.15.0 (`d9f5b2f64`). `ts` and `typescript` code fences now resolve to the TypeScript grammar and `tsx` to TypeScriptReact, where both previously fell back to JavaScript highlighting. Token classes stay on zfb's existing semantic-role vocabulary, so themes need no new rules. zfb's content-pipeline fingerprint moves to v3, so the first build after upgrading re-renders cached content.

## [5.16.2] - 2026-09-03

### Bug Fixes

- Asset pages that fall back to the download panel (non-previewable or failed sniff) now render it through the shared media rail layout, so their details and linked-page sections line up with previewable assets instead of stacking. (`19e2166c9`)
- Manifest-backed block images now receive the `p-hsp-lg` inset on their figure, matching the surrounding content rhythm; `zd-enlargeable` and its enlarge button stay gated by the existing eligibility rule. (`b40ffb4c1`)

## [5.16.1] - 2026-09-02

### Other Changes

- Updated the zfb peer and development dependency family to 2.14.3. (`7e79f961a`)

## [5.16.0] - 2026-09-02

### Features

- Added opt-in Markdown/MDX transclusion through `transclude`, plus independent `assetViewerIndexing` controls for search, llms.txt, and sitemap output. (`8145aae41`)
- Generated asset-viewer pages can now be enumerated in sitemaps and indexed in search and llms outputs, with locale, base-path, exclusion, and bounded content-extraction handling. (`5da03612e`, `b48009d7e`, `3de313585`, `76b90bc48`)

### Bug Fixes

- Long unbroken titles now wrap across documentation, home, asset, version, and tag pages. (`f21c6b73d`)
- Asset search excerpts now use bounded reads for large files. (`6c81a13b3`)
- Asset links in llms outputs now honor the configured `siteUrl`. (`67482a1d5`)

### Other Changes

- Raised the optional `@takazudo/zudo-doc-history-server` peer floor to the already-published 5.15.0 release. (`01bd83bc7`)

## [5.15.0] - 2026-09-01

### Features

- Added an accessible language dropdown that scales to every configured locale instead of assuming a two-language site. (`607121e9`)
- Generated locale-owned Claude/Codex resource indexes and Asset Viewer routes for every configured locale, with translated page chrome, locale-preserving links, and safe handling of generated versus authored indexes. (`781fb820`, `8ceca53e`, `44ae7812`, `1e558854`, `5d682bc1`)
- Localized all seven `HtmlPreview` control labels and added per-preview `labels`, `showSource`, and `showViewportControls` overrides while preserving host-provided MDX bindings. (`ffee673f`, `6538184a`)
- Added `loading="visible"` for route-bound `HtmlPreview` instances, deferring iframe markup, scripts, and external resources until the reserved preview area enters the viewport. (`df63d981`)
- Kept auto-height previews synchronized after delayed content changes and viewport reflows, including both growth and shrink. (`df3d4b56`)
- Added escaped, nonblank language and title metadata to generated preview documents, with explicit author `<title>` content retaining precedence. (`2b8b0ee3`, `55e66300`)

### Bug Fixes

- Retained package English strings when a configured locale supplies only partial translations. (`0a3619cb`)
- Preserved an explicit empty `sandbox` attribute in generated HTML so strict opaque previews remain sandboxed as authored. (`c8b1cac7`)
- Increased interactive `HtmlPreview` controls to accessible minimum hit-target dimensions. (`a35f1573`)

### Other Changes

- Enabled Asset Viewer routes now localize automatically for existing multi-locale consumers after a package bump, unless `/${assetViewerRoutePrefix}/` is explicitly present in `defaultLocaleOnlyPrefixes`. (#3820)
- Migration: because the resource indexes are now locale-owned, a resource section only stays default-locale-only when `defaultLocaleOnlyPrefixes` lists its **overview** prefix — `/docs/claude/` or `/docs/codex/` — alongside the sub-section prefixes (`/docs/claude-md/`, `/docs/claude-skills/`, `/docs/claude-agents/`, `/docs/claude-commands/`, and the Codex equivalents). Listing only the sub-section prefixes does not make the section default-locale-only. With the overview prefix missing, the overview index is generated into every configured locale; if that locale directory already holds an authored `claude/index.mdx` without `generated: true` in its frontmatter, the build fails with `resource-docs: refusing to overwrite authored locale index`. Either add the overview prefix, or remove the authored index and move its title, description, and labels to `ZudoDocConfig.translations`. Remove the prefixes entirely for resource sections you want generated in every configured locale. The rule and both ways out are in the Internationalization guide, under Default-Locale-Only Prefixes. (#3820)
- Migration: before building with 5.15.0, remove or rename any authored locale resource overview/category `index.mdx` at a generator target and move custom titles, descriptions, and labels to `ZudoDocConfig.translations`. The generator refuses to overwrite an existing file unless its frontmatter contains `generated: true`. (#3820)
- Updated the zfb peer family to 2.14.2. (`5c5bfd2f`)

## [5.14.0] - 2026-08-31

### Features

- Added the configurable Asset Viewer for files under `public/assets/`, with type-specific viewer pages, raw/download links, linked-from context, and `assetViewerDir`, `assetViewerRoutePrefix`, and `assetViewerExclude` settings. (`45dc50cdb`, `19b8f0599`, `e6e77f790`)
- Added asset authoring entry points for markdown links, the `Asset` and `AssetCode` components, and image caption links, with URL-safe viewer paths and code excerpts. (`2b74f1da2`, `6f22ebb97`, `b883bff41`)
- Added the opt-in Asset Index at `/files/`, with nested native disclosures, file-kind icons, viewer links, file metadata, expansion persistence, and the `assetViewerIndex` setting. (`debdd3cf8`, `bbf10483b`, `177028439`)
- Added the package-owned `run-parallel` command for concurrent development tasks, with signal forwarding, descendant cleanup, and real failure-code propagation, replacing `npm-run-all2`. (`9402ff157`, `3ebfa6e9c`, `dab5d7e07`)
- Added public `@takazudo/zudo-doc/frontmatter` parse and stringify helpers backed by YAML 1.2 parsing and YAML 1.1-safe serialization, removing the `gray-matter` and `js-yaml` 3 dependency chain. (`c07422672`, `49cfb1895`, `bd8ad5be9`)

### Bug Fixes

- Preserved the active navigation state when its header item moves into the overflow menu, while keeping exactly one visible `aria-current="page"`. (`81582a042`)
- Restored deliberate right gutters in tree navigation rows. (`fa6a2074d`)
- Retained package-default Asset Index translations when projects provide partial locale overrides. (`0b1958562`)
- Kept Asset Index disclosure semantics native and aligned leaf-file icons with the first control column. (`295b3d8d0`, `35356dad4`)

### Other Changes

- Locale-owned Claude/Codex resource indexes and automatically localized Asset Viewer routes ship in [5.15.0](#5150---2026-09-01), not in this release. Before moving on to 5.15.0, add `/docs/claude/` and `/docs/codex/` to `defaultLocaleOnlyPrefixes` if those sections should stay default-locale-only — or remove any authored locale resource `index.mdx` and move its title, description, and labels to `ZudoDocConfig.translations`. The 5.15.0 entry has the full migration. (#3820)
- Updated the zfb peer family to 2.14.0, `@takazudo/zdtp` to 0.4.14, and the doc-history-server peer floor to 5.13.1. (`dbe8553c7`, `038870c94`, `95a82f15f`)

## [5.13.1] - 2026-08-28

### Other Changes

- Raised the `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-md-wasm` peer range to `^2.13.1`, and the `@takazudo/zudo-doc-history-server` peer floor to `^5.13.0`. (`c36fd4d0`)

## [5.13.0] - 2026-08-27

### Features

- Added browser-safe route-context payload types, `createRouteContextPayload()`, and a theme-pack registry builder so host applications can render package-default chrome outside the zfb route runtime. (`f25c76b9`, `e5db342e`, `b7221d01`)
- Published theme catalog schema v2 with explicit stylesheet capability metadata and runtime validation. (`169c9103`)
- Added the deterministic, browser-ready `@takazudo/zudo-doc/compiled.css` export, now built with zfb's standalone CSS compiler. (`3258a445`, `211b4e7b`)
- Made theme controls accessible but inactive until hydration completes, with `pendingUntilHydrated={false}` available for direct consumers that can activate earlier. (`2c71e483`, `b2faceb7`)

### Bug Fixes

- Aligned persisted nested-island prop refresh with the router's abort-safe commit boundary, preventing stale navigation data from reaching the live page during Back-navigation races. (`4a0ffce6`)

### Other Changes

- Updated the zfb peer package family to 2.12.0. (`9cf3fd4b`)

## [5.12.1] - 2026-08-24

### Bug Fixes

- Removed the deprecated `string-similarity` runtime dependency from tag auditing while preserving its whitespace-insensitive near-duplicate scoring behavior. (`b5fa7a6c`)

### Other Changes

- Updated the zfb package family to 2.10.1 and raised the `@takazudo/zudo-doc-history-server` peer floor to the published 5.12.0 release. (`b5fa7a6c`)

## [5.12.0] - 2026-08-23

### Features

- Redesigned note-tray cards as responsive, fully linked subgrid layouts that preserve separate tag links and show localized date stamps on wide screens. (`3b0f9301`)
- Added accessible day-number markers to monthly note-tray timelines. (`2d1efb7d`)

### Bug Fixes

- Made numbered note-tray index rows fully clickable with consistent hover and keyboard-focus framing. (`6d729e0a`)
- Limited note-tray metadata in the site tree to created dates instead of also showing updated dates. (`98283c9c`)
- Anchored tagged card frames to their first subgrid row so the border stays attached to the card content. (`b33201e5`)

## [5.11.0] - 2026-08-23

### Features

- Added the `siteTreeNavIgnore` setting so selected site-tree categories can be omitted from sidebar and home-page navigation while their documents remain available. (`2d1aa78f`)

### Bug Fixes

- Aligned grouped note-tray child items with the deeper indentation used by the corresponding expanded layout. (`5bbf365f`)

### Other Changes

- Updated the zfb package family to 2.10.0 and documented `siteTreeNavIgnore` plus quoted date frontmatter guidance in English and Japanese. (`acaa01cf`, `3f15cc2f`, `c484754b`)

## [5.10.0] - 2026-08-22

### Features

- Added first-class multi-package changelogs, including nested package navigation, per-package release pages, bilingual guidance, and the `create-zudo-doc --changelog-packages` option. (`91f179c8`, `302eac4f`)
- Upgraded the zfb package family to 2.9.0 and moved HtmlPreview to the public highlight-only WASM runtime, reducing the emitted WASM payload by about 55%. (`52291ec5`, `2911a651`)

### Bug Fixes

- Hardened nested changelog navigation and added diagnostics when an emitter targets a multi-package landing directory instead of a package release directory. (`302eac4f`, `c4266e4a`)
- Normalized non-pill sidebar current rows in Drift, Hearth, Sakura, Scandi, and Timberline while preserving each pack's nested active treatment. (`7c4e0444`)

### Other Changes

- Added bilingual documentation, publish-contract coverage, and positive browser detectors for the highlight-only runtime. (`b97ef30c`, `92269d49`)
- Added package-test hook headroom for concurrent CI load without changing subprocess deadlines. (`4d1417a9`)

## [5.9.0] - 2026-08-20

### Features

- Added Codex Resources generation for `AGENTS.md`, Codex configuration, custom agents, hooks, rules, and skills, with dedicated parsing and rendering for each resource type. (`666c12059`)
- Added the public Codex Resources plugin and wired it through package settings, presets, `create-zudo-doc`, and generated project configuration. (`752a3fe5a`, `a7fa47906`, `5831cd73e`)
- Added Codex Resources showcase data, navigation, localization, development watching, and complete English and Japanese documentation. (`a4dca1e40`, `1a2e6d5bc`, `f1396e7a1`)

### Bug Fixes

- Added type validation and deterministic fallbacks for malformed skill frontmatter values. (`710a1d225`)
- Made generated Codex Resources frontmatter formatter-stable while preserving YAML string semantics and existing Claude Resources output.

### Other Changes

- Extracted shared resource-documentation helpers while preserving existing Claude Resources output byte-for-byte. (`c9165d5cb`)
- Expanded generator, scaffold, build, and responsive navigation regression coverage for Codex Resources. (`142c11aa4`)

## [5.8.0] - 2026-08-20

### Features

- Added strict anchor validation to the showcase and generated-project link checkers, including source-first validation for scaffolded sites. (`b50bd9aac`, `59127e7fe`)
- Added a published-version guard that prevents release scaffolds from pinning first-party packages that are not yet available from npm. (`4bdc37132`, `8c234c08e`)
- Shipped a complete nav-overflow regeneration path with ejected headers, preserving stable CSP bytes while allowing local nav behavior and class-token customization. (`1b3d501c3`, `721ff37d3`)

### Bug Fixes

- Made nested island props preservation explicit with `data-zd-props-preserve`, preventing opted-out islands from receiving props updates or remount flags during client navigation. (`e75cff084`)

### Other Changes

- Strengthened `docTags` regression coverage so an unselected feature cannot emit either a `true` or `false` config field. (`37dec787c`)
- Updated `@takazudo/zdtp` to 0.4.12 across the package, showcase, and generated scaffold.

## [5.7.0] - 2026-08-20

### Features

- `NAV_OVERFLOW_SCRIPT` is now shipped as a committed, drift-gated literal generated at package build time — its bytes no longer depend on the consumer's bundler, so one published CSP inline-script hash covers every rendering. The frozen output is byte-identical to the previous render-time assembly, so no hash changes with this release (93865aac)
- A `check:nav-overflow-drift` guard now runs in b4push (step 14 of the 29-step suite), CI, the b4push/CI parity manifest, and `prepack`, so any future change to the script's sources fails loudly instead of silently shifting consumer CSP hashes (a9440c2e)

### Bug Fixes

- The mobile drawer no longer keeps a stale section tree and active marker after a same-locale cross-section soft navigation: nested-island `data-props` inside persisted elements are refreshed at the `zfb:before-swap` seam, generalizing zfb's top-level persisted-island refresh. Locale-toggle behavior and header persistence are unchanged (9dd1b77c)
- Islands whose dynamic import is still in flight across a swap now remount from the refreshed props (`data-zfb-island-remount` is set on change), closing a race where the drawer could mount from the pre-navigation snapshot (797e9a8c)
- `prepack` now also gates on `check:search-widget-drift`, so packing from a drifted tree can no longer publish CSP-breaking `SEARCH_WIDGET_SCRIPT` bytes (5103feb3)

### Other Changes

- New mobile cross-section soft-navigation e2e regression spec for the drawer (smoke fixture), with shared drawer helpers (5ac8f536)
- Route-injection parity snapshots re-baselined with full attribution; the file now documents that a further unexplained hash move must be treated as live non-determinism and diagnosed rather than re-pinned (7a607cd5)
- Testing docs aligned with the test-hardening retiering: fast/slow lanes clarified and post-retiering counts corrected (07fff398)

## [5.6.1] - 2026-08-19

### Bug Fixes

- `stripMarkdown` now decodes numeric and common named HTML character references while preserving intraword underscores in identifiers, preventing corrupted plain text in the search index and `llms.txt` output. (634458d2)

## [5.6.0] - 2026-08-19

### Features

- Added a configurable `favicon` setting. It accepts a plain path string or an object form for multiple slots, with slot types inferred from the file extension rather than hardcoded. (0a8376421, ad6ecb8d4, 5d389b887)
- Added a browser-safe `@takazudo/zudo-doc/site-schema` subpath so navigation-tree types and helpers can be imported from client code without pulling in Node built-ins. (303cffbc4, 2dde43bcd)
- Threaded an explicit current-route input through the four active-nav read sites instead of having each one rediscover the path. (9e6461aac, 85aee0625)
- Added a scaffold pin freshness gate that catches a generated project pinning an unpublished `@takazudo/*` version, and wired it into the publish and prepare flows. (2ba9b5d78, 87eafbddd)
- The design-token panel now warns when `designTokenPanelConfigModule`'s routes are fully shadowed by host routes. (f846f1d25)

### Bug Fixes

- Theme-pack bootstrap no longer uses `document.write` — it appends to `<head>` and arms the anti-FOUC latch only while `document.readyState` is `loading`. (192976c7a, 0007c33b3)
- A stub page can no longer decide the whole session's design-token panel config; the DTP shadow diagnostic is now scoped to reader-facing routes, gated on `designTokenPanel`, and its file reads are guarded so it can never fail a build. (1f45c135e, 6c807e6bb, e649d957b, 506b1264d, 904f29f20)
- Empty-string `favicon` and `logo` values are now rejected at config resolution instead of emitting a broken tag. (fbff0f6be)
- `category-meta` resolves `node:fs` / `node:path` at call time, so importing it from a browser bundle no longer fails. (fd220bfd0)
- The search-widget inline script is now generated with esbuild `transformSync` and committed as a prebuilt static literal, guarded by a drift gate. (3f55098be, dbfe84092, f40faab3c)
- The scaffold pin freshness gate reports skipped-with-warning for differing same-core prerelease pins, and no longer has a blind spot when no `next` tag exists. (814a04229, 36dfce205, 86abf4d64)

### Other Changes

- Bumped the zfb family to 2.7.1, including `zfb-adapter-cloudflare`, and asserted a collision-free build. (918bffb75, d6be0800e, be7b507ee)
- Bumped `@takazudo/zdtp` to 0.4.11. (be76be2b8)
- Added a path-filtered A2 no-stub parity gate to PR checks, plus a chrome eval-graph guard and theme-pack write-time link guard. (c5583f116, 54f4e55ea, e77d992df)
- Documented the favicon setting, the site-schema subpath, and the theme-pack embedder link-ordering contract in both EN and JA. (417c3b058, 7b36984f1, d1a80cb32)

## [5.5.3] - 2026-08-17

### Bug Fixes

- Upgraded the zfb toolchain to 2.5.2, which fixes markdown directive nesting across blank lines, collapsed-run recognition on split shapes, fence-state carryover into the sibling scan, and JSX reconstruction swallowing nested line breaks. (f69f5c7b6)

### Other Changes

- Bumped the generated scaffold's zfb pins to 2.5.2 so a fresh project picks up the same fixes. (f69f5c7b6)

## [5.5.2] - 2026-08-16

### Bug Fixes

- Preserve the sidebar scroll position across SPA navigation and island remounts. (7e8130f4b, 63629e73e, 7fadc3308)
- Suppress GFM task-list markers in rendered documentation. (4d9dbf941)

### Other Changes

- Added regression coverage for stale sidebar snapshots and sidebar timing. (5632de06f, 360857d79)

## [5.5.1] - 2026-08-15

### Bug Fixes

- Bumped the `@takazudo/zfb` family (`zfb`, `zfb-runtime`, `zfb-md-wasm`, `zfb-adapter-cloudflare`) from 2.5.0 to 2.5.1 across the root, `@takazudo/zudo-doc`, and the `create-zudo-doc` scaffold pin. This is a bugfix-only patch that settles the autolink-literal regressions introduced when 2.5.0 flipped `gfm.autolinkLiteral` on by default: a link is now unwrapped only when it genuinely is an autolink literal (the shape is matched on the visible text rather than the URL alone, case-folded), nested autolinks inside a link label or author-written MDX JSX are dropped rather than emitted as an `<a>` inside an `<a>`, and footnote bodies are spared. `[https://example.com](https://example.com)` therefore no longer produces invalid nested-anchor HTML — [Takazudo/zudo-front-builder#2388](https://github.com/Takazudo/zudo-front-builder/issues/2388), reported from this project during the 5.5.0 release, is fixed upstream. The same release also makes CJK-friendly emphasis, hard breaks, math constructs, and `markdown.gfm` itself apply consistently at the secondary parse sites (transcluded files, re-parsed directive bodies, and the HTML path), so those constructs no longer behave differently depending on where in a document they appear. (68aa94c5)

### Other Changes

- Raised the `@takazudo/zudo-doc-history-server` peer floor in `@takazudo/zudo-doc` from `^5.4.0` to `^5.5.0`, the routine post-publish catch-up now that 5.5.0 is live on npm. The floor trails the in-flight release by one version permanently and by design. (68aa94c5)

## [5.5.0] - 2026-08-14

### Features

- Bumped the `@takazudo/zfb` family (`zfb`, `zfb-runtime`, `zfb-md-wasm`, `zfb-adapter-cloudflare`) from 2.4.0 to 2.5.0 across the root, `@takazudo/zudo-doc`, and the `create-zudo-doc` scaffold pin. zfb 2.5.0 adds **autolink literals to the conservative GFM default**, so a bare URL written in markdown (`https://example.com`) now renders as a link with no configuration. The preset passes a partial `gfm` object, which inherits the new default — nothing to opt into. CJK-adjacent bare URLs still terminate at the right boundary, because `cjkFriendly` (on by default) wires the autolink boundary fixup. (a898b287)

### Bug Fixes

- Write the dev-server URL bare in the Introduction guide (EN+JA) instead of as `[url](url)`. Under 2.5.0's default-on autolink literals that form emits an `<a>` nested inside an `<a>`, which fails HTML validation. Reported upstream as [Takazudo/zudo-front-builder#2388](https://github.com/Takazudo/zudo-front-builder/issues/2388). (bbbf5d53)
- CSS-shape smoke gate test: strip the leading whitespace BSD `wc -l` pads its count with, so the fake-curl fixture's `case` matches and the test passes on macOS as well as Linux CI. (55b094a0)

### Other Changes

- CJK Friendly reference (EN+JA) now notes that `gfm.autolinkLiteral` is on by default as of zfb 2.5.0, rather than presenting it as something to enable. (bbbf5d53)

## [5.4.0] - 2026-08-13

### Features

- create-zudo-doc: new **Claude skills (writing)** scaffold feature (`--claude-skills-writing`, off by default) — ships the new `zudo-doc-writing` Claude Code skill into generated projects: a doc-writing + navigation-structure guide (plan-the-nav-tree-first workflow, 3-level hierarchy, file-structure-is-navigation, category index pages, `sidebar_position` discipline, frontmatter schema, no-h1 rule, relative `.mdx` links, admonition syntax) that keeps AI-assisted doc authoring from producing chaotic navigation. Independent of the existing "Claude skills (user-facing)" checkbox. (b37e28e5, #3383)

### Bug Fixes

- Corrected stale doc-authoring claims in the writing-rules skill and the Writing Docs guide: the default docs frontmatter schema is `.passthrough()` (custom keys are preserved, not rejected — and a typo'd framework field is silently ignored rather than erroring), and the admonition set includes the `caution` type (the `Caution` component, plus the JSX-only `Important` component). (9acbc838, 3f338647, #3384)

### Other Changes

- Restructured the Claude Skills guide (EN+JA) around the two independent opt-in skill features, and fixed the stale claim that shipped skills are verbatim monorepo copies. (4511619d)
- Template drift check: allowlisted the template-only `zudo-doc-writing` skill (its correctness is guarded by the generator's vitest suite). (821f6602)

## [5.3.0] - 2026-08-11

### Features

- Add the `@takazudo/zudo-doc/catalog` export — a browser-safe theme-pack catalog subpath. `dist/catalog.js` is generated by `scripts/gen-catalog.mjs` from the tsup `onSuccess` chain (after `copy-theme-packs.mjs`, so both read the same validated packs directory) and embeds the pack manifest as a JSON literal, with no `node:fs` import and no filesystem access at import time. That is what makes it importable from a browser app rather than only from a build script. It is generated at build time rather than authored as a `src/catalog.ts` module because tsup has already compiled by the time `onSuccess` runs, so a source-generation approach would ship a missing or stale `dist/catalog.js` on a clean one-shot build. A `check-catalog.mjs` prepack guard and unit tests keep the export from silently 404ing for consumers (2579069)

### Bug Fixes

- Wrap `resolveEnabledPacks` in `gen-catalog.mjs` so a malformed or unresolvable theme pack surfaces as a clean error instead of a raw stack trace during the build (8a6da8a)

### Other Changes

- Bump the `@takazudo/zfb` family 2.2.0 → 2.3.1 across the workspace — `zfb`, `zfb-runtime`, `zfb-md-wasm`, and `zfb-adapter-cloudflare`. The upstream range is additive and bugfix-only: a collapsible desktop table of contents, cross-file markdown fragment validation that survives `resolveMarkdownLinks`, and a dev-server fix for a CSS rebuild loop that produced a visible restyle flash every few seconds. `create-zudo-doc`'s scaffold pins move in lockstep, so a fresh project resolves the same versions (6cfce15)
- Bump `@takazudo/zdtp` 0.4.9 → 0.4.10 and re-date the design-token-panel verification stamps to match (f2b8be2, c10b166)
- Remove the `zudo-doc-online` workspace packages from this repository — they were extracted to their own private repo. The packages were self-contained, so this is a repository-layout change only, with no effect on any published package (f005f0c)

## [5.2.1] - 2026-08-08

### Bug Fixes

- Retry the post-deploy CSS-shape smoke gate as a coherent homepage HTML → referenced stylesheet transaction. The previous curl policy captured one content-hashed stylesheet path and retried that same URL for the full propagation window, so it could never recover when a Cloudflare deployment transition rotated the hash away. The gate now re-fetches HTML on each of 11 bounded attempts, preserves HTML/CSS agreement within each attempt, and retains all three scanner-regression thresholds. Executable fake-network tests cover homepage failures, missing links, stale-hash rotation, terminal diagnostics, and the no-trailing-sleep budget (ea176ec)

## [5.2.0] - 2026-08-06

### Features

- Lazy-load `@takazudo/zdtp` from the design-token-panel island instead of shipping it in the eager islands graph. The bootstrap module is still statically imported (island registration depends on that chain), but the panel bundle itself is now deferred to the first `toggle-design-token-panel` dispatch. A mount-time probe still loads it eagerly when the visitor has persisted panel state — a saved override, an open panel, or an owner-mode flag under the active storage prefix — so a returning user's tweaks apply without a visible delay. Visitors who never open the panel no longer pay for it (2b4e169, d7febe8, 7fad398)
- Add a `--md-table` region to `gen-z-index`, so the z-index tier table in the docs is generated from the same token source as the CSS block rather than hand-maintained alongside it. The bin was rebuilt as testable exports with explicit path and theme-wrapper flags, and gained CLI exit-code coverage (94799b3, adced6a)
- Render the auto-logo as a square icon via a direct-paint SVG renderer, and rasterize it into the committed Tauri app icon. The square recomposition is a separate code path from the wordmark, so the icon no longer inherits the horizontal logo's aspect handling (46a233b, 6a5152a)
- Guard the `target-manifest` test fixture as `check-pin-parity`'s sixth surface. The fixture models the published shape a real `create-zudo-doc` consumer gets, but its `@takazudo/zudo-doc` pin is documentary — the slow test extracts a packed tarball rather than resolving from the registry, so drift there was invisible to the test suite. It had silently fallen a full major behind (8e497f3)
- Exclude fenced code regions when scanning for `GENERATED:Z_INDEX` markers on the markdown surface, so a doc page can reproduce the marker verbatim while explaining the generator. Fence detection follows CommonMark rather than a `trim()` approximation: the three-space indent cap, same-character and length-matching closers, info-string lines that do not close, and unterminated fences are all honoured. The CSS surface is unaffected — the behaviour is gated on the call site, not sniffed from the marker text (bc861c1)

### Bug Fixes

- Ship a placeholder `src-tauri/icons/icon.png` in the `tauri` feature template. Without it, `tauri::generate_context!()` panics at compile time — so **every** project scaffolded with `--tauri` failed to build, even with `bundle.icon: []` and `bundle.active: false`. The host repo was fixed earlier but the generator template was not. The template ships a neutral 32×32 RGBA placeholder rather than this project's brand mark, allowlisted against the template-drift check for that reason (70dead5)
- Count `GENERATED:Z_INDEX` markers only where they appear as structural markers, not wherever the text occurs. A doc page that quoted the marker in prose was misread as a duplicate and failed validation. Counting and locating now derive from a single scanner, which closes a latent corruption path: had only the count been tightened, a quoted marker appearing *before* the real one would have passed validation and then become the splice position (32f786f)
- Treat a fence opened on a list-item line (`- ` + backticks) as a real fence. Missing this was not a harmless false negative — the item's closing fence, indented to the content column and carrying no list marker, was then read as a *fresh* opener that swallowed the real marker pair below it (dda487a)
- Bound a closing fence by its opener's content column rather than a flat three spaces, so a fence opened after a wide list marker (`10) `) is closed by a closer at column 4. Previously the fence never closed and hid the real markers behind a missing-marker error (d5dd4cf)
- Narrow the design-token-panel persisted-state probe to non-empty envelopes. It previously triggered the eager panel load on key *presence*, so an empty `{}` envelope — which carries no overrides to restore — fetched the bundle for nothing. It now triggers unless the envelope is provably empty (`{}`, `[]`, `null`), and stays schema-agnostic: it parses for emptiness without learning the format (a8beb3b)
- Register the resolved per-instance toggle channel alongside the shared one in the pre-import listener, so a host that configures `PanelConfig.toggleEvent` — or dispatches zdtp's per-instance channel — can trigger the initial dynamic import. The instance channel is *replaced* rather than accumulated across theme-pack and colour-scheme changes, so a stale channel from a pack the visitor has left can no longer trigger a load (7cf7cc4)
- Realign the `target-manifest` fixture's `@takazudo/zudo-doc` pin with the scaffold's `ZUDO_DOC_PIN`. It had been hand-bumped twice and then went unmaintained across four minor releases — the signature of a missing guard, which this release also adds (8c239f7)
- MDX-escape the Role cells in the `gen-z-index` markdown table, so a role description containing MDX-significant characters does not break the page (d4f5317)
- Drop the unused `cdn.jsdelivr.net` grant from the CSP `font-src` directive. Nothing loaded fonts from it (3c108b3)
- Guard `matchAll` capture groups for `noUncheckedIndexedAccess` (d5833eb)

### Other Changes

- Extract the release script's `ZUDO_DOC_PIN` rewrite into a testable helper that updates **both** the scaffold constant and the `target-manifest` fixture in lockstep. Previously the release step rewrote only the scaffold, which is what let the fixture drift in the first place. The helper takes a repo root so tests can drive it against a temp tree, validates both files before writing either, and fails loudly rather than silently no-opping. Its tests spawn the real CLI in the exact form the shell step uses, plus assertions that read the release script itself — so a silent revert to inline rewriting fails the suite (35b07bc, 471547a)
- Bump the `@takazudo/*` toolchain to current, keeping first-party pins out of the dependency-bump path (those belong to the release flow) and syncing the scaffold's zfb pins for pin parity (49d5d4c, 039f8df, 972fc5e)
- Prove the zdtp payload left the eager islands graph with a build-output assertion, and cover the persisted-state probe path end-to-end in the e2e suite (ef2e567, e0c7ceb)
- Rewrite the `claude-skills` allowlist rationale as defense-in-depth, and reword the peer-floor advisory so it no longer reads as an outstanding chore — the floor lags a release permanently and by design (159fd9d, 15117a5)
- Re-baseline the A2 no-stub parity hashes, and merge the `icon.ts` shapes imports into one statement (a5bafd3, f04e1dd)

## [5.1.1] - 2026-08-05

### Other Changes

- Adopt the `^5.1.0` floor for the `@takazudo/zudo-doc-history-server` peer dependency, now that 5.1.0 is published. This floor lags a release by design: the showcase resolves the peer from the npm registry under `--frozen-lockfile`, so it can only ever name an already-published version — pointing it at an in-flight release would make the lockfile unresolvable and deadlock both CI and the publish workflows. It is therefore adopted after the fact rather than during the release (d53bd11)
- Retire the `l-bump-deps` maintainer skill and fold what it knew into `RELEASE.md`. It carried a hand-written six-entry pin map that had drifted from the code: it still described zfb as "stable 1.x" (the project is on 2.1.0), and two of the six locations it listed now derive their expected versions from the root `package.json` rather than hardcoding them, so they needed no manual edit at all. `check:pin-parity` already enforces every pin location authoritatively, so the runbook now describes the cycle as "bump, then run the check and fix what it names" — a form that cannot rot the same way (a1d8c96)

## [5.1.0] - 2026-08-05

### Features

- The code-block **wrap lines** toggle is now remembered. It previously lived only in a DOM class, so it was lost on every browser reload — awkward in the doc-writing loop (`pnpm dev` → edit MDX → reload → wrap is off again). Wrap is now a **page-wide** preference persisted in `sessionStorage` under `zudo-doc-code-wrap`, restored on initial load and after SPA navigation. Two consequences worth knowing: toggling any wrap button now wraps **every** code block on the page rather than just that one, and the choice is scoped to the browser-tab session rather than kept forever. Per-block persistence was rejected deliberately — every candidate key (block index, code content hash) is invalidated by editing the document, which is the exact flow the feature exists for (ae0b1db, #3270)

### Bug Fixes

- The wrap toggle no longer appears on code blocks that comfortably fit. Wrapping removes the very overflow that decides whether the button is offered, so the previous "keep visible while active" rule would have revealed a toggle on every short block once the page-wide preference was switched on. The unwrapped measurement is now cached on the element and reused while wrapping is active (ae0b1db)
- A code block inside a closed `` panel no longer loses its wrap toggle permanently. Such a `<pre>` is `hidden`, so it has no layout box and measures `0/0` when the enhancer first sees it; caching that as "does not overflow" froze the block, because the wrap guard then stopped it ever re-measuring. On a page whose only overflowing block lives in a tab, that left no way to turn wrapping back off. A zero-size reading is now treated as *unknown* rather than *fits*, and the stored preference is deferred until the block has been measured while visible — the `ResizeObserver` applies it on the frame the panel gains a layout box, which is before paint, so the wrap still lands without a flash (912ee02)

### Other Changes

- Real-DOM regression coverage for the wrap preference: a new unit suite executes the actual enhancer init script under happy-dom (default-off, restore-on-load, page-wide sync, persistence of both states, the fitting-block and tab-panel visibility rules, observer settling, and graceful degradation when storage access throws), plus three Playwright specs covering reload persistence, a tab opened after wrap was restored, and a block that never overflows (912ee02, ae0b1db)

## [5.0.1] - 2026-08-04

### Bug Fixes

- `setup-doc-skill.sh` no longer skips a tracked skill whose global symlink is already correct. The idempotency check compared the literal string stored in the existing symlink against a target built from `MAIN_PROJECT_DIR`, which is derived from `git worktree list` and is therefore always the **physical** path. When the project or any parent directory sits behind a symlink — a symlinked `$HOME`, a symlinked checkout, or macOS's `$TMPDIR` (`/var` → `/private/var`) — the two forms name the same directory but differ as strings, so the script mis-read its own correct link as foreign and printed a spurious `already links to ...` warning instead of no-opping. It now compares where the link actually lands, via a portable `physical_dir` helper (`cd` + `pwd -P`, since stock macOS ships no `realpath(1)` and BSD `readlink` has no `-f`). The dangling-symlink replacement path and the D4 safe-link policy are unchanged — nothing the script does not own is ever claimed or deleted (b6a226c, 76a39c0)
- Harden that same helper against unresolvable directories: it now falls back to its raw input on any resolution failure. An unreadable directory made `cd` fail and the subshell yield an empty string, so two different unreadable paths both collapsed to `""` and compared equal, which would have silently skipped a link that should have been created. `cd`'s permission-denied output is suppressed (76a39c0)

### Other Changes

- Add a regression test that reaches the skill directory through a deliberate symlinked alias, so the defect above reproduces on Linux as well. The original bug was invisible to CI because only macOS symlinks `$TMPDIR`; the test was verified to fail against the pre-fix script (b6a226c)

## [5.0.0] - 2026-08-04

### Breaking Changes

- The `@takazudo/zfb` family peer range moves from `^1.1.0` to `^2.1.0`. Consumers must upgrade `@takazudo/zfb`, `@takazudo/zfb-md-wasm`, and `@takazudo/zfb-runtime` in lockstep; `@takazudo/design-token-lint` also moves from 1.x to 2.x (d23e47a8, fb91919f)
- The `githubAutolinks` feature and its `githubAutolinksRepo` setting are removed. A project still passing `githubAutolinksRepo` now fails at runtime with an explicit rejection rather than silently ignoring it, and the config shim likewise rejects zfb 2.0.0's removed `githubAutolinks` key (3d4a8ca7, 4c03befc, 255676da)
- `strictContentBridge` is enabled by default in this repo's config and re-points the b4push/CI wiring — a content-bridge fallback now fails a plain `pnpm build` instead of only tripping the allowlist-gated b4push step (#3234, d3035f68)
- The shared base `tsconfig` flips its JSX mode to `react-jsx` with `jsxImportSource: preact`, and `@types/react` is dropped from the scaffolded devDependencies. Projects that relied on the React typings being present must add them back explicitly (#3182, 705c3957, be91c050)

### Features

- Desktop TOC visibility toggle — a new `tocToggle` setting adds a prepaint-backed show/hide control for the desktop table of contents, wired through the generator, the showcase, and the sidebar fixture, with e2e coverage. The claim is scoped to default-TOC pages (c5a26102, 3f851196, ed1f6887, 304ce68d, 409b0bfe, 5301b011)
- New `entryDocSlug` and `headerNav` versioned config fields, letting a versioned site name its entry document and carry version context through header navigation (#3217, 0d42ffbd, e56c4dee)
- Version switcher now recomputes its disabled state across SPA navigation — each page emits an unavailable-version payload into the swapped content and the switcher rewires on `after-swap` (faa0e8aa, d2a3fccf)
- GFM task lists and footnotes are now enabled as a preset default (31c1f253)
- `strictContentBridge` added as a shell passthrough field so downstream projects can opt into the strict content bridge from their own config (725febec, c1432ffa)
- Theme packs gain a catalog-wide `(pointer: coarse)` scroll fallback for fixed-attachment layers, and the pack validator now accepts top-level `@media`-wrapped pack-scoped rules (ee973b27, 594b0486)
- `create-zudo-doc` ships a default `public/` favicon set in the base template, with an SVG favicon link emitted ahead of the `.ico`/`.png` entries (a9d100bc, 19d11f8d)
- The safelist checker gains a `safelist-ok` marker escape hatch plus honest remediation text (150925a4)

### Bug Fixes

- Restore desktop TOC sticky scroll-follow, with an e2e regression guard (ab25912a, ac7d3fc0)
- Version availability is now computed from real route generation rather than an approximation, and `unavailableVersions` is computed for both version switchers (01409a94, a820304b)
- An absent version-availability payload now leaves the disabled state untouched instead of clearing it, and the switcher rewire is deferred to `DOMContentLoaded` (6593e0c0, d5d6b586)
- Thread `currentVersion` into the `CategoryNav` / `CategoryTreeNav` / `SiteTreeNav` wrappers so versioned sites link correctly from nav cards (ddeaa6da)
- `entryDocSlug` is optional and locale-aware in the versions page (20890f21)
- The zfb config shim re-exports `zfb/config` instead of hand-copying its shape, and shim-shape validation is now AST-based rather than substring matching, closing three false-negative paths (#3239, #3241, 213f4e5a, ea109c66, 70ad667c)
- Restore public API back-compat on the versioning deps/node shapes (416baef2)
- `claude-resources` excludes build directories by basename at any depth rather than only at the top level (6e830dc4)
- Long delimiter-free inline code identifiers now wrap instead of overflowing (62679947)
- Rename the TOC island helpers to avoid an island marker-name collision (7c29a6ca)
- Resolve package-only dependencies in the packed-tarball slow fixtures (df23d982)

### Other Changes

- Academia theme pack readability pass: low-opacity rest-state link underline and 0.9rem code blocks (8dbb8f46)
- Restructure the `CLAUDE.md` hierarchy and fix seven accuracy defects surfaced by the refactor self-review (#3167, fd2124ba, ed8917a4)
- Repository cleanup — remove six unused dependencies and two dead files, delete host-side source superseded by package-owned equivalents, drop finished-epic scratch/report directories, and correct stale references in the README, config, and b4push skill (332c8406, 6d2f90dd, a40bc5fd, c035c76d, 7869d45b)
- Record the Tauri Mode 1 CSP verification result and put the icon prerequisite before the build command in the Tauri docs (4a45c00f, 532eb81e, 8a93286e)
- Test coverage: dogfood snapshot plus e2e fixture/spec coverage for the version-link family, an SPA-navigation guard for the version-switcher disabled state, a wider A2 fixture covering headings/task lists/footnotes/directives, and the locked favicon set mirrored in the target manifest fixture (#3219, #3245, 1a73989b, fab8568d, 0310c8fb, 94e09ceb)
- Documentation corrections for the content-fallback guard wiring, the e2e fixture-setup fast path, and the safelist-ok example (9047c389, 2bb9a1e1, 70d69842, 66ad3101, 100761b3)

## [4.5.0] - 2026-08-02

### Features

- `setup-doc-skill.sh` now links a site's own tracked skills into the global skills directory — after generating the doc-lookup skill it discovers every `.<target>/skills/*` directory containing a `SKILL.md` and symlinks it too, resolving sources through `MAIN_PROJECT_DIR` so the links survive worktree removal. Linking is non-destructive: it no-ops when already correct, replaces a dangling symlink, and warns and skips a real file, directory, or a symlink owned by something else. Pass `--no-link-tracked-skills` to opt out (#3156, c8d9b44)

### Bug Fixes

- Stop doubling the `-wisdom` suffix when deriving the doc skill name — a project already named `*-wisdom` (or exactly `wisdom`) now derives its skill name verbatim instead of producing e.g. `zudo-test-wisdom-wisdom`. When the corrected rule shortens the name, the script prints a migration warning naming both directories, the `.gitignore` update, and the cleanup commands; it never deletes anything automatically (#3154, 7edc219)
- Align `create-zudo-doc`'s `.gitignore` emission with the same suffix-aware rule, so a `-wisdom`-suffixed project no longer gets a doubled ignore entry that matches nothing (#3155, a5ccb5f)
- Widen the migration warning's trigger — it previously fired only when a legacy doubled-name directory was on disk, silently missing a project whose `.gitignore` still named the doubled skill but whose legacy directory was never generated. It now also detects stale ignore rules and a leftover global symlink, fires on any of the three symptoms, and prints only the steps that apply (dbbcb99)
- Treat only an actual symlink as the stale global link — a real file or directory at that path is no longer labelled a stale symlink, and no longer draws an `rm -f` suggestion against a user-owned path (7671374)

### Other Changes

- Pass `--no-link-tracked-skills` on this repo's own `setup:doc-skill*` scripts, since the monorepo's skill directories would otherwise leak into the maintainer's global skills directory. Generated projects deliberately keep auto-linking on (#3157, 7b93206)
- Add a cross-artifact skill-name-parity regression test that scaffolds a project, runs its `setup-doc-skill.sh`, and asserts the directory the bash-side derivation creates matches the `.gitignore` entries the TypeScript-side `deriveDocSkillName()` emits — closing the gap where the two hand-mirrored derivations could drift undetected (#3158, 533769b)
- Strip an inherited `SKILL_NAME` from the setup-doc-skill test environment, so a developer or CI shell export can no longer rename the directory the assertions look for (d89e7e6)
- Re-baseline the route-injection parity hashes (#3140, 5be6685)
- Adopt zfb v1.0.0 stable across every pin site, then bump the zfb family to 1.1.0 (0034871, cab6636)
- Retarget the `l-bump-deps` skill at the stable zfb 1.x line (f60d5d6)

## [4.4.13] - 2026-07-30

### Bug Fixes

- Kill the flash of the default look on soft navigation with theme packs — the matching pack stylesheet link is now injected into the incoming document before zfb's SPA head swap, so the already-loaded link persists instead of being removed and refetched (da3c9d9)

### Other Changes

- Lock in theme-pack link non-removal across SPA navigation and history traversal with e2e coverage (a6dbcfd, 1cee0df, 8615097)
- Bump the zfb family to 0.1.0-next.99 (d48d2e1)

## [4.4.12] - 2026-07-30

### Bug Fixes

- Restore EN `/docs/reference/design-token-panel` rendering — the page shipped its whole body as a single `<pre data-zfb-content-fallback>` blob due to a byte-offset-sensitive upstream zfb bundler bug, worked around with an exact-equivalent rewording (c3d9c78)
- Re-inject the mermaid enlarge button after a theme re-render (5b9a655)
- Close the bare same-page fragment guard hole in the link checker (ab2fea6)

### Other Changes

- New `check:content-fallback` build gate: fail the build when any built page ships a content-fallback blob, wired into b4push and the build-site jobs of all three CI workflows (a0e4361, 945c392)
- Record Takazudo/zudo-front-builder#2186 as the content-fallback guard's upstream tracking issue and retirement condition (6cee4ca)
- Bump the zfb family to 0.1.0-next.98 and add routes-src exports (8143de0)

## [4.4.11] - 2026-07-28

A maintenance release: CI post-deploy gate reliability, the `packages/zudo-doc` dev loop, and documentation. The published package artifacts are unchanged — the build path still cleans exactly as before.

### Bug Fixes

- Keep `packages/zudo-doc` declarations alive during dev. `tsup --watch` ran with `clean: true` and `dts: false`, so a dev session wiped `dist/` and regenerated no `.d.ts` at all (285 → 0). `dev` now pairs `tsup --watch` with a `tsc --watch` declarations pass, and only non-watch builds clean (a705fca1f, #3126)
- Widen the post-deploy smoke-gate retry window so slow asset propagation no longer turns a green deploy red, and split the CSS-shape action's HTML fetch from its link grep so a failure names the URL that died instead of surfacing a bare curl exit code (960ff3e3f, #3123)
- Give the six post-deploy gate steps a failure branch naming the URL and curl's exit status. Under `set -euo pipefail` a persistent 404 aborted at the assignment, so the `::error::` annotation was unreachable — the exact diagnosability gap the gate was meant to close. Gate-carrying jobs raised to `timeout-minutes: 15` so a job timeout cannot pre-empt the annotation (5f2266eaf, #3124)

### Other Changes

- Document the `run-p` dev-session cascade as accepted behaviour. One watcher exiting non-zero tears down all of `pnpm dev`, because `run-p` aborts its siblings and the zudo-doc watchers are themselves a nested `run-p`. Records the trigger set (including that `tsup --watch` exits on a failed *first* build while `tsc --watch` does not), the `EMFILE` vs `ENOSPC` inotify limit distinction, and why `--continue-on-error` is the wrong remedy (b9d7d5a29, 23f0deac1, #3129)

## [4.4.10] - 2026-07-28

### Bug Fixes

- Widen the sidebar resizer hit area so the handle straddles the scrollbar instead of hiding behind it (d68656b38, #3117)
- Report the sidebar's rendered width in `aria-valuenow` instead of the unresolved `--zd-sidebar-w` custom property, which reported the minimum width until the first interaction (c8393179e, #3120)
- Compensate for the pointer grab offset when dragging the sidebar resizer, so the edge no longer snaps to the cursor on the first pointer move (c8393179e, #3121)
- Replace inert numeric spacing utilities with arbitrary values (f0b50a987)
- Narrow the regex captures in the resizer geometry parity test so it type-checks under `noUncheckedIndexedAccess` (e3a6c608e)

### Other Changes

- Add e2e regressions covering the theme card width clamp and the resizer straddle geometry (3f09ff5b6)
- Tighten the narrow-viewport clamp tolerance so the test can actually fail on a regression (d5f0888b0)

## [4.4.9] - 2026-07-27

### Bug Fixes

- Fixed a build failure that made every `docHistory: false` project unbuildable with `Could not resolve "@takazudo/zudo-doc-history-server/exclude"`. The chrome graph's `doc-history-area` imported that subpath at module top level, and because the chrome graph is always bundled, esbuild had to resolve it on every build — even though `@takazudo/zudo-doc-history-server` is an *optional* peer that a doc-history-off project never installs. A regression introduced in 4.3.0 by the exclude-filtering work. The canonical matcher now lives inside `@takazudo/zudo-doc` and both consumers import it relatively; `doc-history-server` keeps its own copy and its published `./exclude` export (it is a standalone dependency-free Node server/CLI and cannot depend back on the framework package), with a source-identity parity test pinning the two copies together (5dc2a2bec)
- Restored `@takazudo/zudo-doc-history-server` to the `docHistory` feature block in the generated scaffold's `package.json`. It had been promoted to an unconditional base dependency purely to work around the resolution bug above; with that root cause fixed, a doc-history-off scaffold no longer needs the package at all. The scaffold test now asserts docHistory-OFF ⇒ absent so the workaround cannot silently creep back (5d5d0ad1a)
- Widened the release script's pin-rewrite regex to accept both pin spellings (bracket-assignment and object-literal-key). It previously matched only the colon form, so moving the pin into a conditional block would have failed the following release with `could not locate ... pin` (5d5d0ad1a)

### Other Changes

- Added an optional-peer reachability guard that walks the real injected doc routes and reports any optional peer reachable from the always-bundled graph. This bug class has now shipped three times and nothing else catches it — unit tests import from source, and this repo's own build installs every optional peer. The guard also resolves package self-imports back to source through the exports map rather than treating them as external, so the walk crosses the `@takazudo/zudo-doc/*` boundary instead of stopping at it (5dc2a2bec, cd6bd9516)
- Made cold checkouts self-healing. A tree installed with `pnpm install --ignore-scripts` has no `dist/` for the workspace packages, so `zfb` could not even load `zfb.config.ts` (it imports `@takazudo/zudo-doc/config`, which resolves through `dist/config.js`) and `check` / `build` / `check:pages` / `test:packages` all failed before a single line was edited. A new `ensure:workspace-build` prerequisite now runs ahead of those commands and as a `b4push` preflight, building the two workspace packages in their mandatory order (c63615d90)
- Made that build guard check every literal `./dist/**` target declared in each package's `exports` map instead of a single sentinel file. A `tsc` declaration pass killed partway leaves some `.d.ts` written and others missing — a state the sentinel pair accepted, so the next command failed on a missing subpath instead of self-healing. Deriving completeness from the manifest keeps the check correct as exports change and leaves no hand-maintained list to drift (833b9110e)

## [4.4.8] - 2026-07-27

### Bug Fixes

- Corrected the color roles of the generated hero logo (`AutoLogo`, rendered when `logo: "auto"` — the default for every fresh scaffold), which were inverted relative to the intended design. In dark mode the tile rendered a foreground-filled interior with a dark center disc and a light glyph; it now renders a page-background interior with thin light frame lines, light corner rays, a light disc, and the glyph knocked out of that disc. Light mode is the exact inverse. Both roles are theme-driven tokens, so the fix applies to every color scheme and theme pack at once (31535b6f8)
- Fixed the same inversion in the SVG produced by `zudo-doc eject logo`, which serializes the identical shape data through a luminance mask and so baked the wrong silhouette into the ejected asset. Note that the ejected variant's tile interior is transparent where the live component paints an opaque page background — an inherent limitation of the one-color CSS-mask path, and visually identical over a flat page background (31535b6f8)

## [4.4.7] - 2026-07-27

### Bug Fixes

- Corrected the admonition-title syntax documented in the generated project's `CLAUDE.md`: it now shows the supported bracketed form (`:::note[Custom Title]`) and explicitly names the Docusaurus-style `{title="..."}` attribute as unsupported. The attribute form either fails the build with `ReferenceError: title is not defined` or silently drops the title, and the runtime error never points back at the directive that caused it (a1dfc8460)

## [4.4.6] - 2026-07-25

### Other Changes

- Bumped the zfb family (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`, `@takazudo/zfb-md-wasm`) to `0.1.0-next.96`, including the generator's scaffold pins and the zfb-md-wasm release-contract test version; the `?url` resource-import shape introduced in next.94 is unchanged (a63735de3)
- Adopted the published `4.4.5` lockstep floor for the `@takazudo/zudo-doc-history-server` peer and the target-manifest test fixture's `@takazudo/zudo-doc` pin (a63735de3)

## [4.4.5] - 2026-07-25

### Bug Fixes

- `create-zudo-doc` now scaffolds `@takazudo/zudo-doc-history-server` as an unconditional dependency, so a generated project installs cleanly regardless of which features were selected (7ace05fdb, ed8d16f0c)
- Gated the content-band flex gap to the `xl` breakpoint so mobile content spacing is symmetric; the fix is scoped to the default TOC wrapper and leaves the band gap unconditional elsewhere (f4a316d79, be9174a1f)

### Documentation

- Added an SEO/OGP + sitemap guide and a matching `seo` tag (ae249ab51)
- Reframed markdown-feature config documentation around the `zudoDoc()` preset instead of hand-wired plugin config, across `admonitions-preset`, `ruby`, `github-autolinks`, `link-validation`, `toc-export`, and the group-B pages (bd4583827, c03f0f615, 537237797)
- Rewrote the external-links page around the real `markdown.externalLinks` config (3efde3f8f)
- Corrected engine-contract accuracy for code-enrichment, code-title, and transclude — `wordHighlight`, title-bar dedup (code-title is core), and dropped the wikilink claim (ac8d3bc21)
- Fixed accuracy drift on `heading-links`, `cjk-friendly`, `image-dimensions`, and `reading-time` (d19bed14a)
- Reconciled the markdown-features index table with the Wave-1 outcomes (1b1a2d7af)
- Fixed guide accuracy drift across `configuration`, `footer`, `custom-components`, `i18n`, and `tags` (a295c0c93)
- Removed the stale MSW mock section and fixed file references in the AI assistant guide; dropped the dead `PUBLIC_ENABLE_MOCKS` env-var row from the ai-assistant-api reference (9a0368a93, 94000db09)
- Fixed component docs: admonition count, `maxDepth` claim, `sidebar_position` collision, and SiteTreeNav's MDX availability, stale example, and missing prop (c1d5664f0, ac0fab3f3)
- Documented that header search is array-configurable, corrected search-engine naming, and de-staled the preset-generator heading and getting-started page (f34db2ef7, 91f86b293)
- Corrected the b4push step count and a `paths()` overclaim in the develop docs, including the link-checker's 23 steps and allowlist (278d96c47, 58ca16de8)
- Added reciprocal See-also links between the image-enlarge and mermaid page pairs (1f55b165f)

## [4.4.4] - 2026-07-23

### Other Changes

- Bumped the zfb family (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`, `@takazudo/zfb-md-wasm`) to `0.1.0-next.94`, including the generator's scaffold pins and the zfb-md-wasm release-contract test for next.94's `?url` resource-import shape (52c7f50f9, 46d854315)

## [4.4.3] - 2026-07-23

### Other Changes

- Bumped the zfb family (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`, `@takazudo/zfb-md-wasm`) to `0.1.0-next.92` and first-party floors to `^4.4.2` (edcd4ab2f)

## [4.4.2] - 2026-07-22

### Other Changes

- Bumped the zfb family (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`, `@takazudo/zfb-md-wasm`) to `0.1.0-next.91` and first-party floors to `^4.4.1` (b9ef3f357)

## [4.4.1] - 2026-07-22

### Bug Fixes

- create-zudo-doc: removed the unused `@takazudo/zfb-adapter-cloudflare` dependency from the generated scaffold — fresh projects no longer install an adapter they never reference (eabda6fc2)

### Other Changes

- Bumped first-party `^4.0.0` dependency floors to `^4.4.0`: the `@takazudo/zudo-doc-history-server` peer floor in `@takazudo/zudo-doc`, and the target-manifest test fixture's `@takazudo/zudo-doc` pin (84d592cea)

## [4.4.0] - 2026-07-22

### Features

- Theme Batch 5 adds 10 new theme packs — academia, bauhaus, blueprint, botanica, eink, riso, sakura, scandi, tidepool, and timberline — bringing the catalog to 31 packs, each with full admonition/code/sidebar coverage and a rendered WCAG contrast audit (29bb3497f, 12665cdf1)
- A new `logo` setting renders a generated "auto" home-hero logo by default, alongside a `zudo-doc eject logo` CLI subcommand for taking full ownership of the logo markup (a2ba5188a, 3cedbee04)
- `scripts/theme-a11y-audit.ts` adds a rendered per-pack contrast audit tool, now wired into the nightly exam and documented for theme authors (4c969cd4a, 8ed913f9d)
- The top-page Tags section now renders tag chips, and the home hero gained a `heroLink` prop with an inline extras row (55be502c2, fc865e6be)
- Header, sidebar, overflow-dropdown, and doc-pager non-active nav elements now consistently turn accent color on hover/focus, with a shared class-token source of truth for the header nav (fafecc154, 274a8641f)

### Bug Fixes

- Resolved 10 rendered-a11y audit findings across 5 existing theme packs, plus follow-up contrast fixes for blueprint/sakura/tidepool and five additional deep-review findings (b694708dc, 2c2dcc858, 12f7964f9)
- Theme-CLI config scanning now correctly decodes `\uXXXX`, `\u{...}`, and `\xXX` escapes (2e58e3dc0)
- The default title-rule border is reset only where a theme pack owns its own title styling, keeping custom pack titles from double-bordering (9043b9439)
- Doc-history anchors now point at the actual generated heading slugs (9e3e62655)

### Other Changes

- Re-baselined the route-injection parity test's normalized-HTML sha256 snapshots twice this cycle, attributing every changed byte to its originating merged PR (5e46831d4, 4fd642c3b)
- Bumped the `@takazudo/zfb` family to `0.1.0-next.90`
- Expanded English and Japanese documentation for the logo/eject-logo feature, the Theme Gallery (31 packs), and the hover-accent interactive color rule

## [4.3.0] - 2026-07-19

### Features

- Syntax highlighting is now driven by semantic design tokens across document code fences and `HtmlPreview`. Browser previews lazily load the public zfb WASM highlighter, existing color schemes inherit compatible semantic aliases, and project-owned Shiki dependencies and theme-name configuration are no longer required (178f23321)
- Home pages can opt into the wide content layout with `home.wide`; the setting applies consistently to package-owned root and localized home routes (d068ac346)
- Doc history can exclude selected pages through configuration, with matching behavior threaded through rendering, history generation, package settings, and generated-project configuration (e18c2e528)
- The Hearth theme now provides complete admonition icon coverage (736c6c5e1)

### Bug Fixes

- Frontmatter status pills now meet WCAG contrast requirements across every shipped theme pack, light/dark mode, and semantic role while preserving their tinted backgrounds (2986d87c4)
- The showcase now consumes the package-owned theme contract correctly and emits literal semantic z-index utilities (2ca79ca6b, 8fb517df6)
- Theme-pack font validation is stricter, and the generated setup skill resolves main-worktree paths reliably (f9dd94d53, 4c2a508bb)

### Other Changes

- Expanded English and Japanese documentation for syntax-token migration, wide home layouts, doc-history exclusions, theme development, and network exposure caveats
- Added browser-level highlighting coverage, exact pill contrast checks, settings parity tests, and compatibility-contract guards

## [4.2.1] - 2026-07-19

### Other Changes

- create-zudo-doc: the shipped `zudo-doc-version-bump` skill's changelog guidance is now default-language-aware — its primary/secondary subsections are framed around default-language vs. other-locale and present both EN/JA heading sets, so a `defaultLang: "ja"` scaffold whose primary changelog page seeds `## 未リリース` gets guidance that matches the page in front of the reader (9fda96a6)
- create-zudo-doc: the shipped `zudo-doc-design-system` skill gained a "Palette index convention" section under Tier 1, reconciling the frontmatter's palette-index promise with an actual body section (166daedb)
- Tests: documented the scaffold-skill guard's by-design gaps — DENYLIST is a hand-maintained path-idiom guard that complements (not duplicates) the scaffold-refs integration guard — and retitled a stale parity describe block to reflect its byte-mirror mechanism (c7015fc6)

## [4.2.0] - 2026-07-18

### Features

- HtmlPreview gains a `fullHeight` opt-in prop for full-height embeds (18246fb7)
- HtmlPreview gains `externalStyles` / `externalScripts` / `preflight` / `showResources` props for embedding and disclosing external resources (20c679ed)
- New `DOC_HISTORY_SKIP_POSTBUILD` env var skips only the postBuild dropdown JSON step, leaving the preBuild Created/Updated/Author manifest intact (9234443c)
- Scaffolds with docHistory enabled now emit a `dev:network` script for LAN access (e0c0f9f6)
- The four preset-only config fields are now mirrored onto `CreateOptions` for scaffolding parity (a97ee2d0)

### Bug Fixes

- create-zudo-doc: the doc-history-server now starts alongside zfb dev when docHistory is enabled (7efda47e)
- create-zudo-doc: disable pnpm 11's `minimumReleaseAge` gate in scaffolds, and warn about a parent workspace's gate when skipping the nested pnpm-workspace (1b3fe1a0, 27375853)
- create-zudo-doc: ship claudeSkills content from `templates/`, not the monorepo root (103082e8)
- setup-doc-skill: resolve nested-subdir symlinks, make SKILL.md commands runtime-conditional, and detect a `format:md` script name (5b4a6416, f58ab17e)
- generator: add `.zfb-build/` to the generated `.gitignore`, and sync the tauri template CSP with the showcase (474f4f1a, da2f19b3)
- Docs: corrected the metaTags fragment link to the hierarchical heading id (0728d985)
- Mermaid: drop the semicolon from stateDiagram statement repair (3390d35d)
- Tests: strip ANSI codes in eject slow-test output assertions (c2aad778)

### Other Changes

- Skills: authored scaffold variants of design-system, translate, and zudo-doc-version-bump, completing the drift-guard transition (317e3449, 167fe424)
- Tests: added the generated-scaffold skill-reference integration guard, split the skills drift guard, and exempted scaffold-variant skills from the template-drift shell guard (ef233939, cd37d1c2)
- Tests: synced the target-manifest exam fixture to the 13-file scaffold and re-baselined route-injection parity hashes (16faafd3, b1eea45b)
- Docs: documented `dev:network` and zfb flag forwarding (9dbc4f4d)

## [4.1.0] - 2026-07-18

### Features

- Theme-pack fonts now reach the app shell (header, sidebar, TOC, breadcrumb, pager) via a global body font seam, with per-surface chrome font tokens for finer control (f84b2bd2)

### Bug Fixes

- Per-surface chrome font knobs anchor to the seam token instead of relying on inheritance (dbd95365)
- Docs: corrected the false claim that mobile chrome strips theme-pack font tokens — mobile hooks receive them like desktop (3cbe0d45, 493f76dc)
- E2E: theme-pack font specs assert the body font-family directly, target the bundled foundry pack, and wait for switcher hydration (d88e4c5a, 218e8844)
- Reverted a hand-edited generated CHANGELOG.md — it is corpus-generated (ef43274c)

### Other Changes

- Toolchain: @takazudo/zfb family (zfb, zfb-runtime, zfb-adapter-cloudflare, zfb-md-wasm) adopted through 0.1.0-next.89 (02268414)
- Bilingual docs for the chrome font seam tokens and the mobile reach caveat (58cf6fc2)
- Durable e2e regression spec for the chrome font seam (69af425e)

## [4.0.0] - 2026-07-17

### Breaking Changes

- Current-only compatibility contract: legacy integration subpaths, the tag alias/deprecation runtime, legacy token storage bridges, legacy Syntect markup support, legacy doc-history contracts, and the legacy link-checker entrypoints are removed (c8b6d3da, 08338a8f, 701b4aea, 16edbe8b, e8ce8929, cc2bb792, f2c9b925)
- Heading IDs are hierarchical-only; the legacy flat-ID fallback is gone (390064ff)
- Doc entries use the current zfb entry model exclusively (df048e30)

### Features

- Theme pack system: pack registry with config census and validator, asset delivery pipeline (build, npm tarball, dev), runtime switching engine with FOUC-safe bootstrap, bottom-right switcher flyout, browse-all theme grid dialog, and a `zudo-doc theme list|apply` CLI (aab0014f, 9eddd9ba, f5f83b43, adf81c9a, 07b77eb1, a33f66ef)
- 20 official theme packs shipped across four batches — foundry, swissgrid, broadsheet, ledger, manuscript, futura-editorial, washi, sumi, matcha, hearth, hollow, fjord, nocturne, drift, onyx, phosphor, observatory, solar, beacon, brutalist — with the full 21-pack catalog (including default) synced into create-zudo-doc and the preset generator (487b1761)
- Stable DOM hooks for theme packs: `data-footer`, `data-doc-pager`, `data-doc-description`, and `data-theme-pack-switcher` / `data-switcher-card` / `data-switcher-launcher`; all 20 packs retargeted onto the hooks and every changed pack's `meta.json` version bumped for the stylesheet cache buster (c8bb4421, ac654a8a, 2b2a46d5, b5fffb01, d7c67ca7)
- Restored pack styling that previously lacked hooks: foundry's pager hover wash and broadsheet's classified-ad flyout frame (850a30fb)
- Semantic syntax-highlight class mode: document fences render `hi-*` token classes with a stable token contract, mapped by `features.css` (c1237dcd, c305fdf8, 920be3d2)
- AI chat exact daily spend cap enforced via a Durable Object, with paid-call admission control and an operations runbook (0b46e23c, 15e3b891, 491116c5)
- Chrome customization: typed primary replacement slots (`Header`, `Footer`, `Sidebar`, `Toc`, `Breadcrumb`, `DocPager`), a named header-component registry, binding-aware eject warnings, and end-to-end proof (a3ae76cc, 9d8e7901, 5346b2ef, 0e92dbc2)
- create-zudo-doc: `footerCopyright` feature defaults to on; theme-pack scaffold prompt and programmatic `themePack` option (51307cd4, acf20690, b287e94d)

### Bug Fixes

- onyx: the decorative gold outline on the switcher card and browse-all dialog no longer masks the keyboard focus-visible ring (11d5cc0f)
- ledger: DocPager selector no longer over-matches NavCardGrid on auto-index pages (eff8e1b8)
- Light-mode WCAG contrast corrections across several packs after review (46e1e6b2)

### Other Changes

- Theme pack architecture ADR, hardened Decisions 6.5/6.6 (stable-hook list, h2–h4 gradient carve-out), and a new durable `theme-pack-authoring.md` pack-author reference (4f5cc90c, ed287e1a, 4856c44b)
- Theme gallery reference docs (EN+JA) covering the full pack catalog (2b73cffa, 3068fbca)
- Scaffold customization docs overhaul: customization ladder, chrome bindings, custom components guide, route injection, color-token guidance (8a54b3df)
- Toolchain: zfb family adopted through next.87; zdtp 0.4.8 (151f09bb, efc3afdc)

## [3.3.0] - 2026-07-12

### Features

- **Minimal Scaffold (epic #2651).** `create-zudo-doc` now emits a locked ~12-file minimal manifest — a generated project is one config file (`zfb.config.ts` using the diff-from-defaults `zudoDoc({...})`) plus Markdown content, extended via eject. The package now owns the defaults that were previously copied into every scaffold: default `@theme` tokens ship as `@takazudo/zudo-doc/theme.css`, and i18n, color schemes, docs schema, z-index, frontmatter-preview, and directives ship as package-default data modules. (98a56931, 257fa9aa, 5f45bf15, 2056824f)
- Added the `zudoDoc()` single-entry config API returning a full `ZfbConfig`; the showcase and generated scaffolds migrate their `zfb.config.ts` and the four doc-route stubs to the self-contained form. (a06f5990, 1fc470f0, 6e4a6d08)
- Added the `defineChromeBindings` widening adapter — a typed helper that replaces chrome-binding casts; the generator now injects it instead of a `DocHistory` cast. (5915707b, aa29e479, 0e49a6ad)
- Absorbed the Tauri find-in-page island (Cmd/Ctrl+F find bar) into `@takazudo/zudo-doc/find-in-page`, mounted from the package's body-end islands behind a new `findInPage` setting (default `false`). The island self-gates on `window.__TAURI_INTERNALS__`, so it stays a safe no-op outside a Tauri shell. `create-zudo-doc`'s tauri feature now emits `findInPage: true` for generated Tauri scaffolds. (97885c5d, cc1bc846, f5e4c953)
- Added a package-owned `DesignTokenPanelBootstrap` island, mounted from the package's routes. (5f75a9ed, 105a3b40)
- The package now ships `tsconfig.base`, a `zfb-config` shim, and generated virtual-module types. (3de2b209)

### Bug Fixes

- Corrected the `create-zudo-doc` Node engine floor and documented the built-in MDX components (#2702, #2703). (edf5cc4f)
- Exported the `./find-in-page` subpath so hosts can mount `FindInPageInit`. (a4c4f8e5)
- Stopped the generator dropping unlisted config keys and guarded `DEFAULT_MIRROR` drift. (ac0c6afa)
- The i18n locale doc stub now threads `isFallback` and a per-locale content directory. (8355e537)
- Routed package-manager script commands through a single `pmRunCommand` helper. (cb88bde6)
- Made the `pages` typecheck project Preact-native. (a24dfef4)
- Warn on a missing color scheme, and clarified the `zudoDoc` shallow-merge docs. (8f913319)
- Tightened `frontmatterRenderers`/`buildFrontmatterPreviewEntries` slot types so drift is detected for real. (d9d9b828)
- Fixed the default header chrome background. (f0245086)

### Other Changes

- Retired `packages/md-plugins` and dropped the showcase Design Token Panel config copy in favor of the package default. (e99ebe7d, c74c481a)
- Patched transitive security advisories via pnpm overrides and bumped `@takazudo/zdtp` 0.4.5 → 0.4.6. (24013cd1, 731c8677)
- Rewrote the core structure docs for the minimal→extend model (EN + JA). (f57d092e)

## [3.2.0] - 2026-07-08

### Features

- Added the `minifyHtml` setting, preset support, generator output, and documentation so zudo-doc projects minify production HTML by default (4201484d).

### Bug Fixes

- Packaged `setup-doc-skill.sh` inside the create-zudo-doc template and copied it from the published package, so scaffolded `skillSymlinker` projects work from npm installs (9797f2d0).

### Other Changes

- Updated CI and e2e assertions for minified HTML output and hardened minification coverage (24b2a1eb, 379da331, abe41685).

## [3.1.0] - 2026-07-08

### Features

- Generate package changelog entries from the authored MDX release notes, with real-corpus coverage for the generated output. (e2b2e499, cda16169)
- Add a `"wide"` full-width content layout option for documentation pages. (4678f945)
- Add a Codex target to the doc skill symlinker. (4f019b1e)

### Bug Fixes

- Align `create-zudo-doc`'s generated zfb pins with the next-77 dependency line. (5faade5c, a28a2d32)
- Preserve code-fence syntax in the generated changelog sanitizer and mirror the related Japanese docs. (33a41543)
- Include the changelog setting in generated scaffolds. (02b2e499)

### Other Changes

- Type the real-corpus changelog test config against `ChangelogConfig`. (ed12dd40)
- Mirror the changelog setting in fixtures. (9859713d)
- Rebless route-injection parity hashes for the nightly zudo-doc slow-hash path. (4fac7851)
- Merge the concepts docs into the develop section and remove the standalone concepts category. (b70f86f8)

## [3.0.0] - 2026-07-07

This is a **major** release. The color-scheme system was rewritten from the legacy 16-slot ghostty ANSI palette to a purpose-built ramp-native model, then minimized to **base 5 / accent 3** stops with aggressive semantic-role merging, and the ~40-name preset catalog was dropped entirely in favor of a direct ramp + semantic-tweak customization story via the zdtp Design Token Panel.

### Breaking Changes

- `@takazudo/zudo-doc`: color-scheme engine rewritten onto a ramp-native model — `ColorScheme = { ramps, map }` replaces the legacy `palette[16]` / numeric `ColorRef` / `cursor` shape. `resolveColor` → `resolveRampRef`, `SEMANTIC_DEFAULTS` → `SEMANTIC_RAMP_DEFAULTS`. (47a7fb5f, ca61a9c5, #2585, #2586)
- Design-token JSON export/import serde rewritten to the ramp-native shape; a persisted legacy payload has its color slice reset (not remapped) to the default scheme. (364d626f, #2591)
- Palette minimized from base 12 / accent 7 to **base 5 / accent 3** (state unchanged at 4), with semantic roles aggressively merged onto shared stops (`surface`, `codeBg` (light), `chatAssistantBg`, `imageOverlayBg` → `bg`). Both `Default Light` / `Default Dark` re-authored and re-gated to WCAG threshold+0.1. (04c64685, #2601, #2602)
- The ~40-name legacy scheme preset catalog (Dracula, Nord, Catppuccin, …) is removed entirely — `create-zudo-doc` now scaffolds only `Default Light` / `Default Dark`. The CLI flag surface (`--color-scheme-mode`, `--scheme`, `--light-scheme`, `--dark-scheme`) survives with a 2-value validation set. (b71d702b, #2619, #2620)
- Design-token JSON schema bumped `v2` → `v3`: a `v2`-labeled export (pre-5/3-minimize) now resets its color slice to the default scheme on import instead of crashing — the schema label alone triggers the reset, since an out-of-range ramp ref can't otherwise be distinguished from an intentionally-tolerated one. (#2599)

### Features

- zdtp Design Token Panel: new **Palette** (curve-editor) tab for live ramp editing, and a mode-scoped semantic Color tab reflecting the ramp-native `RampRef` model. (cf534f27, 97916fc5, 9d487b4c, 95fea60c, d6d73c49, #2592)
- Bumped `@takazudo/zdtp` 0.4.3 → 0.4.5 across the release, adopting per-instance color-scheme ownership and removing the host's inline `color-scheme` re-assert workaround for the panel-open toggle-repaint bug. (2fbc8659, 869c7d2a, #2617, #2626)

### Bug Fixes

- `createZudoDoc()` programmatic API now validates scheme names instead of accepting anything silently. (b67a3c58)
- Panel open-state key now derives from the panel instance prefix. (c285e89e)
- Ported contrast/a11y audit tooling off the retired numeric palette API onto the ramp-native resolver. (e75a73f7, #2590)

### Other Changes

- e2e regression guard for the panel-open toggle-repaint fix (#2617), proven RED against 0.4.4 without the host workaround and GREEN on 0.4.5 with it removed. (f7fc58a6)
- CSS consumers repointed off retired palette slots; `create-zudo-doc`'s template `global.css` migrated to ramp-native with a legacy-token drift guard in `check-template-drift.sh`. (01fb960f, c00339bf)
- EN + JA docs, skills, and `CLAUDE.md` rewritten from the "scheme catalog" story to the ramp + semantic-tweak customization model. (0e42abc5, 80c84179, b6b46e97, 4168c708, 3139405e, #2596, #2597, #2619)

## [2.5.1] - 2026-07-04

### Bug Fixes

- Hoist the sidebar visibility pre-paint script to `<head>` to kill the hard-reload flash (591ae6ad)
- Mint default-locale hrefs for `defaultLocaleOnly` docs (958fda0f)
- Drop overview body prose duplicating the frontmatter description in claude-resources (4cd097ac)

### Other Changes

- Harden test coverage for the sidebar hard-reload no-flash fix with a frame-sampling e2e spec, plus a null-guard for the rAF probe against pre-parse frames (86b072fd, 6517d619)
- Run template claude-resources tests in the default vitest run for create-zudo-doc (cc972f12)
- Close deep-review findings on the bug-triage fixes (251ee7e4)

## [2.5.0] - 2026-07-04

A feature release for the `claudeResources` integration: it can now scan CLAUDE.md
files from a wider repo root while writing generated output into its own content
collection, plus a boundary-matching fix for `excludeDirs` and a test-suite
reliability improvement.

### Features

- `claudeResources`: add an optional `scanRoot` setting that decouples the CLAUDE.md discovery root from the generated-output base. Previously a single `projectRoot` controlled both, which conflicted when a doc site lives in a repo subdirectory — `scanRoot` (defaults to `projectRoot`) now governs CLAUDE.md discovery and relative-path resolution independently, so a subdirectory doc site can scan repo-wide while still writing into its own collection. Unset `scanRoot` is byte-identical to before (ff425ef8, zudolab/zudo-doc#2558, #2559, #2560)

### Bug Fixes

- `claudeResources`: `excludeDirs` matching is now path-boundary-aware — an exclude entry for `dist` no longer wrongly matches a prefix-colliding sibling like `dist-extra`. Applied identically to both the package and the `create-zudo-doc` template copy (2036ba79, zudolab/zudo-doc#2561)
- `claudeResources`: fix a follow-up edge case where a trailing-separator `excludeDirs` entry (e.g. a `docsDir` passed as `"docs/"`) could bypass the new boundary-aware compare; entries are now normalized before comparison (3c860181)

### Other Changes

- Strengthen `claudeResources` test coverage: the runner's no-self-rescan test now drops a decoy CLAUDE.md inside the output dir to directly exercise the `docsDir` exclude (previously only asserted idempotency, which passed vacuously), and the `scanRoot` field is mirrored into all five e2e fixtures' settings casts (0f9ef5a4, zudolab/zudo-doc#2560)
- Deflake subprocess-heavy root unit tests under CPU load: `scripts/__tests__/**` now runs as a dedicated vitest project with a 60s per-test budget (previously rode vitest's 5s default, which could time out under host contention), and `pnpm b4push`'s root-unit-tests step caps vitest workers to reduce self-inflicted contention (7daa6260, zudolab/zudo-doc#2563, #2565)

## [2.4.1] - 2026-07-04

A bug-fix release focused on keeping the persisted header's switchers correct
across SPA / view-transition navigation, plus two developer-workflow smoke fixes.

### Bug Fixes

- Re-wire the persisted-header VersionSwitcher menu (anchor hrefs, active row, and trigger label) on every SPA / view-transition swap, so it no longer serves stale per-page SSR targets after client-side navigation (4b58f4f9)
- Re-wire the header language switcher hrefs across SPA navigation so they always point to the equivalent page in each other locale instead of going stale (bb93457a, zudolab/zudo-doc#2551)
- `b4push`: skip the manual visual smoke step (neutral) instead of failing when stdin has no TTY, so non-interactive / agent-driven runs no longer register a spurious "Manual smoke (aborted)" failure (42cb4ae6)
- `smoke-preview`: force chokidar polling (`CHOKIDAR_USEPOLLING`) so the preview server boots under low inotify limits (WSL `EMFILE: too many open files`), with a longer ready timeout to absorb the startup stat-sweep (466241df)

### Other Changes

- Bump the `@takazudo/zfb` stack (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`) to `0.1.0-next.76`; routine toolchain bump with no upstream API/config change (e60134d8)

## [2.4.0] - 2026-07-03

An internal **test-strategy sweep** — E2E/CI hardening, wait-pattern guards, shared-fixture
consolidation, and test retargeting. No user-facing or generated-scaffold behavior changes.

### Features

- Zero-tolerance wait-debt guard for E2E specs (with `wait-ok` markers), wired into b4push alongside per-step timing (2394139a, c5ed932c)
- Shared E2E fixture now auto-asserts console errors on teardown (dfb4dfea)
- `makeDistReader(fixture)` helper generalized from the smoke dist helper for L3 dist-read tests (608bc289)
- Real `claude-resources` template-drift parity guard (91136223)
- Exam CI hardening: trace-on-first-retry with retry-report/artifact wiring, `file-exam-issue.sh --green` mode, and a pass-on-retry annotation consumer (2b3b3e37, 03589668, 197f3eea)

### Bug Fixes

- `create-zudo-doc`: sync the `claude-resources` template with package source (615b4e0b)
- Guard a null baseline route-list in parity-diff `diff()` (25de9d73)
- Recursive E2E spec-naming guard + fixture/config parity check (c64d787a)
- Retry-flake dedup: gh pagination limit and in-run duplicates (a84ca256)
- Search refetch guard: replace the absence-window `expect.poll` with a debounce-spanning wait (7d96cffd)
- Strengthen the version-banner dist-read visibility assertion (756b072d)

### Other Changes

- Migrated E2E specs (sidebar, versioning, header-dropdown, doc-history, design-token-panel, HTML-preview) to the shared console-error fixture; demoted static-markup assertions (versioning, frontmatter-preview, TOC) to L3 dist reads
- Added coverage: markdown-feature goldens, PresetGenerator hydration, llms.txt static emission, `doc-route-paths`/`nav-data-prep` L1 suites, and deterministic sidebar-resizer width-restore
- Refactors: extract `filterTree`/active-slug helpers and a shared `normalizeHtml`/`sha256` module, dedupe `extractTrackingIssueUrl`, and retarget mirror tests at real implementations
- Docs: reconcile TESTING.md / CLAUDE.md / b4push step counts, document the `wait-ok` marker convention, and refresh stale test-flow notes

## [2.3.0] - 2026-07-03

### Features

- **Host chrome-binding seams** — new extension points let a host project inject
  markup and callables into the framework chrome without forking layout code: a
  `chromeBindingsModule` host-callables channel (ffedd8f4, #2501), `docContentHeaderExtras`
  and `homeExtras` binding slots (8e553706, #2500), and a `createHomePageView` factory
  exposed via the `./home-page` subpath export with its own extras seam (20d728e8 /
  34dfa5e7, #2502). `HomePageView` is re-exported from the host chrome adapter and adopted
  across package, showcase, and template home routes (40f88971 / 2f371ba6 / 3b9cea8d, #2503).
- **Accessibility contrast audit tooling** — a contrast guard that checks the full
  color-pair matrix, with a `--suggest` mode that proposes OKLCH tweaks to clear WCAG
  floors (0f9668ad / 29d585e5, #2490, #2492).

### Bug Fixes

- **doc-history:** scope the rename-chain seal to the chain's physical path so unrelated
  files no longer share history (2520270b, #2517).
- **home-page:** honor `categoryMetaDir` on the default locale (28da87c4, #2519).
- **chrome bindings:** raise a loud error for an empty `chromeBindingsModule` and guard
  against a directory-valued path (8cea6c2b / 86c35b5d, #2518).
- **accessibility:** burn down contrast failures across the dark presets and light schemes,
  retune 261 marginal pairs to a threshold+0.1 headroom, and audit muted/accent tokens on
  their real rendered backgrounds (57a16896 / d518d546 / 87a1d6b1, #2493, #2497, #2510).
- **e2e:** randomize the workerd inspector port per fixture preview to fix a race under
  `wrangler dev` (fe9eceb6, #2084), and migrate fixture wrangler configs to Workers
  static-assets (a1c2f330).

### Other Changes

- **doc-history:** single-pass `--name-status` walk for the preBuild meta generation
  (07a98c11, #2517).
- **home-page:** extract `prepareHomeData` and shrink six adapters (c9c4e765, #2519).
- **deps:** bump the zfb family to `0.1.0-next.75` (9e305f5d, #2511).
- **docs:** document the host chrome-binding seams (EN + JA) and add the
  `color-scheme-a11y` project skill (31a69ce5 / 33c04519).

## [2.2.2] - 2026-07-02

### Other Changes

- Bump the zfb toolchain (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`) to `0.1.0-next.74`, and the `@takazudo/zudo-doc-history-server` dependency of `@takazudo/zudo-doc` to `^2.2.1`. (e77b323f)

## [2.2.1] - 2026-07-01

### Bug Fixes

- Register the DocHistory island under package-owned routes so the History button hydrates on injected doc pages. Previously, with `packageOwnedRoutes: true` and `docHistory: true`, the injected doc route resolved the DocHistory slot to a no-op stub, so the History button never hydrated and every doc page emitted a build warning. The injected chrome shim now mirrors the host adapter's island-scanner contract. (6bf10c0a, #2480)

## [2.2.0] - 2026-07-01

### Features

- Design Token Panel: upgraded to zdtp 0.4.2 and surfaced the OKLCH color tweaker for editing colors in the perceptually-uniform OKLCH space. (fa27e5ac)
- Colors: migrated the color configuration from hex to OKLCH and added a hex→OKLCH converter script. (e64d2963)
- Colors: converted the package fallback color scheme (`chrome/derive.tsx`) to OKLCH. (2bb1e7d6)

### Bug Fixes

- Page loading: mount `PageLoadingOverlay` on package-owned routes so the loading overlay appears on those pages too. (c744e4cc)
- Mermaid: make `parseLightDark` and `resolveColor` OKLCH-aware so diagrams resolve correctly against OKLCH color values. (918faee3)

### Other Changes

- Page loading: keep `dynamicPageTransition` optional on the exported settings subset. (b18d4442)
- Contrast test: make the WCAG contrast test OKLCH-aware via culori. (40366382)
- Add `culori` + `@types/culori` devDependencies for the OKLCH migration. (156693ea)
- Tests: re-bless the route-injection byte-hash baseline on the final merged state. (5ca3b685)
- Bump `@takazudo/zudo-doc-history-server` to `^2.1.2`. (8e1f1ac1)

## [2.1.2] - 2026-06-30

### Other Changes

- Bump the first-party `@takazudo/*` build toolchain: the zfb family (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`) to `0.1.0-next.72`, and `@takazudo/zudo-doc-history-server` to `2.1.1`. (c9be6e37)

## [2.1.1] - 2026-06-30

This patch release fixes a release-pipeline deadlock in the first-party pin-parity guard.

### Bug Fixes

- Relaxed the lockstep peer-floor check to satisfies-based comparison. The `@takazudo/zudo-doc-history-server` peer floor in `@takazudo/zudo-doc` is now judged against the root version with caret/satisfies semantics — a same-major lag (e.g. floor `^2.0.1` at root `2.1.0`) passes with a non-fatal advisory, and only cross-major drift or a floor above root fails — while the pinned `@takazudo/zdtp` peer stays exact. This unblocks the lockstep release and publish workflows, which previously deadlocked because the floor can only name an already-published version under `--frozen-lockfile`. (2bb3ca98, #2470)

### Other Changes

- Documented the intentional prerelease handling in the pin-parity caret comparator: the core-version comparison strips prerelease suffixes by design, so a prerelease lockstep root is treated as in-range — applying strict prerelease semantics would reintroduce the publish-lag deadlock this guard removes. (ee20574b, #2470)

## [2.1.0] - 2026-06-30

This release introduces the `--zdc-*` **component-token customization surface** — a new layer of CSS custom properties that lets you retheme zudo-doc's content typography and chrome without ejecting components.

### Features

- `@takazudo/zudo-doc`: new `--zdc-*` component-token surface, exposed at the public `@takazudo/zudo-doc/component-tokens` subpath. Tokens cover content (doc title, h2/h3/h4 typography, admonition shape) and chrome (card radius, content max-width, TOC width, SSR sidebar-tree nav-active identity); codegen routes each token by surface (content vs chrome). (76cb91bf, 17301261, b3ed71bd, 47de0260, f0723040, 35831532, #2447–#2462)
- `@takazudo/zudo-doc`: added a `--tracking-*` letter-spacing scale to the `@theme`. (615c5732, #2459)
- `@takazudo/zudo-doc`: new `gen-component-tokens` generator with a build-time drift check that keeps the token registry and emitted CSS in sync. (c940dbc6, #2448)
- `@takazudo/zudo-doc`: page-level factories now assert they received a real `ChromeContext` at runtime, giving a clear error (instead of a downstream crash) when a 2.0 migration is incomplete. (6b38362a, #2455)

### Bug Fixes

- `@takazudo/zudo-doc`: the `ChromeContext` guard now takes `unknown` and is null-safe across all page-level factories, fixing package `tsc`. (9a0ec16d, f9e95458, #2455)
- `@takazudo/zudo-doc`: widened the `@takazudo/zudo-doc-history-server` peer floor to `^2.0.1` and added a first-party peer-parity guard. (21a06be7, #2455)
- `@takazudo/zudo-doc`: made `gen-component-tokens.mjs` executable and fixed the drift guard that was silently no-op'ing via the pnpm bin shim. (f3299413, 6d1d9b85)
- `@takazudo/zudo-doc`: corrected stale `_chrome-context.ts` comment references. (f6b708e2, #2436)

### Other Changes

- Docs: added a bilingual `--zdc-*` token reference covering all 17 registry tokens, a "Customizing zudo-doc" strategy/ladder page, and a components-doc summary table. (a5ca31f5, 97111cfb, 131132c4, #2451, #2464, #2465)
- Bumped `@takazudo/zdtp` to 0.4.1. (87fad196, #2444)

## [2.0.1] - 2026-06-29

This is a **patch** release. It adds the `settings.head` site-`<head>` injection hook — the host-level seam that 2.0.0 "Collapse Wiring Shells" left missing — and bumps the zfb toolchain to `0.1.0-next.71`. With no `settings.head` configured, rendered output is **byte-identical** to 2.0.0.

### Features

- `@takazudo/zudo-doc`: new optional `settings.head: SiteHeadConfig` field that injects custom `<head>` content — `preconnect`, `preload`, `stylesheets`, `alternateLinks`, and `meta` descriptors — on every page type (homepages, doc pages, tags, versions, 404) via the single live head emitter. `stylesheets` entries accept `async: true` for non-render-blocking loading (the `media="print"` + `onload` media-swap pattern with a `<noscript>` fallback). The field is serializable data only, so it also reaches package-injected routes. Absent `settings.head` emits nothing, keeping output byte-identical to 2.0.0. (0c50a080, 32bae945, #2435)

### Other Changes

- Bumped the `@takazudo/zfb` toolchain — `@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare` — from `0.1.0-next.70` to `0.1.0-next.71`. (d0fe255f, #2435)

## [2.0.0] - 2026-06-29

This is a **major** release. The `@takazudo/zudo-doc` host-wiring surface was collapsed onto a unified `ChromeContext`. Rendered HTML/CSS is **byte-identical** to 1.3.0 — the break is in the factory API, not in output.

### Breaking Changes

- `@takazudo/zudo-doc`: the public chrome/render/data factories (`createHeadWithDefaults`, `createHeaderWithDefaults`, `createSidebarWithDefaults`, `createFooterWithDefaults`, `createRenderDocPage`, `createNavSourceDocs`, the `createDoc*` family, …) now take a single unified `ChromeContext` instead of wide parameter bags. Host code that called these factories must build a `ChromeContext` (via the new `createRouteContext` + `createChrome` builders) and pass it. Rendered output is unchanged — see `API.md`. (df2a57f6, #2424)

### Features

- `@takazudo/zudo-doc`: new public builders `createRouteContext(payload)` and `createChrome(context, hostBindings)`, exported at `@takazudo/zudo-doc/route-context` and `@takazudo/zudo-doc/chrome`. The package-side chrome reconstruction is now a shared, public builder consumed by both injected package routes and the host adapter. (9f0ac9a0, b14c3226, #2423)
- `create-zudo-doc`: generated projects now scaffold a single `pages/lib/_chrome.ts` host adapter (plus a vitest-safe `_route-context.ts` seam) instead of ~34 per-component wiring shells. (791caf87, #2429)

### Other Changes

- Collapsed the host's ~35 factory-wiring shells onto the unified adapter (−648 lines of host code), guarded by a byte-parity + island-reachability gate proving rendered HTML/CSS is identical. (#2427, #2428)
- Rewrote `@takazudo/zudo-doc` `API.md` for the 2.0 contract; updated public-API and eject snapshots. (5ed727c1, #2425)
- Removed dead/duplicated files and dedup'd tag-vocabulary types onto `@takazudo/zudo-doc/settings`. (b0f7bf80, 48634b5a, #2422)

## [1.3.0] - 2026-06-29

### Features

- **create-zudo-doc now initializes a git repository** (`git init` + an initial commit) after scaffolding, so the doc-history feature shows real Created/Updated/Author metadata out of the box. It skips automatically when the target is already inside a git repository or when git is unavailable; opt out with `--no-git`. (37ecd2fa)

### Bug Fixes

- **doc-history no longer crashes outside a git repository.** A freshly scaffolded project that had not been `git init`-ed would throw in the doc-history `preBuild` hook (`git rev-parse` ran outside a `try`/`catch`), taking `pnpm dev` / `pnpm build` down with it. Repo-root resolution now degrades to empty history instead, with a one-time hint to run `git init`. (7f3ace71)
- claude-resources: resolve broken intra-doc links in the mirror generator. (95091add)
- claude-resources: also protect tilde-fenced code blocks during link downgrade. (8a587df9)
- content: add inner flow spacing and roomier bottom padding to admonitions. (9c6cc1d2)

### Other Changes

- Bump the @takazudo toolchain — zfb family to `next.70`, history-server pin to `^1.2.0`. (b5489acf)
- create-zudo-doc: align scaffold zfb pins with the root (`next.70`) and sync the claude-resources template with the mirror-link fix. (c97ad5e2, ba9b2cb9)

## [1.2.0] - 2026-06-28

### Features

- The generator now forwards `translations` and `colorSchemes` into the emitted `zfb.config.ts`, so a scaffolded project carries its i18n strings and color schemes through to the build. (be97f874, #2408)
- Host wiring passes `translations` and `colorSchemes` through to `zudoDocPreset()`, making both configurable via the preset rather than by hand. (18d3a072, #2407)
- Package-provided routes now render their own body-end islands, so package docs routes hydrate their interactive islands without extra host wiring. (92dbf20f, #2406)
- Thread `colorSchemes` through the virtual module so the host theme resolves the active scheme at build time. (b20bd484, #2405)

### Bug Fixes

- `zudoDocPreset()` now defaults `packageOwnedRoutes` on and warns when it is explicitly turned off while content exists, preventing silently-empty doc routes. (4a3a6473, #2402)
- `standalone` frontmatter now implies `hide_sidebar` and `hide_toc`, so standalone pages render chrome-free as intended. (311be086, #2395)

### Other Changes

- Bump the first-party `@takazudo/*` build toolchain: `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-adapter-cloudflare` to `0.1.0-next.69`, and `@takazudo/zudo-doc-history-server` to `^1.1.0`. (c2ac69f1, 38b5d15a)

## [1.1.0] - 2026-06-27

### Features

- Wire host-only MDX component overrides into the package-provided docs route, so the package docs route renders content typography consistently with host pages. (37458437, #2390)
- Add 6 island swizzle points to the `EJECTABLE` map, expanding which interactive islands downstream projects can eject and customize. (2eba7863, #2388)
- Wire the `cjkFriendly` setting through `zudoDocPreset()`, so CJK-friendly typography is configurable via the preset rather than requiring manual config. (bf0a94c7, #2387)

### Bug Fixes

- Apply the accent-on-hover treatment to card description spans for visual consistency with the rest of the nav-indexing cards. (341b52fa)
- Bump the scaffolded `zod` floor to `^4.3.6` in generated projects so a fresh scaffold installs a compatible validator. (ff2317f5)

### Other Changes

- Bump the first-party `@takazudo/*` build toolchain: `@takazudo/zfb`, `@takazudo/zfb-runtime`, and `@takazudo/zfb-adapter-cloudflare` to `0.1.0-next.67`, and `@takazudo/zudo-doc-history-server` to `^1.0.2`. (30d9e187)

## [1.0.2] - 2026-06-27

### Other Changes

- Align the `@takazudo/zudo-doc-history-server` optional peer dependency in `@takazudo/zudo-doc` to the `1.x` line (`^0.2.21` → `^1.0.1`). The stale pin was unsatisfiable by the published `1.x` package, so installs silently pulled the outdated `0.2.21`; the peer contract now matches the workspace package and the `create-zudo-doc` scaffold pin (c86861e6).

## [1.0.1] - 2026-06-26

A patch fixing barebone (all-features-off) scaffold builds. Since
`packageOwnedRoutes` is on by default, the always-copied host base template
statically pulls `@takazudo/zudo-doc/doc-history` — and its `import("diff")` —
into every generated bundle, even with doc history disabled. The scaffold only
declared the `diff` peer when doc history was enabled, so a barebone `zfb build`
failed at esbuild with `Could not resolve "diff"`.

### Bug Fixes

- Provide the `diff` peer dependency unconditionally in generated projects so a barebone (all-features-off) `zfb build` resolves the always-bundled `@takazudo/zudo-doc/doc-history` import instead of failing at esbuild. (1c777e32, #2342)

### Other Changes

- Add a true-barebone scaffold → install → `zfb build` slow test that locks the regression, with shared install/build plumbing extracted into `slow-build-helpers.ts`; serialize the slow-test tier and clarify the optional-peer comment. (1c777e32, ff2cd958)

## [1.0.0] - 2026-06-26

**1.0.0 — the package-first milestone.** zudo-doc graduates to a package-first
architecture: the framework's routes, rendering layer, structural islands, eject
CLI, and content styles all ship from `@takazudo/zudo-doc`, and a scaffolded
project's `pages/` is now nearly empty. This completes the Package-First Finale
(#2356) and the Stub-Deletion Fast-Follow (#2369).

### Breaking Changes

- Package-owned routes are now **ON by default** (`packageOwnedRoutes`): `@takazudo/zudo-doc` injects the site's routes at build time, and 26 redundant route stubs (13 showcase + 13 generator-template — 404, sitemap, robots, tags, versions, and their locale variants) were deleted. A scaffolded project no longer carries those `pages/` files. The four `docs/[[...slug]]` catch-all routes remain host-owned for now. (#2370, #2372, #2374)
- The copy-public plugin is gone — projects rely on zfb's native `publicDir` instead of `./plugins/copy-public-plugin.mjs`. Generated `zfb.config.ts` no longer references it, so a fresh scaffold's `pnpm build` no longer fails on a missing plugin file. (#2358)
- The 1.0 public API surface of `@takazudo/zudo-doc` is frozen and snapshot-guarded — the export set is now a stability contract. (#2356)

### Features

- `zudo-doc eject <component>` per-component swizzle CLI, shipped from `@takazudo/zudo-doc` so it is reachable in generated projects post-scaffold; a `.zudo-doc.json` provenance marker is seeded at scaffold time. (#2362, #2367, #2373)
- Package-owned route layer: route `.tsx` sources ship as `routes-src/`, with a typed route-context seam and a routes plugin behind the `packageOwnedRoutes` gate (now default-on). (#2357, #2363, #2370)
- New `/l-migrate-to-preset-style` skill to migrate existing projects onto the preset-based `zfb.config.ts`. (#2364)
- Generated templates now re-export content components from the package, forward `settings-types` to the package, adopt the `createMdxComponents()` factory, and use reconciled `global.css` semantic tokens — reducing per-project copy drift. (#2360)

### Bug Fixes

- Fixed generated-project `pnpm build` failure caused by the published preset still emitting the removed copy-public plugin; resolved by the native `publicDir` migration in this release. (#2358, #2342)
- Keep the `docs/[[...slug]]` catch-all routes host-owned where the injected route cannot yet render host-only MDX components (`Details`, `HtmlPreview`, `Island`). Completing this is tracked separately. (#2377)
- Cleared island marker-name collisions by removing local island duplicates and repointing the `SiteTreeNav` island in the index templates.
- Made the `zudo-doc` bin tsx-free so it runs in generated projects without a `tsx` dependency.
- Taught the pin-parity check to resolve the `ZUDO_DOC_PIN` scaffold constant; e2e fixtures now copy root `public/` instead of symlinking it (native `publicDir`).

### Other Changes

- Bumped the `@takazudo/zfb` stack to `0.1.0-next.65`.
- Pinned the route-injection seam and eject-contract ADRs; added a build-time proof for no-stub package-owned routes and expanded eject / `packageOwnedRoutes` test coverage. (#2357, #2359, #2363)

## [0.2.22] - 2026-06-25

Package-First Wave 3: the remaining `pages/lib/*` rendering/data modules and the
structural islands now live in `@takazudo/zudo-doc` behind injected-context
factories, so a scaffolded project's `pages/lib/*` files are thin re-export stubs.
No zfb engine change.

### Features

- `@takazudo/zudo-doc` ships the doc-page rendering and data layer as injected-context factories taking `{ settings, i18n, components, navSource }` (no generic `utils` bag): shell wrappers (header/footer/head/sidebar/doc-page-shell/search-widget), data layer + route enumeration (nav-source/locale-merge/doc-route/route-enumerators), doc-page rendering internals, and index/tag/version renderers. (#2350, #2351, #2352, #2353)
- The eight structural islands moved into the package as `"use client"` exports with pinned `displayName`s: `SidebarTree`, `SidebarToggle`, `DesktopSidebarToggle`, `SiteTreeNav` (`when:"idle"`), `ImageEnlarge`, `MermaidEnlarge`, `AiChatModal`, `DocHistory`. Their coupled CSS (`.zd-enlarge*`, `.zd-mermaid*`, `.ai-chat-md`, `.diff-*`) moved into `@takazudo/zudo-doc/features.css`. (#2347, #2348, #2349)
- New foundation exports: `factory-context` (the typed context + allowed `components` slot allowlist), `render-markdown`, `slug`, `smart-break`, `use-modal-dialog`, `island-types`, and `url-helpers` (`makeUrlHelpers`). (#2345, #2346)
- New `check:no-host-alias-in-package` guard (b4push + CI) fails if `packages/zudo-doc/src/**` imports a host `@/` alias, structurally enforcing the package's host-independence. (#2345)

### Bug Fixes

- `buildNavTree` no longer serves a stale default-href tree from cache when a custom `buildHref` is injected. (#2345)
- create-zudo-doc generator: restored the W6A no-op stubs (and body-end-islands feature gating) for `image-enlarge` / `ai-chat-modal` / `doc-history` so a scaffold with the feature off ships a render-nothing stub rather than pulling the island in. (#2348, #2349)
- Aligned the factory injection-boundary types surfaced by the stricter `check:pages` / package typecheck gates (locale param variance, `readonly` vocabulary arrays, factory-specific settings shapes). No runtime change.

### Other Changes

- Package declaration output moved from tsup's rollup-DTS to a linear `tsc --emitDeclarationOnly` pass (`tsconfig.build.json`); tsup still emits the per-file JS (`bundle:false`, `"use client"` preserved). The previous rollup-DTS was combinatorial in memory and OOMed at ~200 entries — the package now builds under the default Node heap, keeping CI green.

## [0.2.21] - 2026-06-23

### Features

- Scaffold a `setup:doc-skill-silent` variant in `create-zudo-doc` (3896602d)

### Bug Fixes

- Restore focus to the document-history trigger when the modal closes — keyboard and screen-reader users no longer lose their place (a11y) (bbfd15ef)
- Hide the desktop sidebar toggle on no-sidebar (`hide_sidebar`) pages (63751bbd)

### Other Changes

- Harden the Tauri apps: a restrictive Content Security Policy for the offline reader, a scoped capability that drops the unneeded `remote.urls` grant, and a documented Mode 2 trust assumption (846b1d74)
- Bump the `@takazudo/zfb` stack to `0.1.0-next.59` (e558b5ae)
- Apply the accent color to the category-nav card description on hover (c343afb7)
- Tighten the sidebar pre-paint script after review (d871e45f)

## [0.2.20] - 2026-06-22

### Other Changes

- Bumped the `@takazudo/zfb` stack from `0.1.0-next.57` to `next.58`. (474f23f)

## [0.2.19] - 2026-06-22

### Features

- `@takazudo/zudo-doc` now ships the page-loading overlay CSS as a standalone export, `@takazudo/zudo-doc/page-loading.css`. Standalone consumers that wire their own layout (not `DocLayoutWithDefaults`) can `@import` it alongside the `PageLoadingOverlay` component instead of hand-copying the overlay/spinner/pending-link rules into their `global.css`. (#2280, #2279)
- Added a decoupled scrim token, `--color-page-loading-overlay`, that controls the loading overlay background independently of the lightbox `--color-overlay`. It defaults to `color-mix(in oklch, var(--color-overlay) 60%, transparent)`, so existing projects are unchanged; override it to retone the loading scrim on its own. (#2280, #2279)
- Added a WCAG contrast guard test and corrected the **Default Light** color scheme so its text/background pairs meet AA contrast. (#2298)

### Bug Fixes

- Mirrored the **Default Light** palette AA darkening into the `create-zudo-doc` template, so freshly scaffolded projects ship the contrast-corrected palette too. (#2300)
- Hardened the image lightbox: restore focus to the trigger on close, support keyboard panning, and guard against stray text selection while dragging. (#2295)

### Other Changes

- Bumped the `@takazudo/zfb` stack from `0.1.0-next.55` to `next.57`. (#2299)
- `@takazudo/zudo-doc-history-server`: parallel directory walks, an `mtime` gate, a `maxBuffer` overflow warning, opt-in LAN exposure, and structured `git log` parsing for better performance and safety. (#2293)
- Added negative-cache + backoff to the search worker and the ai-chat docs fetch so transient upstream failures degrade gracefully.
- Design-token cleanup: tokenized transition durations and scroll-margin, documented highlight tokens, and marked the inert cursor token.
- Added unit-test suites for the ai-chat security modules and the legacy plugin transforms. (#2291)
- Test governance: a `@flaky` tracking-issue guard, parity-marker split, and step-count reconciliation. (#2292)
- Quarantined the legacy `md-plugins` package as a private fixture/parity-test asset. (#2289)
- CI hardening: single-sourced the wrangler version, pinned action digests, deduped the CSS smoke gate, and hardened the slow-test install retry with exponential backoff. (#2297)
- Review-sweep safe-batch cleanup of 2026-06-20 review findings plus a dependency bump. (#2302)

## [0.2.18] - 2026-06-21

### Features

- Added an `enableClientRouter` prop to `@takazudo/zudo-doc`'s `DocLayout` (default `true`). When set to `false`, the zfb SPA `ClientRouter` — together with its view-transition meta tags and route announcer — is omitted from the SSG output, so a project can ship fully static pages with no client-side soft navigation. (9316a23c)

### Bug Fixes

- The `dynamicPageTransition: false` setting now actually disables the SPA client router. Previously the prop existed but neither the showcase host nor generated projects forwarded `settings.dynamicPageTransition` to it, so the router stayed on regardless of the setting; it is now wired through every `DocLayoutWithDefaults` call site in both the host and the `create-zudo-doc` templates. (a72e5b90, 42305193)

## [0.2.17] - 2026-06-21

### Other Changes

- Bumped the `@takazudo/zfb` stack (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`) to `0.1.0-next.55` — a dev-performance + bug-fix release (incremental `zfb dev` shadow materialise drops the live-reload tick from ~6.7s to ~2.5s; production builds are byte-for-byte unchanged). No breaking changes. (efc1b71d)

## [0.2.16] - 2026-06-21

### Features

- **Dynamic page transitions** are now a toggleable `create-zudo-doc` feature (`dynamicPageTransition`, default on). The SPA View-Transition page swap and the page-loading overlay/spinner are gated behind the feature and shipped to scaffolded projects, with EN + JA docs. (#2269)
- Added a baseline `:focus-visible` outline in `@layer base` so keyboard focus is visible on raw-CSS buttons (code copy, image-enlarge, mermaid tools, …) after the tight-token reset wiped Tailwind defaults; mirrored into the generator template. (#2256)

### Bug Fixes

- The generated `zfb.config.ts` now emits the `codeHighlight` dual-theme block, so scaffolded projects produce the `--shiki-light` / `--shiki-dark` tokens their `global.css` expects. (#2257)
- The page-loading overlay/spinner CSS now actually reaches scaffolded projects — it was previously never injected into the template. (#2269)
- `render-markdown` tokenizes bold spans before the italic pass, fixing stray `<em>` wrapping on inputs like `**a** and **b**`. (#2260)
- The desktop sidebar toggle re-applies `data-sidebar-hidden` after a soft SPA navigation, so a hidden sidebar no longer reappears. (#2255)
- The search worker adds a post-parse body-size cap (413) that closes a chunked-POST bypass, and whitespace-only queries now short-circuit with a 400 instead of reaching the index. (#2258)
- Three small hardening fixes: truncate Claude API error bodies to 500 chars, use a real `^0.2.15` semver range (not `workspace:^`) in `@takazudo/zudo-doc` peer dependencies so npm/yarn installs resolve, and stop reusing a stale Playwright dev server in CI. (#2259)

### Other Changes

- Bumped the `@takazudo/zfb` stack (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`) to `0.1.0-next.54` — a bug-fix + perf release with no breaking changes. (#2271)
- Documentation: reframed the routing-conventions and trailing-slash pages around zfb (not Astro), corrected the `trailingSlash` default, documented the `category_no_page` / `category_sort_order` frontmatter fields and the `dev:zudo-doc` command, updated getting-started to Node 22+ / zfb framing, and restored JA parity for the component-first, doc-skill-symlinker, and introduction pages. (#2253)

## [0.2.15] - 2026-06-20

### Bug Fixes

- A scaffolded project with the `claudeResources` feature enabled now emits a "Claude" header-nav entry, so the generated site groups the Claude doc resources under a single "Claude" category instead of scattering claude-md/claude-skills/claude-commands/claude-agents as top-level cards. (#2234)
- Under `prefers-reduced-motion`, the root View Transition group is now neutralized as well, so reduced-motion users get an instant page swap instead of a brief frozen, non-interactive root snapshot. (#2235)

### Other Changes

- CI: the post-deploy CSS-shape smoke gate now retries its homepage and hashed-asset fetches, absorbing the brief Cloudflare edge propagation race that could transiently 404 a freshly-hashed CSS asset right after deploy. (#2237)

## [0.2.14] - 2026-06-19

### Features

- Added an `avoid robots indexing` capability: a new `noindex` toggle is selectable as a generator feature, and enabling it scaffolds a `robots.txt` page route that asks search engines not to index the site. (#2218, #2219)
- The PresetGenerator UI now shows a documentation link next to each feature, so you can jump straight to the relevant guide while configuring a scaffold. (#2220)
- The generator can now scaffold the category-top + `CategoryNav` navigation pattern, producing a category landing page wired up with its child docs. (#2230)

### Bug Fixes

- The sidebar resizer now preserves a manually dragged width across SPA (client-router) navigations, instead of resetting after a View Transition swap. (#2231)

### Other Changes

- Docs: added a bilingual (EN + JA) "avoid robots indexing" guide, with cross-links explaining the `noindex` feature and the generated `robots.txt` route. (#2221)
- Docs: documented the category-top + `CategoryNav` convention in the navigation-design skill and the structuring-navigations guide. (#2230)

## [0.2.13] - 2026-06-18

### Bug Fixes

- Header navigation now highlights the active item by its **big category**, not just an exact URL-path match, so a doc page correctly lights up its parent category in the nav. (#2213)
- The header's active-nav highlight now updates correctly across SPA (client-router) navigations, instead of staying stuck on the previously active item after a View Transition swap. (#2215)

### Other Changes

- Bumped the `@takazudo/zfb` stack (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`) to `0.1.0-next.53`, which terminates GFM autolinks at CJK boundaries (zfb#1105) — relevant to Japanese and other CJK content. (#2216)
- CI: build output is handed between jobs via tarred artifacts (preserving colon-containing route paths) instead of a run-id cache, making the cross-job handoff reliable. (#2211)
- Docs: reconciled stale `desktop-sidebar-toggle` prose in the template-drift allowlist. (#2212)

## [0.2.12] - 2026-06-18

### Features

- Runtime `<html>` attributes — the collapsed-sidebar state (`data-sidebar-hidden`) and the active theme (`data-theme`) — now persist across SPA (View Transition) navigations via zfb's new `ClientRouter` `preserveHtmlAttrs` option. A collapsed sidebar no longer briefly flashes open on navigation, and the previous host-side flash workaround is retired in favour of the upstream mechanism. (#2200)

### Other Changes

- Bumped the `@takazudo/zfb` stack (`@takazudo/zfb`, `@takazudo/zfb-runtime`, `@takazudo/zfb-adapter-cloudflare`) to `0.1.0-next.52`, which ships the `preserveHtmlAttrs` API. (#2200)
- Removed stale/redundant dependencies and refreshed the lockfile.

## [0.2.11] - 2026-06-17

### Bug Fixes

- Suppress the desktop sidebar flash during SPA (client-side) navigation, so the sidebar no longer flickers between route changes (#2198, 3da4ec2f)
- Enlarge the mermaid zoom toolbar 2×, move it to the bottom-right, and disable text selection while panning (#2202, 4dd984e6)

### Other Changes

- Add e2e regression coverage for the sidebar SPA-nav flash and settle the collapse animation before snapshotting the sidebar baseline (#2198, 9455cab7)

## [0.2.10] - 2026-06-17

### Features

- Mermaid diagrams now have an enlarge button that opens a zoom/pan dialog for inspecting large flowcharts (#2186, ad08b5b5)

### Bug Fixes

- Keep mermaid diagrams rendered across SPA soft navigation so they no longer disappear after client-side route changes (#2181, a37b4907)
- Contain the enlarged mermaid diagram and stop edge-label clipping in the zoom/pan dialog (#2193, 63e2f82f)
- Strip JSX/MDX block comments from `llms.txt` output so generated text no longer leaks raw comment markers (#2192, edd361e4)
- `create-zudo-doc`: gate the generated `.gitignore` doc-skill block on the `skillSymlinker`/`i18n` features so barebone scaffolds omit it (#2182, 1dc8de35)
- `create-zudo-doc`: gitignore the generated doc-lookup skill deterministically (#2173, 10d0b183)
- `create-zudo-doc`: drop a duplicate settings import in the `imageEnlarge` feature (#2172, ba66300f)

### Other Changes

- Ship the `.zd-content` content typography stylesheet from `@takazudo/zudo-doc` as `content.css`, imported by both the host `global.css` and the generated template — retiring the copy-drift between the two (#2196, 44eb0dfe)
- Bump `@takazudo/zfb` 0.1.0-next.49 → 0.1.0-next.51 (#2171, d91aae48)

## [0.2.9] - 2026-06-16

### Features

- Gate zdtp (Design Token Panel) scaffolding behind the `designTokenPanel` feature in `create-zudo-doc` — when the feature is off, the generated project no longer emits any zdtp wiring (#2165, fa6b23aa)

### Bug Fixes

- Resolve pnpm `ERR_PNPM_TRUST_DOWNGRADE` during the scaffold's `pnpm install` in `create-zudo-doc` (#2150, e43b7f3e)

### Other Changes

- Scrub residual zdtp mentions from barebone `create-zudo-doc` output so a panel-less scaffold has no stray references (#2165, a22725f0)
- Recommend the `@takazudo/zudo-doc/theme-toggle` subpath for custom theme toggles and correct the ThemeToggle customization scope in the theming docs (#2164, de7f31bd)
- Bump `@takazudo/zfb` 0.1.0-next.47 → 0.1.0-next.49 (#2167, #2168)

## [0.2.8] - 2026-06-16

### Features

- Dual-theme syntect code highlighting — code blocks now follow the light/dark toggle with no client JS. `codeHighlight.themeLight`/`themeDark` (`base16-ocean.light` / `base16-ocean.dark`) emit `--shiki-light`/`--shiki-dark` CSS custom properties that `global.css` resolves via `light-dark()`, fixing the previously near-invisible code on the light theme (#2160, 491652dc)

### Other Changes

- Bump `@takazudo/zfb` 0.1.0-next.44 → 0.1.0-next.47 and `@takazudo/zdtp` 0.2.0-next.2 → 0.2.3 to enable the dual-theme syntect mode; align workspace pin parity across `packages/zudo-doc` and the `create-zudo-doc` scaffold (#2160, 491652dc)
- Purge stale "zdtp re-highlights code via Shiki" claims across CLAUDE.md, source comments, and EN/JA content — zdtp's Shiki integration is a no-op stub and `shikiTheme` is now optional (zdtp 0.2.3) and vestigial (#2160, 491652dc)

## [0.2.7] - 2026-06-15

### Features

- Adopt a semantic z-index token system — a single source-of-truth token set with codegen, a drift check, and a generated `@theme` block; migrate every z-index usage onto the tokens and add a lint rule that prohibits raw numeric `z-{n}` Tailwind utilities (#2148, 1ba07ea1)
- Generator now emits a search header item by default (#2139, 45d496f4)
- Wire the `mermaid`, `onBrokenLinks`, and sitemap settings through config, and document the reserved ones (#2140, 7c56eee3)

### Bug Fixes

- Close the search dialog on result click and harden its overlay z-index (#2148, 794827f1)
- Apply the dialog SPA-swap z-index defense (`z-modal` / `z-modal-backdrop`) to the doc-history, ai-chat, and image-enlarge dialogs (#2157, 0f91b276)
- Restore `lint:tokens` enforcement via a symlink-tolerant pnpm patch (#2156, e16e122e)
- Use `onInput` for the sidebar live filter so it works under non-compat Preact builds (348ae115)
- Islands: fix modal-nav churn, image-enlarge gating/teardown, and accessibility issues (#2136, 03a6a36d)
- Harden the ai-chat API with a locale guard plus input/URL validation (#2142, f240b64e)
- doc-history / search: add timeouts, bound fan-out, and guard batch parsing (#2141, 1c4c39be)
- Harden doc-history postBuild and locales validation, and fix header casing (#2137, 68221856)
- Bound the `claude-resources` CLAUDE.md walk to `claudeDir` when `projectRoot` is omitted (#2115, dfb4c28b)

### Other Changes

- Bump the `@takazudo/zfb` family from 0.1.0-next.44 to 0.1.0-next.47 — additive (dual light/dark syntect themes, dev boot-lazy mode, client-router timer fixes), no consumer-facing breaking change (#2159, 650b17fb)
- Decouple zdtp from the public type surface and guard the package safelist (#2138, feeb0d40)
- Add icon-size tokens, tokenize literal sizes, and clean up the lint config (#2143, fcfb3d91)
- CI: pin wrangler, disable `workers_dev`, add a production link check, and guard fork PRs (#2144, 283b1963); drop the stale npm `next` dist-tag on stable graduation (#2121, 08c8f6ef); fix the exam Full-E2E reporter passthrough and make issue filing jq-free (#2122, 509176d5)
- Expand documentation — code-group name/groupId and custom directive registration; configuration options (`defaultLocale`, `defaultLocaleOnlyPrefixes`, `metaTags`, `bodyFootUtilArea`, `headerRightItems`, tag settings); advanced resolve-links `dirs`/`routePrefix`; the admonitions `important` variant; i18n `defaultLocale`; and the available color schemes — plus fixes to stale counts, grammar, and references (#2134, #2145)
- Make the create-zudo-doc preset-swap test resilient to registry flakes (#2123, bda63e20)

## [0.2.6] - 2026-06-14

### Other Changes

- Bump the `@takazudo/zfb` family to 0.1.0-next.44 — the SDK surface is unchanged from next.43 (no consumer-facing breaking changes), so a fresh scaffold now pins the latest engine (781a57bc)
- Add a web session bootstrap for the `claude-resources` profile (6f98ff8f)

## [0.2.5] - 2026-06-14

### Features

- Add a `metaTags` settings object and gate head emissions through it, so downstream projects can configure (or disable) the doc page's meta description, Open Graph, and Twitter Card tags (f5d292b9)
- Add a meta-tags area to the preset generator UI and wire the corresponding CLI preset plumbing (5b556792)

### Bug Fixes

- Honor `prefers-reduced-motion` for view-transition cross-fades so animation-sensitive users get instant page swaps (eca934f8)
- Cross-fade lone chrome snapshots on cross-type page transitions, fixing the sidebar flash when navigating between page types (78072d5b)
- Inject the diff-viewer CSS into the scaffolded `global.css` via the `docHistory` feature so a fresh scaffold renders the history diff correctly (1667369a)
- Gate the plain meta description through `metaTags.description` in the doc page shell (9f1be44c)
- Resolve the `.zd-content` flow-space vs Tailwind utility cascade and keep flow spacing layered above the preflight reset (2ecd68b8, 75ab7210)
- Render the pager's upper spacing at `vsp-2xl` via a `--flow-space` override (ec663543)
- Align the preset generator's default state with the target JSON (46635753)
- Lower the diff-viewer per-line separator opacity from 30% to 15% (f29eb4cd)

### Other Changes

- Add `TESTING.md` documenting the test levels, tiers, tag taxonomy, and quarantine pipeline (8236dc91)
- Testing-strategy refactor: `E2E_FIXTURES` fast path with scoped servers and skip-rebuild-when-fresh, a shared `consoleErrors` fixture, a spec-to-fixture naming guard, deflaked sleep-driven specs, and shared SPA-nav helpers (1366a4f9, 7d9ddd65, 627db2d6, f7d05014, be277c34)
- CI: add the `exam.yml` nightly T3 scheduled tier and surface pass-on-retry as GitHub Actions warnings (903c2309, c988ddee)
- b4push/docs truth-up: wire package tests and a root `pnpm test`, and fix stale documentation claims (de0a3765)
- Stagger the e2e web-server startup to avoid the wrangler inspector-port race (7e952cc9)
- Bump the `@takazudo/zfb` family to 0.1.0-next.43 (609b8ef9)
- Bump `actions/cache` 4.3.0 → 5.0.5 for the Node 24 runtime (2433d1da)

## [0.2.4] - 2026-06-12

### Bug Fixes

- Switch the scaffolded `_toc-title.ts` template to a re-export from `@takazudo/zudo-doc/toc`, dropping the hand-mirrored `TOC_TITLES` map that was stale-by-construction now that the package exports `getTocTitle` (f3a9b058)
- Key `DiffViewer` by the compared revision pair so picking a new Compare pair on desktop remounts the viewer — the new header hashes no longer briefly render over the previous pair's stale diff rows (e6d39bb9)

### Other Changes

- Bump the zfb family to 0.1.0-next.41 — adds a URL-space fallback for dir-style hrefs written from non-index pages and makes the data-file skip warning respect collection include/exclude globs (cbab69c5)

## [0.2.3] - 2026-06-12

### Features

- Export `getTocTitle` (the locale→TOC-title resolver) from the public `@takazudo/zudo-doc/toc` barrel (aa3741eb)

### Bug Fixes

- Stop the search widget flickering and re-fetching the index on every keystroke after `search-index.json` fails to load — it now shows a stable "Search unavailable" message and recovers cleanly on retry (47334892)
- Gate the AiChatModal and ImageEnlarge body-end islands on their feature flags so feature-off consumers no longer ship dead island markers and a misleading screen-reader "AI Assistant" landmark (29417afa)
- Make the closed mobile sidebar drawer `inert` so its off-screen links and filter input no longer stay in the tab order and accessibility tree (6caa7f80)
- Suppress dead Sidebar island markers and restore Toc/MobileToc hydration in synced consumers (d27c653d, c2cb4f83)

### Other Changes

- Retire the scanner-visible Toc/MobileToc/ThemeToggle shims — zfb ≥ 0.1.0-next.39 scans npm-dist `"use client"` modules, so the package islands register directly and the shims caused marker-name collisions (241b8a41)
- Bump the zfb family to 0.1.0-next.40 (cc7ec7c8, f31e0ea2)
- Add a 0.2.0 → 0.2.1 consumer migration note to the changelog (9ee33dbf, d69d225d)
- Drop the Cloudflare 10013 incident notes from CI docs and re-float wrangler to `@4` (d050c9cb)

## [0.2.2] - 2026-06-11

### Bug Fixes

- Wire the Tauri FindInPageInit island into body-end islands so Cmd/Ctrl+F works in generated Tauri desktop apps (9d9ec662)
- Clear find-in-page state on zfb SPA navigation — the find bar no longer stays open with stale match state across in-app navigation (81ac79e3)
- Make generated projects pass `zfb check` out of the box: type the non-i18n `locales` as `Record<string, LocaleConfig>` and ship `zfb-shim.d.ts` in the base template (4fcb5953)
- Add `"use client"` to island component templates and enforce host/template directive parity (5217290d)
- Add a scanner-visible ThemeToggle shim so synced consumers hydrate the header theme toggle (4cf95525)
- Use `e.currentTarget.value` in the sidebar-tree filter input handler (dd281916)

### Other Changes

- Harden the directive-parity check: tolerate BOM/CRLF, guard stale exempt entries, and fix an early-return aborting the scan under `set -e` (d0a055b0, 13c48cf9)

## [0.2.1] - 2026-06-11

Maintenance release. Aggregates two full-project review waves, a batch of agent-found hardening fixes, the zfb `0.1.0-next.38` engine bump, and dev-experience fixes. `@takazudo/zudo-doc`, `@takazudo/zudo-doc-history-server`, and `create-zudo-doc` are released together in lockstep.

### Migrating a 0.2.0 consumer

If you maintain a downstream site scaffolded from `create-zudo-doc`, the jump from 0.2.0 to 0.2.1 is more than a version bump. The template wiring evolved in interlocking ways, and the zfb `0.1.0-next.38` engine bump that ships with this release surfaces a pre-existing island-hydration gap. This section collects what three real consumer upgrades ran into, so you can do the migration in one pass.

#### The new island warnings expose islands that were already dead

zfb `0.1.0-next.38` adds an island-marker registry warning (zfb #984 / #990). On a 0.2.0-era wiring you will suddenly see up to seven of them — one per emitted-but-unregistered marker: `ThemeToggle`, `Toc`, `MobileToc`, `Sidebar`, `DocHistory`, `ImageEnlarge`, and `AiChatModal`. These islands server-render correctly but never hydrate, because the island registry under-registers against the markers the page emits. The build still exits 0.

> **Warning**
next.38 did not break these islands — it **revealed** them. On any zfb release below next.38 the same toggles and TOCs ship dead (non-interactive) with no warning at all. Read the warnings as a diagnosis of a long-standing gap, not as a regression introduced by this release.

#### Adopt the 0.2.1 template changes as one wave

Run `pnpm check:template-drift`. On a 0.2.0 baseline it flags the full interlocked set — roughly 17 to 31 files, depending on which template generation you last synced — spanning:

- #2010 — doc route consolidation (new `_doc-page-renderer` / `_doc-route-entries` modules)
- #2030 — nav-data dedupe (new `_nav-data-prep` module)
- #2012 — bare `theme-toggle` subpath export
- #2016 — `docs-schema` extraction (a single zod source of truth)
- #2022, #2024, #2037 — versioned-page metadata, search-index / llms-txt dedupe, and zdtp state survival

These changes reference one another, so **partial adoption leaves dead glue behind**. Sync them together.

One field data point (zudolab/zudo-css-wisdom#103): a full adoption synced 31 flagged files plus 4 new modules cleanly in a single wave. The only build break was a new `getLocaleConfig` export now expected from `src/config/i18n.ts` — if you have customized that file, add the export.

#### Keep a scanner-visible `ThemeToggle` shim on next.38

Adopting the 0.2.1 templates makes `ThemeToggle` **newly** dead on next.38. The 0.2.1 `_header-with-defaults.tsx` switches from a local `src/components/theme-toggle.tsx` copy to `import { ThemeToggle } from "@takazudo/zudo-doc/theme-toggle"` (the npm dist). The next.38 island scanner does not register islands that live inside a `node_modules` package (zfb #999), so a consumer that syncs templates goes from "six dead, ThemeToggle still works" to "seven dead."

Workaround until you are on a zfb release with the forward fix (below): keep a local, scanner-visible pass-through shim and point the header import at it. Make it a **local wrapper component** with a pinned `displayName` — a bare `export { ThemeToggle } from …` re-export does not give the next.38 scanner a local binding to register, so the toggle stays dead.

```tsx
// src/components/theme-toggle.tsx
"use client";
import type { ComponentProps } from "preact";
import { ThemeToggle as PackageThemeToggle } from "@takazudo/zudo-doc/theme-toggle";

// Local wrapper (not a bare re-export) so the next.38 island scanner sees a
// component binding it can register; displayName names the island marker.
export function ThemeToggle(props: ComponentProps<typeof PackageThemeToggle>) {
  return <PackageThemeToggle {...props} />;
}
ThemeToggle.displayName = "ThemeToggle";
```

#### Sync the residual layout-island shims (#2061)

On released next.38, consumers of zudo-doc ≤ 0.2.2 still see three dead layout islands: `Toc` and `MobileToc` on docs pages, and an empty-data `Sidebar` on `hide_sidebar` pages. These have been silently dead since at least 0.2.0.

PR #2061 fixes this for template consumers with scanner-visible `Toc` / `MobileToc` shims and an empty-fragment `sidebarOverride` on `hide_sidebar` pages. Hand-sync those files, or wait for the next `create-zudo-doc` release, which ships them by default.

#### Prune the now-orphaned local modules

0.2.1 stopped shipping local copies of several modules that the package now owns. After you sync the templates, the old full local implementations are unreferenced — delete them: the rehype plugins, hast-utils, url-utils, docs-source-map, use-active-heading, sidebar-resizer, and the doc-history util. (Counting the replaced theme-toggle / Toc copies, the zudo-css-wisdom upgrade removed 13 such files.)

> **Warning**
Do **not** delete `src/components/theme-toggle.tsx`, `src/components/toc.tsx`, or `src/components/mobile-toc.tsx` on next.38. Those filenames now hold the thin scanner-visible shims from the two sections above, and the header and page shell still import them — pruning them reintroduces the dead-island warnings. They can go once you are on next.39 or later (see below).

#### The forward fix: zfb `0.1.0-next.39`

Every scanner-visible shim above is interim debt for the next.38 scanner. zfb `0.1.0-next.39` (released 2026-06-12, after both 0.2.1 and 0.2.2 had shipped against next.38) adds `"use client"` island scanning for npm-dist packages (zfb #999 / PR #1001): islands inside a regular package under `node_modules` are registered and hydrated, resolved through that package's `exports` map.

> **Tip**
The scanner-visible `ThemeToggle` / `Toc` / `MobileToc` shims are no longer needed, and the interim shim debt can be retired. Note that 0.2.1 itself shipped against next.38 — next.39 is the follow-on engine fix, not part of this release.
> **Consumers**

### Features

- **Optional HMAC IP hashing for the AI-chat endpoint.** When the `IP_HASH_SECRET` Cloudflare secret is set, rate-limit and audit-log keys derive from HMAC-SHA-256(ip) instead of unsalted SHA-256, defeating hash reversal by IPv4 enumeration. Without the secret, behavior is unchanged — the step is optional and non-breaking (#2038).
- **Configurable `sandbox` prop on HTML Preview.** The preview iframe's sandbox attribute can now be configured per call site instead of being hardcoded (#2035).
- **Theme toggle: bare subpath, cross-instance sync.** `@takazudo/zudo-doc` ships the theme toggle as a bare subpath export with cross-instance state synchronization and a shiki peer dependency (#2012).
- **`pages/` and `plugins/` typecheck coverage.** The host's file-routed `pages/` and all six zfb engine plugins are now type-checked (`check:pages`; `check:plugins` via `@ts-check` JSDoc + `checkJs`), wired into both `b4push` and CI (#2018).

### Bug Fixes

- **zfb engine bumped to `0.1.0-next.38` with a warning-clean build.** Pins move from `0.1.0-next.35` across the host and generator. Two broken hierarchical anchors were fixed, e2e fixture trees are excluded from the host bundler walk (the now-functional `imageDimensions` feature otherwise stats fixture image refs against the host `public/`), and the `linkValidation` / `imageDimensions` docs were rewritten for the new behavior — the no-op `allowExternal` option was removed upstream, and `imageDimensions` now actually injects `width`/`height` (#2045).
- **Design-token panel state survives color-scheme toggles.** The theme toggle no longer wipes zdtp tweak state, and per-scheme `shikiTheme` survives the `toZdtpColorSchemes` conversion (#2037).
- **AI-chat history trust policy hardened and documented.** Strict `user`/`assistant` role whitelist, entry-count and per-entry length caps, smuggled-field stripping, and a recorded decision on the forged-assistant-turn residual risk (#2036).
- **Versioned-page metadata correctness.** Stale metainfo/tag chips are hidden on `/v/` pages, EN-fallback metainfo parity restored, tag URL segments are percent-encoded at every emitter, and view-source links honor the recorded source extension instead of assuming `.mdx` (#2022).
- **Sidebar and navigation fixes.** The root docs-index node is preserved through the sidebar-tree delegation (#2030), unsectioned pages fall back to the full nav tree, and content centers correctly when the sidebar is hidden via the toggle (#2002).
- **Generator input validation.** `create-zudo-doc` rejects a non-string preset `projectName` before the grammar check, dead template plugins were deleted, and project-name validation is centralized (#2013).
- **doc-history-server robustness.** Malformed percent-encoded slugs return HTTP 400 instead of crashing the server, `getDocHistory` remains exported as an async alias, and the server binds to localhost by default (#2011).
- **Theme-toggle island hydration.** The compiled island uses a named export so it actually hydrates (#2012).
- **Dev server: pinned port, watcher loop fixed.** `pnpm dev` pins port 4321 (failing fast on `EADDRINUSE`) and the `.claude/` watcher no longer triggers a symlink feedback loop (#2044).
- **Two full-project review waves.** Dozens of small correctness fixes: empty-slug falsiness sites, hook-order issues, header toggle mode, template i18n, an 8-item small-fixes batch, `Locale` literal-union type hygiene, and ai-chat route-handler fixture tests (#2008, #2020, #2025, #2034).

### Performance

- **Client hydration and search.** `SidebarToggle` hydration is gated with `when=visible`, sidebar node components are memoized, and search-index fields are pre-lowercased once at load time.
- **Build-time memoization.** Tag-map, footer taglist, and the md-plugins source-map are memoized, and the `check:links` dist walk was merged into a single pass.

### Security

- **`shell-quote` advisory resolved.** The transitive `shell-quote` dependency is overridden to `>=1.8.4` (GHSA-w7jw-789q-3m8p).
- **`.npmrc` trust policy tightened** from `any` to `no-downgrade`, with the rationale documented inline (#2039).

### Other Changes

- **Host-wide consolidation.** The nav-tree builder is deduped into the sidebar-tree package behind a bounded LRU cache (#2030), the sidebar resizer is consolidated to a single canonical implementation (#2029), the four doc catch-all routes share one module (#2010), a `useModalDialog` hook replaces four-way dialog plumbing, the ai-chat endpoint is split into focused modules, search-index/llms-txt utilities are deduped and honor frontmatter `slug` overrides (#2024), docs frontmatter has a single zod source of truth (#2016), and seven unused root dependencies were pruned.
- **CI: wrangler pinned to 4.98.0** while the Cloudflare `/subdomain` API failure (error 10013) on production deploys is handled by Cloudflare support (#2007). The failure is Cloudflare-side; uploads succeed and content deploys.
- **Documentation.** The stale pre-publish dev-workflow README section was replaced (#2005) and the consumer Tailwind safelist import is documented.

## [0.2.0] - 2026-06-09

First stable release of the `0.2.0` line. It promotes the `0.2.0-next.1` → `0.2.0-next.9` prerelease series to stable and moves the `latest` npm dist-tag from `0.1.0` to `0.2.0`, so a plain `npm install` / `pnpm dlx create-zudo-doc` now resolves the `0.2.0` line. `@takazudo/zudo-doc`, `@takazudo/zudo-doc-history-server`, and `create-zudo-doc` are released together in lockstep. The sections below aggregate the headline changes from the prerelease line; see the individual `0.2.0-next.N` notes for full detail.

### Breaking Changes

- **Removed the deprecated `colorTweakPanel` settings alias.** Projects must use `designTokenPanel` in `src/config/settings.ts`; configs still setting `colorTweakPanel` no longer have any effect (#1862).
- **Removed three unused public-surface vestiges from `@takazudo/zudo-doc`** (#1866): the `DesignTokenTweakPanel` theme stub (the panel UI lives in `@takazudo/zdtp`), the no-op `disableInlineVisibilityStyle` prop on `VersionSwitcherProps`, and the `TocItem` type alias (use `HeadingItem`).
- **Removed the deprecated `ai-chat-worker` package.** The AI chat API is served by the SSR `/api/ai-chat` endpoint; the standalone Cloudflare Worker package has been dropped.

### Features

- **`@takazudo/zudo-doc/icons` subpath export.** A shared icon module ships as a dedicated subpath export adopted across the framework; generated projects import `@takazudo/zudo-doc/icons` directly from npm (#1906).
- **Category metadata via `index.mdx` frontmatter.** The claude-resources generator emits `index.mdx` with `category_no_page` / `sidebar_position` frontmatter instead of `_category_.json` sidecars, eliminating the `unsupported data-file extension` build warning for consumers of the published package (#1980, #1978, #1985).
- **Package-generated CSS safelist.** `@takazudo/zudo-doc` generates `dist/safelist.css` at build and exposes it via a `./safelist.css` export, so Tailwind v4 builds in downstream projects keep dynamic classes (#1993, #1994).
- **Canonical root docs URL `/docs/`.** The root documentation page serves at a canonical `/docs/` via an optional-catchall route; search, llms.txt, and doc-history all canonicalize the bare root consistently (#1891).
- **Generic versioned + locale routing.** Versioned non-default-locale pages route through `/v/{version}/{locale}/docs/...` instead of a hardcoded `ja` path.
- **Hierarchical TOC heading IDs.** Adopted zfb's hierarchical heading-ID strategy and slugify so TOC anchors match rendered headings; TOC depth is configurable (#1943, #1946).
- **`noUncheckedIndexedAccess` enabled across the board** — root tsconfig, `packages/zudo-doc`, the standalone packages, and the `create-zudo-doc` templates, so fresh scaffolds inherit the stricter guards.
- **Hardened AI-chat API for non-demo deployments.** Added an origin allowlist, a global daily request limit, and prompt caching on the system corpus block so the endpoint is safe and cheaper to deploy beyond the demo (#1889).
- **OGP meta tags.** `HeadWithDefaults` emits `og:type`, `og:url`, and `og:site_name` (#1975).
- **b4push / CI parity meta-check.** A guard detects silent drift between local `b4push` and CI gates; fixture-drift, tags-audit, and design-token-lint are wired into `pr-checks.yml` (#1967, #1982).

### Bug Fixes

- **HTML Preview now hydrates into the correct vertical-stack layout.** Fixed an island double-wrap (an Astro→zfb migration regression) so host, template, and existing downstream scaffolds hydrate into the title-bar / preview / code stack with no call-site change (#1925).
- **CategoryNav no longer emits dead links for no-page categories.** In `categories=` mode, `category_no_page` cards now link to the category's first routed descendant (or are skipped); CI's `check:links` is strict (`--strict-broken`) to match `b4push` (#1985).
- **doc-history correctness.** Git commands run with the repo root as CWD; CI passes a clean repo-root-relative `--content-dir`; the `generate` command fails loud (non-zero) on partial git failures; and a generator semaphore deadlock was fixed (#1907, #1913).
- **Versioned-docs link & display correctness on `/v/` routes,** including localized nav on versioned-locale pages and history/cross-link resolution (#1916, #1909).
- **doc-history postBuild made opt-in** (`GEN_DOC_HISTORY=1`), so a plain `pnpm build` no longer risks exceeding zfb's postBuild budget on large corpora; CI and dev are unaffected (#1986).
- **nav-source-cache memoization** now registers legitimately `undefined` results as cache hits (`sub.has(key)`), and **AI-chat audit-log keys** use `crypto.randomUUID()` to avoid same-millisecond collisions.
- **Scaffold-template parity fixes** across sidebar-toggle / theme-toggle templates, `@source` for the `zudo-doc` dist + inlined safelist, a real client-router bootstrap, and new `vsp-3xs` / `shadow-lg` tokens (#1991, #1990).

### Performance

- **doc-history.** Collapsed N+1 git spawns into batched calls and parallelized git-history walks via a new async path, cutting build time on large doc sets (#1875, #1930).
- **Navigation cache.** Identity-memoized the nav source and nav tree to cut redundant recomputation (#1902).

### Security

- **Resolved all 31 `pnpm audit` advisories (31 → 0).** Audit-driven cleanup of dev/build tooling transitives via `pnpm.overrides` and direct bumps, including `vitest` `3 → ^4.1.0` (the critical advisory has no 3.x patch). Verified green on typecheck, the full unit/package suites, and the production build (a5010712).

### Changes

- **New release pipeline + lockstep versioning.** The three publishable packages move together and a freshly scaffolded project pins the matching `@takazudo/zudo-doc` / `@takazudo/zudo-doc-history-server` release; prereleases publish under `next`, stable under `latest`.
- **Migrated design-token-lint** from the vendored `file:` dependency to the published `@takazudo/zudo-design-token-lint@^1.0.0` npm package; the `design-token-lint` bin name is unchanged (#1863).
- **Bumped zfb** across the host and generator pins through the prerelease line to `0.1.0-next.35` (CSS-pipeline, islands-scanner, and bare in-content `#anchor` resolution fixes).
- **Documentation-drift sweep & dead-code removal** across configs, docs, and orphaned Astro→zfb host files, plus added type-safety refactors and behavioral tests for the versioned routes and async doc-history path.

## [0.2.0-next.9] - 2026-06-08

A security-maintenance prerelease: an audit-driven cleanup that clears every open `pnpm audit` advisory. No product-facing behavior changed.

### Security

- **Resolved all 31 `pnpm audit` advisories (31 → 0).** Audit-driven cleanup of dev/build tooling transitives, since this repo has no Dependabot configured (a5010712).
  - Tier 1 — transitive leaves pinned via `pnpm.overrides` plus direct bumps: `picomatch>=4.0.4`, `postcss>=8.5.10`, `undici>=7.24.0`, `ws>=8.20.1`; scoped pins for dual-major trees (`yaml@2>=2.8.3`, `brace-expansion@2>=2.0.3`, `brace-expansion@5>=5.0.6`) to avoid force-upgrading the other major line; root `vite` `^7.3.1 → ^7.3.2`; search-worker `wrangler` `^4.0.0 → ^4.85.0` (dedupes miniflare onto patched `undici`/`ws`) and `@cloudflare/workers-types → ^4.20260424.1`.
  - Tier 2 — the critical `vitest` advisory has no 3.x patch (fixed `>=4.1.0` only), so `vitest` was bumped `3 → ^4.1.0` in `doc-history-server`, `md-plugins`, `search-worker`, and `zudo-doc` (matching root + `create-zudo-doc`, and dropping the vite-6 chain those pulled in).
  - Verified green on the final state: typecheck, 1336 unit/package tests, and the 260-page build.

## [0.2.0-next.8] - 2026-06-08

The Consumer Parity Fixes prerelease (epic #1974): the published `@takazudo/zudo-doc` package and `create-zudo-doc` scaffolds now match the showcase site. The headline change is the claude-resources generator switching from `_category_.json` sidecars to `index.mdx` frontmatter, which clears the `unsupported data-file extension` build warnings that downstream consumers saw against earlier prereleases (#1985). Also includes a package-generated CSS safelist, doc-history postBuild made opt-in, OGP meta tags, and several scaffold-template parity fixes.

### Features

- **Category metadata via `index.mdx` frontmatter.** The claude-resources generator now emits `index.mdx` with `category_no_page` / `sidebar_position` frontmatter instead of `_category_.json`, and the read side resolves category metadata from that frontmatter — eliminating the `unsupported data-file extension` warning for consumers of the published package (#1980, #1978, #1985). Hand-authored `_category_.json` files in the showcase were migrated to `index.mdx` to match.
- **Package-generated CSS safelist.** `@takazudo/zudo-doc` now generates `dist/safelist.css` at build and exposes it via a `./safelist.css` export; the scaffold template `@import`s it and a repurposed drift guard keeps it honest, so Tailwind v4 builds in downstream projects keep dynamic classes (#1993, #1994).
- **OGP meta tags.** `HeadWithDefaults` now emits `og:type`, `og:url`, and `og:site_name` (#1975).
- **b4push / CI parity meta-check.** Added a guard that detects silent drift between local `b4push` and CI gates, and wired fixture-drift, tags-audit, and design-token-lint into `pr-checks.yml` (#1967, #1982).

### Bug Fixes

- **CategoryNav no longer emits dead links for no-page categories.** In `categories=` mode, a `category_no_page` category has no route of its own, but the wrapper fabricated a `docsUrl(slug)` href — producing broken links (the Claude overview's `/docs/claude-md/`, `/docs/claude-skills/`, `/docs/claude-agents/`). Each such card now links to the category's first routed descendant page (and is skipped when the category has no reachable page). CI's `check:links` step is now strict (`--strict-broken`) to match `b4push`, so this class of regression fails CI instead of false-greening (#1985).
- **doc-history postBuild made opt-in.** Local builds now skip the per-page history-dropdown JSON generation by default (gated behind `GEN_DOC_HISTORY=1`), so a plain `pnpm build` no longer risks exceeding zfb's postBuild lifecycle budget on large corpora; CI and dev are unaffected (#1986).
- **`category_no_page` enumeration leaks.** Excluded `category_no_page` docs from tag aggregation, frontmatter preview, and (after locale merge) the tag/footer/sitemap enumerators; mirrored the same filter into the footer template twin (#1978).
- **claude-resources generator robustness.** Guarded against a reserved `index` slug collision, and restored `concepts` as a real landing page rather than a `category_no_page` header.
- **i18n doc-history fallback.** EN-fallback locale pages now use `defaultLocale` for their history data paths so history resolves correctly.
- **Scaffold-template parity.** Re-synced the sidebar-toggle / theme-toggle templates and re-armed the drift check; added `@source` for the `zudo-doc` dist plus an inlined safelist in the scaffold's `global.css`; collapsed multi-line `@source inline()` to a single line in the consumer template; shipped a real client-router bootstrap instead of the no-op stub; and added the `vsp-3xs` spacing + `shadow-lg` theme tokens (registered in the design-tokens manifest) (#1991, #1990).

### Changes

- **doc-history parallelization.** Made `getDocHistory` async so the CLI semaphore can parallelize git-history walks, with matching test mocks (sync child_process `spawn` export, E2E smoke fixture built with `GEN_DOC_HISTORY=1`).
- **Docs.** Documented the `GEN_DOC_HISTORY` local opt-in (EN + JA), the Tauri Mode 1 offline-reader build with `GEN_DOC_HISTORY=1`, and reconciled stale doc-history CI notes.

## [0.2.0-next.7] - 2026-06-07

A broad prerelease: hierarchical TOC heading IDs ported from zfb, `noUncheckedIndexedAccess` turned on across every package, versioned-docs link correctness, the zfb bump to `0.1.0-next.35`, and a large documentation-drift sweep.

### Features

- **Hierarchical TOC heading IDs.** Adopted zfb's hierarchical heading-ID strategy and ported its exact slugify so the TOC anchors match the rendered headings; the TOC slugger now shares a single counter, and TOC depth is configurable (restriction-only) (#1943, #1946).
- **`noUncheckedIndexedAccess` enabled across the board.** Turned the flag on in the root tsconfig, `packages/zudo-doc`, and the standalone package tsconfigs, fixing every resulting error; the same guards were synced into the `create-zudo-doc` templates so fresh scaffolds inherit them.
- **AI-chat prompt caching.** Added a prompt-caching breakpoint on the system corpus block to cut repeat-request cost.

### Bug Fixes

- **zfb `0.1.0-next.35` — bare in-content `#anchor` resolution.** Bumped the zfb pins (next.31 → next.35, via next.33/next.34) in lockstep; next.35 fixes resolution of bare `#anchor` links inside content (#1948).
- **Versioned-docs link & display correctness on `/v/` routes.** Fixed link resolution and display on versioned routes, and added the versioned directories to `resolveMarkdownLinks` and the doc-history base so cross-links and history resolve there too (#1916).
- **`extract-headings` slug fidelity.** Strip inline markdown before slugging for slug/text fidelity, and only slug `h2`–`h6` to match the renderer.
- **`preset-generator` constants.** Mirror the shared constants instead of importing across packages, avoiding a fragile cross-package dependency (#1919).
- **`escape-for-mdx`.** Restored compact self-closing tag escaping.
- **Request-boundary hardening.** Hardened the request boundary in the search worker and AI-chat handler, and documented the rate-limit/CORS/security divergences between them (#1931).
- **JA footer taglist anchor.** Repointed the Japanese footer-taglist i18n anchor to the translated heading.

### Changes

- **Parallelized doc-history git walks.** The pre-build doc-history pass now walks git history in parallel via a new async path, cutting build time on large doc sets (#1930).
- **Type-safety & route refactors.** Removed `as unknown as DocsEntry/DocPageEntry` casts, extracted a shared doc-route prop-builder + render shell (dedup canonical URL), and single-sourced the preset-generator scheme/lang/label constants (#1917, #1942).
- **Documentation-drift sweep.** Applied 10 reviewed doc improvements plus a t1–t8 batch correcting config/settings, AI-search, CI/deploy (Pages → Workers), b4push, component, markdown-feature, and reference docs (#1953–#1960, #1963).
- **Cleanup & tests.** Deleted orphaned Astro→zfb host files, and added behavioral URL-builder tests for versioned routes plus an `execFile` mock for the new async doc-history git path (#1916, #1917, #1920, #1928).

## [0.2.0-next.6] - 2026-06-06

A focused prerelease that fixes the HTML Preview component's post-hydration layout — an Astro-to-zfb migration regression — with a backward-compatible approach that keeps existing scaffolds working on upgrade.

### Bug Fixes

- **HTML Preview now hydrates into the correct vertical-stack layout.** On `/docs/components/html-preview/` the component re-parented its preview and code sections inside the title bar after hydration, producing a broken side-by-side layout. The root cause was an island double-wrap: the bare hydration target carried the outer wrapper's `displayName`, so the SSG island marker resolved to the self-wrapping export and the client hydrated one level off (the same class of bug fixed for Toc/MobileToc/Sidebar in #1355). The bare inner now carries its own name and marker (`HtmlPreviewWrapperInner`) while `HtmlPreviewWrapper` stays the public `` export — so host, template, and existing downstream scaffolds keep working with no call-site change and now hydrate into the correct vertical stack (title bar / preview / code) (#1925).

## [0.2.0-next.5]

Prerelease folding in the first round of the latest review-loop sweep — CI fail-loud hardening plus two correctness fixes — and the zfb bump to `0.1.0-next.31`.

### Bug Fixes

- **doc-history `generate` now fails loud on partial git failures.** The CI `generate` command counted per-file git errors but always exited 0, and its top-level call was unawaited — so a partial git failure shipped incomplete doc-history JSON behind a green CI. It now returns the error count, exits non-zero when any file fails, and surfaces a top-level rejection, matching the established fail-loud policy (#1907, #1913).
- **nav-source-cache memoization missed `undefined` results.** `memoizeDerived` keyed cache hits on `hit !== undefined`, so a legitimately `undefined` computed result never registered as a hit and recomputed on every call; switched to `sub.has(key)` (host file and the create-zudo-doc template kept in sync).
- **AI-chat audit-log key collisions.** Replaced the `Math.random()` collision suffix with `crypto.randomUUID()` to avoid silent same-millisecond key overwrites.

### Changes

- **zfb `0.1.0-next.31`.** Bumped the zfb pins across all sources (next.30 → next.31): CSS-pipeline and islands-scanner fixes — authored-CSS path when Tailwind is disabled, reproducible CSS-Modules scoped names (project-relative paths), dev-mode git-restore detection, Tailwind temp-file cleanup, and a near-miss `"use client"` directive scanner. No consumer-facing breaking change.

## [0.2.0-next.4]

Prerelease consolidating the Epic #1884 review-backlog sweep and the #1891 canonical `/docs/` root work, plus the latest zfb bump. Headline: `@takazudo/zudo-doc` now ships a published `./icons` subpath export, so freshly-scaffolded projects resolve `@takazudo/zudo-doc/icons` from npm.

### Features

- **`@takazudo/zudo-doc/icons` subpath export.** A shared icon module is published as a dedicated subpath export and adopted across the framework's components; generated projects import `@takazudo/zudo-doc/icons` directly (#1906).
- **Canonical root docs URL `/docs/`.** The root documentation page now serves at a canonical `/docs/` via an optional-catchall route; search, llms.txt, and doc-history all canonicalize the bare root to the empty slug so links target `/docs/` consistently (#1891).
- **Hardened AI-chat API for non-demo deployments.** Added an origin allowlist and a global daily request limit so the AI-chat endpoint is safe to deploy beyond the demo (#1889).
- **Generic versioned + locale routing.** Versioned non-default-locale pages route through `/v/{version}/{locale}/docs/...` instead of a hardcoded `ja` path.

### Bug Fixes

- **doc-history CLI returned 0 entries via `pnpm --filter`.** Git commands now run with the repo root as their working directory, so the generator produces entries regardless of invocation CWD (#1907).
- **Versioned nav ignored per-version locales.** The versioned branch of nav resolution now applies the locale-first + base-fallback merge, so header/sidebar nav on versioned-locale pages show localized labels and locale-only version pages (#1909).
- **doc-history content-dir resolution.** CI now passes the clean repo-root-relative `--content-dir` form (resolved via `INIT_CWD`), and a path that doesn't resolve to an existing directory fails loud instead of silently producing empty history (#1913).
- **doc-history concurrency.** Fixed a semaphore double-increment deadlock in the generator.
- **AI-chat modal accessibility.** Closed three screen-reader gaps in the modal.
- **Dependencies.** Bumped mermaid to 11.15.0 and added overrides to clear transitive advisories.

### Performance

- **doc-history.** Collapsed N+1 git spawns into batched calls (#1875).
- **Navigation cache.** Identity-memoized the nav source and nav tree to cut redundant recomputation (#1902).

### Changes

- **zfb `0.1.0-next.30`.** Bumped the zfb pins across all sources (next.29 → next.30).
- **Pin-parity coverage.** `check-pin-parity` now also covers the `packages/zudo-doc` zfb pins (#1885).
- **Dead-code removal & typing.** Removed orphaned content-override and plugin-shim code (#1893) and tightened types across content components and doc props.

## [0.2.0-next.3]

Compat-cleanup prerelease: removes the deprecated settings alias and vestigial public-surface stubs left from the zdtp migration, moves design-token-lint to a published npm package, and updates zfb to `0.1.0-next.28`.

### Breaking Changes

- **Removed the deprecated `colorTweakPanel` settings alias.** Projects must use `designTokenPanel` in `src/config/settings.ts` — the alias is gone and configs still setting `colorTweakPanel` no longer have any effect (#1862).
- **Removed three unused public-surface vestiges from `@takazudo/zudo-doc`** (#1866): the `DesignTokenTweakPanel` theme stub (the panel UI lives in `@takazudo/zdtp`), the no-op `disableInlineVisibilityStyle` prop on `VersionSwitcherProps`, and the `TocItem` type alias (use `HeadingItem`).

### Changes

- **Migrated the design-token-lint dependency** from the vendored `@zudolab/design-token-lint` (`file:`) to the published **`@takazudo/zudo-design-token-lint@^1.0.0`** npm package. The bin name is unchanged (`design-token-lint`), so existing lint scripts keep working (#1863).
- **Bumped zfb to `0.1.0-next.28`** across the host project and the generator pins (#1870). `0.1.0-next.27` is deliberately skipped — its published `zfb-adapter-cloudflare` tarball omitted `emit-worker.mjs` and crashed every adapter consumer at build time; the packaging fix shipped in next.28.
- **Docs cleanup.** Purged dead historical/migration narration from configs and docs (#1861, #1867) and removed the reference pages for the deleted `ai-chat-worker` package (#1860).

## [0.2.0-next.2]

Maintenance prerelease focused on internal cleanup and release-pipeline hardening. No user-facing API changes.

### Changes

- **Removed the deprecated `ai-chat-worker` package.** The AI chat API is served by the SSR `/api/ai-chat` endpoint; the standalone Cloudflare Worker package has been dropped from the repository.
- **Release-pipeline hardening.** Internal `@takazudo/zudo-doc*` scaffold pins are now guarded against drift, publishable-package unit suites and the root unit suite run in PR CI, and the pin-parity check restores its file-path guidance on failure.

## [0.2.0-next.1]

First prerelease published on the project's new release pipeline. It supersedes the earlier `0.1.0` publish and re-launches versioning on the `X.Y.Z-next.N` prerelease scheme.

### Changes

- **npm release channels.** Prereleases are published under the `next` dist-tag. During the prerelease phase, `latest` also tracks the newest prerelease so `npm install` is never left on a stale version; this self-disables automatically once a stable release is published.
- **Lockstep versioning.** `@takazudo/zudo-doc`, `@takazudo/zudo-doc-history-server`, and `create-zudo-doc` move together, and a freshly scaffolded project pins the matching `@takazudo/zudo-doc` release.

## [0.1.0]

Initial release of zudo-doc.

### Features

- zfb static site generator with MDX content collections
- Tailwind CSS v4 design token system with 16-color palette
- Sidebar navigation with auto-generated tree from file structure
- i18n support (English and Japanese)
- Admonition components (Note, Tip, Info, Warning, Danger)
- Code highlighting with Shiki
- Table of contents with scroll spy
- Color scheme switching with multiple built-in themes
- Search functionality
