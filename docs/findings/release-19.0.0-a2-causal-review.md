# 19.0.0 A2 fingerprint comparison

The 19.0.0 release candidate changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run on release PR #4967. The accepted fingerprints are the hashes checked in before this update, certified by the passing hosted A2 run on PR #4966 after the ZFB 10.0.0 rebaseline.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted reference (PR #4966) | [50510795490, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50510795490) | `17319310487` · `sha256:dc2b723428789bf516fee18b897b29c35188a2cd937f6ee8acd09238f13588e8` | `725cfc6aa2451d29ad647d146c2a8c58adbfb6fa` |
| 19.0.0 before rebaseline | [50514123653, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50514123653) | `17320515564` · `sha256:8a06e7a6c6532a67fc7d751aacb49db79f5236116ce5788d6731c8c93664d4e5` | `af80143a68ea7780449177e4d84ff6838185f659` (merge source `464954b3829bdb927b1517c247de5a38cc6e0da4`) |

The accepted capture's `manifest.json` hashes equal the previous checked-in reference. The candidate run failed only the three normalized-HTML hash assertions. The other 17 assertions in that describe passed. Each normalized page pair has equal lengths. Replacing only `data-zfb-build=86ae715dfc7e3731` with `data-zfb-build=134edd71876766d7` in each candidate normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

Those raw lengths match the accepted capture. After neutralizing the build identity and the content-hashed islands filename, the raw pages are byte-identical to that capture. The candidate raw HTML references `islands-47e78aad.js` (previously `islands-aaf4a6d1.js`) and `styles-d1bd8948.css`, which is unchanged. The identity change comes from the 19.0.0 version bump in the release commit; no package source changed between the accepted capture and the candidate. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
