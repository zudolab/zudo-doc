# Release 19.1.4 and the A2 build identity

[PR #4984](https://github.com/zudolab/zudo-doc/pull/4984) updates the ZFB family to 10.1.0, the lockstep package versions and the changelogs used by the native build. The first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted | [50880309222](https://github.com/zudolab/zudo-doc/actions/runs/50880309222) | 17471472791 | `31497e956eaf95a19a4ff325e0e6be6c9e1f57ba5c9528b26b1c9f61b1cd90b4` | `4d9ff911e4df70f6ea23ebd0ea1eb0200091865a` |
| 19.1.4 | [51252810540](https://github.com/zudolab/zudo-doc/actions/runs/51252810540) | 17628527824 | `5504338028f7d00c2c1bc32d76cacf800bc46cab4cab87f084b824d61a4dd8fa` | `82b2ca646cf5368a3f2ce65398c0ab614f22a317` |

The archive digests matched GitHub. The candidate checkout has parents `d45d8d54e` and `7f013fb0f`. Its tree equals the candidate tree. Each normalized file matched its manifest digest and the accepted capture matched the checked-in reference.

| Page | Raw bytes in both captures | Build markers |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

In all three normalized pages, replacing `data-zfb-build=639d50161a98ed83` with `data-zfb-build=5d6e521d9a117e43` reproduced the accepted bytes exactly. The raw HTML also changed `islands-a3a54df7.js` to `islands-e64b0cb1.js`. Reversing both substitutions reproduced all accepted raw bytes. The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
