# 17.1.0 A2 fingerprint comparison

The 17.1.0 release commit changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run on release PR #4929. The accepted fingerprints are the hashes checked in before this update (`data-zfb-build=6cc5ad385d47a312`, PR #4926).

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted reference (PR #4926) | [50298501195, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50298501195) | `17226574968` · `sha256:41eef38c90cfa4ab679545eae76b3fdf170aa012e5a1e4b1cf7689a2ede851df` | `c509f9f58dbcacc9ce1c406c0d98f5ce3c4515c6` |
| 17.1.0 before rebaseline | [50371163471, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50371163471) | `17260196430` · `sha256:d2986f5cc9af9cf62e8dea5f82f4c69f8707a6715b7d1860bb5b0784d966f0be` | `dd6a61b138ad60605881470314b2c1837d20b501` |

The accepted capture's `manifest.json` hashes equal the previous checked-in reference. The candidate run failed only the three normalized-HTML hash assertions. Content assertions in the same suite passed (17 passed, 3 failed). Each normalized page pair has equal lengths. Replacing only `data-zfb-build=e7b61e43079040ff` with `data-zfb-build=6cc5ad385d47a312` in each candidate normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

Those raw lengths match the accepted capture. After neutralizing the build identity and the content-hashed islands filename, the raw pages are byte-identical to that capture. The candidate raw HTML references `islands-e9838f4c.js` (previously `islands-7748ae87.js`) and `styles-cd577930.css`, which is unchanged. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
