# Release 19.3.1: A2 build identity and ZFB 10.2.0 serializer rebaseline

[PR #4999](https://github.com/zudolab/zudo-doc/pull/4999) bumps the ZFB family to 10.2.0, related toolchain pins, and the lockstep versions to 19.3.1. Its first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted (19.3.0, PR #4997) | [51604677034](https://github.com/zudolab/zudo-doc/actions/runs/51604677034) | 17775392855 | `48b77710e13e72776d81ea7cbb4ca3342db3ab37e83eae3b6ed4e58cb1d95939` | `dce3b4f5aa17d4e5f50ebfc6452205045bb1df2b` |
| 19.3.1 | [51930681999](https://github.com/zudolab/zudo-doc/actions/runs/51930681999) | 17905347846 | `cf5ef8e3fb7b1ee7a20811eaaf7a4b4a07e767e296d62c7fb46df33ead5da976` | `b78b27f22e4cca9b7ba27c095d9da471c8e354a5` |

The archive digests matched GitHub. The accepted capture's manifest hashes equal the previous checked-in reference.

| Page | Accepted raw / normalized | Candidate raw / normalized | Build markers |
| --- | --- | --- | ---: |
| `404.html` | 58,222 / 58,228 | 58,273 / 58,279 | 1 |
| `docs/getting-started/index.html` | 75,998 / 76,004 | 76,063 / 76,069 | 3 |
| `docs/getting-started/coverage/index.html` | 87,296 / 87,302 | 87,421 / 87,427 | 5 |

## Explained residuals

Lengths are not equal, so this is not a version-only identity bump. After restoring `data-zfb-build=c12926c45ce6a874` in place of `data-zfb-build=00ec3d7587408aac`, the remaining byte differences are ZFB 10.2.0 HTML serialization:

- `minifyHtml` keeps authored attributes and no longer trims `class`/`style` values (`0fdb67b04`): trailing spaces in `class`, empty `value` on the sidebar filter inputs, and empty `class` on coverage TOC `<li>` items.
- Viewport content is `width=device-width, initial-scale=1` (space after the comma).
- SVG `viewbox` is emitted as `viewBox`.

The raw HTML also changed `islands-8bcfa905.js` to `islands-3fe15647.js`. Reversing the identity, islands filename, and the serializer substitutions above reproduced all raw and normalized bytes. No other residual.

The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
