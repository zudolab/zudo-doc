# 17.0.2 A2 fingerprint comparison

The 17.0.2 release commit changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run. The accepted fingerprints are the hashes checked in before this update (`data-zfb-build=c669c5f4cc076d33`, PR #4911).

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| 17.0.2 before rebaseline | [49774569265, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/49774569265) | `16987156213` · `sha256:25ff4355b7461e89ca8963c16e5f26941b8bc4683ef095768dcf85a20b359f9c` | `7e3421ec84992bedbda8004ecb29af6047c315ab` |

The candidate run failed only the three normalized-HTML hash assertions. Content assertions in the same suite passed (17 passed, 3 failed). Replacing only `data-zfb-build=a9e9c66c906aef38` with `data-zfb-build=c669c5f4cc076d33` in each normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

Those raw lengths match the 9.1.0 capture. After neutralizing the build identity and the content-hashed asset filenames, the raw pages are byte-identical to that capture. The candidate raw HTML references `islands-6cfd8c21.js` and `styles-cd577930.css`. The stylesheet name is unchanged from the 9.1.0 capture. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
