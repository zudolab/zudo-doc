# 18.0.0 A2 fingerprint comparison

The 18.0.0 release candidate changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run on release PR #4962. The accepted fingerprints are the hashes checked in before this update (`data-zfb-build=c83b74913b90a833`, starter nav/footer PR #4960), certified by that PR's passing hosted A2 run.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted reference (PR #4960) | [50471586896, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50471586896) | `17303381565` · `sha256:f38cdadea23a4de022b8c1c20c5a6265ec4fb64255aa7e4a0d37a19a52434c9a` | `5700c7e5f14fb3a2f251fccd9c397dab129bc4a3` |
| 18.0.0 before rebaseline | [50475514646, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50475514646) | `17305095755` · `sha256:bdbb85308b0d03549cc2ee5fd38a7b9ffbad67f508775ffa2c3c3cef8b8d74fc` | `e03d625f13ae719a1804bc0df206f4d0574bcf69` |

The accepted capture's `manifest.json` hashes equal the previous checked-in reference. The candidate run failed only the three normalized-HTML hash assertions. Each normalized page pair has equal lengths. Replacing only `data-zfb-build=6bc4aa88e89d6e3c` with `data-zfb-build=c83b74913b90a833` in each candidate normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

Those raw lengths match the accepted capture. After neutralizing the build identity and the content-hashed islands filename, the raw pages are byte-identical to that capture. The candidate raw HTML references `islands-75e82e86.js` (previously `islands-4b549a80.js`) and `styles-d1bd8948.css`, which is unchanged. The identity change comes from the 18.0.0 version bump in the release commit; no package source changed between the accepted capture and the candidate. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
