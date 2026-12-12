<h1><picture><source media="(prefers-color-scheme: dark)" srcset="public/img/brand/zudo-doc-lockup-white.svg"><img src="public/img/brand/zudo-doc-lockup.svg" alt="zudo-doc" height="64"></picture></h1>

Documentation base framework built with [zfb](https://www.npmjs.com/package/@takazudo/zfb), MDX, zudo-wind, and zudo-react islands.

This repository is both the framework's source and its own showcase: the content under `src/content/` is the live documentation you see when running the dev server.

> Built on zfb. Current setup and authoring guidance in this repository targets the zfb runtime exclusively.

## Tech Stack

- **[zfb](https://www.npmjs.com/package/@takazudo/zfb)** (`@takazudo/zfb`) — static site generator with MDX content collections, file-routed `pages/`, and a built-in dev/build/preview/check CLI
- **MDX** — content authored under `src/content/`; pipeline configured in `zfb.config.ts`
- **zudo-wind** — zfb's owned utility compiler, configured by `zudoDoc()` and the package `wind.json` manifest
- **zudo-react** — interactive islands (TOC scroll spy, sidebar toggle, theme switch, search) and server-rendered typography components
- **TypeScript** — strict mode throughout

## Quick Start

zfb and the Design Token Panel package (`@takazudo/zdtp`) are consumed as published npm packages — a plain install pulls everything, including zfb's prebuilt platform binary. The shared layout package (`@takazudo/zudo-doc`) is a workspace package built locally, not npm-consumed:

```sh
pnpm install   # requires pnpm (see packageManager in package.json)
pnpm dev       # zfb dev server on http://localhost:4321
```

## Common Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Dev server (zfb on :4321) + doc-history server (:4322) + `.claude/` and `.codex/` watchers |
| `pnpm dev:zfb` | zfb dev server only |
| `pnpm dev:network` | Dev server bound to `0.0.0.0` for LAN access |
| `pnpm build` | Static HTML export to `dist/` |
| `pnpm preview` | Package the built `dist/` for Cloudflare and serve it locally |
| `pnpm check` | Type checking (`zfb check` → `tsc --noEmit`) |
| `pnpm format` | Format MDX/Markdown content |
| `pnpm b4push` | Pre-push validation (format, drift, tags, tokens, typecheck, build, links, smoke) |

### If `pnpm dev` exits back to the prompt

`pnpm dev` runs several processes in parallel via `run-parallel`, which **aborts the others when
one exits non-zero**. So a fatal crash in any single one ends the whole session, with:

```
ERROR: "<task-name>" exited with 1.
```

Usually you can just re-run `pnpm dev`. Two cases where re-running alone will not help:

- **A syntax error already sitting in `packages/zudo-doc/src/`** — that package's
  `tsup --watch` exits non-zero when its *first* build fails, so the session dies at
  launch. Fix the error, then relaunch.
- **inotify exhaustion** (a WSL2 hazard). The errno tells you which limit to raise:
  `EMFILE` means `fs.inotify.max_user_instances` (128 by default) is exhausted, `ENOSPC`
  means `fs.inotify.max_user_watches` is. Raising the other one does nothing.

This is accepted behaviour rather than an open bug; `packages/zudo-doc/CLAUDE.md` explains
why, and why a `--continue-on-error` equivalent is deliberately *not* the fix.

## Internationalization

- English (default): `/docs/...` — content in `src/content/docs/`
- Japanese: `/ja/docs/...` — content in `src/content/docs-ja/` (mirrors the English tree)

When creating or updating any doc page, update both the English and Japanese versions. See `src/content/CLAUDE.md` for the full content-writing workflow.

## Project Structure

```
zfb.config.ts          # zfb engine config (content collections, MDX pipeline, plugins)
pages/                 # File-routed pages (.tsx)
packages/              # Workspace packages (layout + engine plugins, workers, generator, doc-history-server)
src/
├── components/        # zudo-react components (islands and server-rendered overrides)
├── config/            # Settings, sidebars, i18n, tag vocabulary, contrast utils
├── content/           # MDX content — docs/ (EN) and docs-ja/ (JA)
└── styles/            # CSS custom properties (`:root`); Wind configuration lives in `zfb.config.ts`
```

## Documentation

The framework documents itself. Run `pnpm dev` and browse the site, or read the MDX sources under `src/content/docs/`.

## License

MIT
