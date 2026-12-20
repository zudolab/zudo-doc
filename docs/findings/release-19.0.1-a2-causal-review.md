# 19.0.1 A2 fingerprint comparison

The 19.0.1 release candidate changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run on release PR #4970. The accepted fingerprints are the hashes checked in before this update, certified by the passing hosted A2 run on PR #4969 (the `container` manifest fix), whose A2 step executed.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted reference (PR #4969) | [50585348855, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50585348855) | `17348609696` · `sha256:b3090cd838e06d09ff4723004519353ede85c18abd2d5e63017160573f7f5a89` | `fe3baa68f214dabb414799c24ffde7624171bde7` |
| 19.0.1 before rebaseline | [50586286476, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50586286476) | `17349514109` · `sha256:c0103417492ce539bde158ec8e1a9e8ad5c7349a6c6234a2bdc4c8aad2fd5383` | `7895a83806cb94c83347b326b04cd832585a12ba` |

The accepted capture's `manifest.json` hashes equal the previous checked-in reference. Each normalized page pair has equal lengths. Replacing only `data-zfb-build=92c9b3d7a0ed3397` with `data-zfb-build=86ae715dfc7e3731` in each candidate normalized page reproduces the accepted bytes exactly.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

Those raw lengths match the accepted capture. The candidate raw HTML references `islands-f5ee1a88.js` (previously `islands-47e78aad.js`) and `styles-52c1789f.css`, which is unchanged. The identity change comes from the 19.0.1 version bump in the release commit; no package source changed between the accepted capture and the candidate. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
