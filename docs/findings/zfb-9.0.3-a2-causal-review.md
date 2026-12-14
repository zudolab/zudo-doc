# ZFB 9.0.3 A2 fingerprint comparison

Adopting the ZFB 9.0.3 family (PR #4906) changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run. The accepted fingerprints are the hashes checked in before this update (`data-zfb-build=3344b30d66ff912e`, PR #4903).

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| ZFB 9.0.3 before rebaseline | [49316738984, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/49316738984) | `16768601306` · `sha256:f9d4cd149dab9741e83783e7858bb42db793c289f019fc7ca6450e8479e199dc` | `5a88b130f68c226cd4d40d03bbc21a2dc7fc4ad2` |

The candidate run failed only the three normalized-HTML hash assertions. Content assertions in the same suite passed. Replacing only `data-zfb-build=fe725e5dcc3d80e7` with `data-zfb-build=3344b30d66ff912e` in each normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

Those raw lengths match the 9.0.1 and 17.0.0 captures. The candidate raw HTML references `islands-49e6b00c.js` and `styles-e9ccc35e.css`. The stylesheet name is the one recorded after the 2026-12-12 Round 03 rebaseline. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
