# 17.1.1 A2 fingerprint comparison

The 17.1.1 release candidate changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run on release PR #4939. The accepted fingerprints are the hashes checked in before this update (`data-zfb-build=e7b61e43079040ff`, release PR #4929).

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted reference (17.1.0, PR #4929) | [50371568382, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50371568382) | `17260006556` · `sha256:5b2f42c2af4ce2cd5fc5cddd56c4da10dc06ae098fb89f2a5906c30b5d270c1e` | `9fbdde018c4166901673ca86825bd5d35136d6cb` |
| 17.1.1 before rebaseline | [50409798195, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50409798195) | `17277171494` · `sha256:82fb9b8bb295cc8d3f4fd3035ba6fc06581fe0c8833d8808c037b11c7cf12745` | `2474cba4be1360b8a59a7f21b2acf89c4ebc70a3` |

The accepted capture's `manifest.json` hashes equal the previous checked-in reference. The candidate run failed only the three normalized-HTML hash assertions. Each normalized page pair has equal lengths. Replacing only `data-zfb-build=6296e9a5f546e0c9` with `data-zfb-build=e7b61e43079040ff` in each candidate normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

Those raw lengths match the accepted capture. After neutralizing the build identity and the content-hashed islands filename, the raw pages are byte-identical to that capture. The candidate raw HTML references `islands-95cddae8.js` (previously `islands-e9838f4c.js`) and `styles-cd577930.css`, which is unchanged. The identity change spans the version bump and the package source changes merged since 17.1.0 (#4933, #4934, #4938); none of them changes the captured page content. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
