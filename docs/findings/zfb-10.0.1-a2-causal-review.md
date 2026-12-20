# ZFB 10.0.1 and the A2 build identity

[PR #4974](https://github.com/zudolab/zudo-doc/pull/4974) updates the ZFB family and the package inputs used by the injected-route fixture. The first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted | [50609845588](https://github.com/zudolab/zudo-doc/actions/runs/50609845588) | 17358704147 | `10df04e2238bc28524261f7254585a3a3f83ec70c81979c342ea444f01ad8e80` | `e09fff04c7eb4741401769a1f1411a1bb7a87cd4` |
| ZFB update | [50627581419](https://github.com/zudolab/zudo-doc/actions/runs/50627581419) | 17367130102 | `406c5cf8e70a7ec542dab069312b7f41dc4746feb1fdb73bde1cf8ad870d23cd` | `7860e3062e411922ac31766b5d9fcb8a8b57a054` |

The archive digests matched GitHub. The candidate checkout has parents `cf8f32b2f` and `446185f39`. Its tree equals the candidate tree. Each normalized file matched its manifest digest and the accepted capture matched the checked-in reference.

| Page | Raw bytes in both captures | Build markers |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

In all three normalized pages, replacing `data-zfb-build=09a70c75ba125e58` with `data-zfb-build=3d07d8d9e0b481dd` reproduced the accepted bytes exactly. The raw HTML also changed `islands-96ce8ab5.js` to `islands-1feb398a.js`. Reversing both substitutions reproduced all accepted raw bytes. The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
