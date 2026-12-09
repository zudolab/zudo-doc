# 16.0.1 A2 fingerprint comparison

The lockstep version bump to 16.0.1 changes the native build identity recorded by the strict injected-route fingerprints. Both archives were retrieved from GitHub Actions. Their artifact-service SHA-256 digests are the ones listed below.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted (8.3.0 reference) | [48292595484, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/48292595484) | `16279156234` · `sha256:63090f8232ed36c5e1bdb961b33e04d476f48a133b142b84fcecda29525d6082` | `c582f88d523e7d745cefde0f661a74360d4980a7` |
| 16.0.1 before rebaseline | [48300172810, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/48300172810) | `16283010896` · `sha256:85172b24f0cc6bd4bed8128e1b45b7d93d43e69d7fca1f89c873235ea8952c75` | `e47ac68358b82962fe36ca53f1c2cd9d71ff20c8` |

The accepted archive is the capture checked in for the ZFB 8.3.0 bump. Its `manifest.json` hashes equal the three hashes in `scripts/__tests__/fixtures/a2-route-reference.json` before this update. That run's PR head was `4274a5ce0befb31999788d228ec683e8db15212b`.

The candidate checkout is the synthetic merge recorded by run 48300172810 (`sourceHead` `e47ac68358b82962fe36ca53f1c2cd9d71ff20c8`). The PR head was `684b76e120c2a437543dd01a121dc76a2e8641dc`. The three strict fingerprints failed. The only recorded assertion failures on that job are those three hashes.

The accepted archive matches all three previous checked-in hashes. Replacing only `data-zfb-build=cf460cf24b4cc0fd` with `data-zfb-build=428919b14847d242` in the candidate's normalized HTML reproduces the accepted bytes exactly.

| Page | Raw bytes in both captures | Normalized file bytes | Identity occurrences |
| --- | ---: | ---: | ---: |
| `404.html` | 57,073 | 57,079 | 1 |
| `docs/getting-started/index.html` | 68,661 | 68,667 | 3 |
| `docs/getting-started/coverage/index.html` | 79,970 | 79,976 | 5 |

The raw HTML has one additional change per page, from `islands-a376ffb5.js` to `islands-c6c75cc6.js`. `styles-44b6f341.css` is unchanged. Restoring the old identity and islands entry filename reproduces all three raw pages byte-for-byte. This update preserves the normalizer and the strict identity contract. The release still requires a fresh hosted A2 pass on the updated PR head.
