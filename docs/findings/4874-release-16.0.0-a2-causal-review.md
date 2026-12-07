# 16.0.0 A2 fingerprint comparison

The lockstep version bump to 16.0.0 changes the native build identity recorded by the strict injected-route fingerprints. Both archives were retrieved from GitHub Actions. Their artifact-service SHA-256 digests are the ones listed below.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted | [47898840283](https://github.com/zudolab/zudo-doc/actions/runs/47898840283) | `16093664707` · `sha256:a9fd819ef54d882c5ab9b9abe2d8cefcf90ff1503b3c4537bc2f93448451cdc3` | `764db20d10ee35910bb536001844e90e707fdc3c` |
| 16.0.0 before rebaseline | [47902917941, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/47902917941) | `16095828342` · `sha256:62479c87daa696121cb776a046959c43ed32b5f7967058b3ff49f991193911f5` | `5f7eac9513316637c1ceb55d75fa3208d89200d0` |

The accepted checkout is the synthetic merge recorded by that run's `manifest.json` (`sourceHead` `764db20d10ee35910bb536001844e90e707fdc3c`). Its `manifest.json` hashes equal the reference that was checked in before this update. The PR head on that run was `ba1269cc3c81a765084c36e9f9d28b7c0b4b512e`.

The candidate checkout is the synthetic merge recorded by run 47902917941 (`sourceHead` `5f7eac9513316637c1ceb55d75fa3208d89200d0`). The PR head was `f63d44bf7847becc4af8455f4f542262c68e3320`. The three strict fingerprints failed. The only recorded assertion failures on that job are those three hashes.

The accepted archive matches all three previous checked-in hashes. Replacing only `data-zfb-build=bb3326f73954f3b8` with `data-zfb-build=637c62f7fd17cdc0` in the candidate's normalized HTML reproduces the accepted bytes exactly.

| Page | Raw bytes in both captures | Normalized bytes | Identity occurrences |
| --- | ---: | ---: | ---: |
| `404.html` | 57,073 | 57,017 | 1 |
| `docs/getting-started/index.html` | 68,661 | 68,604 | 3 |
| `docs/getting-started/coverage/index.html` | 79,970 | 79,909 | 5 |

The raw HTML has one additional change per page, from `islands-0e01f977.js` to `islands-89558803.js`. `styles-44b6f341.css` is unchanged. Restoring the old identity and islands entry filename reproduces all three raw pages byte-for-byte. This update preserves the normalizer and the strict identity contract. The release still requires a fresh hosted A2 pass on the updated PR head.
