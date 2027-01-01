# doc-history-server

Standalone document git-history package with two modes: a REST server for local dev (port 4322, proxied by the zudo-doc doc-history plugin) and a batch CLI that writes per-page JSON in CI's parallel `build-history` job. It exists separately so expensive git walks never block the documentation build. Flags and defaults are in `src/args.ts`; routes in `src/server.ts`.

`pnpm build` runs tsup for the ESM bundle and `tsc -p tsconfig.build.json` for declarations — tsup's `--dts` path needs the TypeScript compiler API, which TypeScript 7 does not ship.

## Key Design Decisions

- **One async extraction path.** Server and CLI both use `getDocHistoryAsync` (#1986); the CLI bounds it with a semaphore, so async `execFile`/`spawn` actually parallelizes. `execFileSync` remains only for the one-time repo-root probe. Keep new git work async.
- **Localhost-only bind.** The server binds `127.0.0.1` by default so full git history (including unpublished content) is not exposed on the LAN; the dev plugin proxies server-side. `--host 0.0.0.0` is an explicit opt-in.
- **Repo-relative paths** in responses, to avoid leaking absolute server paths.
- **`--follow` for renames**, with fallback strategies when it fails.
- **`exclude.ts` is duplicated by design** with `packages/zudo-doc/src/doc-history-exclude/` (#3110): that graph is always bundled while this package is an optional peer, so neither can import the other. The two are pinned by that package's `parity.test.ts`.
- **Paths under `pnpm --filter`.** `process.cwd()` is the package dir, so `resolveContentPath` resolves `--content-dir` / `--locale` against `INIT_CWD` (the repo root). Pass repo-root-relative paths (`src/content/docs`, `ja:src/content/docs-ja`) with no `../../`. A missing directory is a hard error, not a silent zero-entry run (#1907). `--out-dir` is the exception: stored verbatim, so CI keeps `../../doc-history-out`.
