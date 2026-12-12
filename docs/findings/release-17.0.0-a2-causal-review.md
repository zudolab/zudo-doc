# 17.0.0 A2 fingerprint comparison

The lockstep version bump to 17.0.0 changes the native build identity recorded by the strict injected-route fingerprints. Both archives were retrieved from GitHub Actions.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted (ZFB 9.0.1 reference, PR #4898) | [48945912392, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/48945912392) | `16604529077` · `sha256:b6998c035072be053fdbe022c045fbd1d429c50d0b3776f56f34d3ee9fa5ce02` | `3d85418c8342d0c488bb8e0cbbcb8ff691c7f982` |
| 17.0.0 before rebaseline | [48947990815, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/48947990815) | `16604899574` · `sha256:6d3e0e87d84e1dc77737e00d883d9784495721f1034c08230e16bfbe08404d62` | `a3d3cab353b7e547170b1d6b1d67d1e7e423a67a` |

The accepted archive's `manifest.json` hashes equal the three hashes in `scripts/__tests__/fixtures/a2-route-reference.json` before this update. The candidate run failed only those three hash assertions.

Replacing only `data-zfb-build=bb3632b14942fe1a` with `data-zfb-build=b31a21f4dfbf2be0` in the candidate's normalized HTML reproduces the accepted bytes exactly.

| Page | Raw bytes in both captures | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

The raw HTML has one additional change per page, from `islands-0ee39378.js` to `islands-f1511180.js`. The normalizer and the strict identity contract are unchanged. The release still requires a fresh hosted A2 pass on the updated PR head.
