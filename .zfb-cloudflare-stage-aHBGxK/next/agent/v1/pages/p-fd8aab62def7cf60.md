Released: 2026-11-13

### Breaking Changes

- The `tauri` and `tauriDev` features are removed, so the generator no longer scaffolds `src-tauri/`, `src-tauri-dev/`, the Tauri scripts, or `findInPage: true`. Versions already published still offer them. The "Retired Tauri Desktop Modes" guide lists the clean-up steps. (#4758)
- `--tauri` and `--tauri-dev`, including `=true` and any other enabling value, fail with a clear error before any files are written. JSON presets and programmatic `features` arrays that list `tauri` or `tauriDev` are rejected before writing. (#4758)
- `--no-tauri`, `--no-tauri-dev`, `--tauri=false` and `--tauri-dev=false` are still accepted as unadvertised no-ops, so older exported commands keep working. New output never emits them. (#4758)
- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^11.0.0`.

### Features

- New `--content-signals <list>` flag, written in the `robots.txt` syntax (`search=yes,ai-input=yes,ai-train=no`), and the matching `contentSignals` preset JSON field and programmatic API option (an object of booleans) set the generated project's `contentSignals`. Invalid names, values, duplicates, empty entries and preset shapes are rejected before any files are written. Without them nothing is emitted. (#4767)

### Other Changes

- Generated projects pin ZDTP 0.9.7, and MCP scaffolds pin Wrangler 4.161.0.