# 17.0.1 A2 fingerprint comparison

The 17.0.1 release commit changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run. The accepted fingerprints are the hashes checked in before this update (`data-zfb-build=fe725e5dcc3d80e7`, PR #4906).

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| 17.0.1 before rebaseline | [49333065293, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/49333065293) | `16776629504` · `sha256:c3205343bd232321b9174fcc181988ff4a3651f7df7cfa0d7de8f63a77a323cc` | `e8adc1401a7d4bce5cd2089fc129533650b1555a` |

The candidate run failed the three normalized-HTML hash assertions. Replacing only `data-zfb-build=5797919f9a982068` with `data-zfb-build=fe725e5dcc3d80e7` in each page makes its normalized SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

Those raw lengths match the 9.0.3 capture. The candidate raw HTML references `islands-575cc724.js` and `styles-e9ccc35e.css`. The stylesheet name is the one recorded for the 9.0.3 capture. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
