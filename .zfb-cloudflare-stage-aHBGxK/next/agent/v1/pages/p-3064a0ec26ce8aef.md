Released: 2026-11-10

### Breaking Changes

- The Classic theme pack's slug is now `classic`. Choosing Classic writes `themePack: "classic"`, and `--theme-pack classic` (or `"themePack": "classic"` in a preset) selects it. `--theme-pack default` is rejected as an unknown pack. (f3f3dd66)
- A fresh scaffold pins `@takazudo/zudo-doc` and `@takazudo/zudo-doc-history-server` at `^10.0.0`, and the ZFB family at `^6.0.1`. (9e586638)

### Other Changes

- Generated projects pin ZDTP 0.9.3. (e7bd75da)
- MCP scaffolds pin Wrangler 4.160.0. That pin is not applied to every Cloudflare project. `@cloudflare/workers-types` 5.20261110.1 is the workspace devDependency, not a generated-project pin. Adapter-mode `zfb preview` treats Wrangler 4.85.0 as a minimum; a newer version logs that it is above the tested baseline and proceeds.