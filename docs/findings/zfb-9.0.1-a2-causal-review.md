# ZFB 9.0.1 A2 fingerprint comparison

Adopting the ZFB 9.0.1 family (PR #4898) changes the native build identity recorded by the strict injected-route fingerprints. Both archives were retrieved from GitHub Actions.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted (ZFB 8.3.0, Round 03 reference) | [48907520364](https://github.com/zudolab/zudo-doc/actions/runs/48907520364) | `16587037652` · `sha256:2aec7f535363af2a6f3574bd6e4a79196d0f3d4d523ea33cea223153fec13a46` | `c9a33e3116031538e187c4c35d48cd4af20b265d` |
| ZFB 9.0.1 before rebaseline | [48943774138, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/48943774138) | `16603284700` · `sha256:102571ee8fb06d348ea3975037756962d8884c10642fd4c17f43325f1b92e623` | `9a705a31bb2fe7d2fa0381cc36c81bc3771907e2` |

The accepted archive's `manifest.json` hashes equal the three hashes in `scripts/__tests__/fixtures/a2-route-reference.json` before this update. The candidate run failed only those three hash assertions.

Replacing only `data-zfb-build=b31a21f4dfbf2be0` with `data-zfb-build=bc91aee388822eee` in the candidate's normalized HTML reproduces the accepted bytes exactly.

| Page | Raw bytes in both captures | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

The raw HTML has one additional change per page, from `islands-71a92d61.js` to `islands-0ee39378.js`. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
