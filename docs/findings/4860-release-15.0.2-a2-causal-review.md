# 15.0.2 A2 fingerprint comparison

The lockstep version bump, ZFB 8.1.2, and its coupled dependency changes alter the native build identity recorded by the strict injected-route fingerprints. Both archives were retrieved from GitHub Actions and verified against the artifact service's SHA-256 metadata before extraction.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted | [46661093070, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/46661093070/job/142690533924) | `15494232313` · `sha256:fa8c26321d96d7304deb3a37b5ad7ccc8f2123582abf4dbb94770e15ae2d489f` | `b797da060d91d42da7252f7021d7a2a225a680b3` |
| 15.0.2 before rebaseline | [46736540237, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/46736540237/job/142961844188) | `15535182562` · `sha256:7c5cefbf88b81f041022979968877c7cbc8670b91febdb76ee15d8d714e45d4f` | `b5ae2d37f61caba01ab972f64dce8fd52ed6ee8d` |

The candidate checkout has parents `ab182ab03755d0705df8a5f9776e16b94a7c90dd` and `b3f14eaaa9e7ce6483f108c2e61e8f7aea064bf7`. Its tree is `6ef703d5851d1a65e4146b1a0acea2bb484b9725`. The hosted job logged `A2 decision: RUN` and passed 17 behavior checks. The three strict fingerprints failed.

The accepted archive matches all three checked-in hashes. Replacing only `data-zfb-build=0c03860f84c869b8` with `data-zfb-build=357340123935c5f4` in the candidate's normalized HTML reproduces the accepted bytes exactly. The repository's causal comparison also reported zero residual bytes after identity substitution.

| Page | Normalized bytes in both captures | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,079 | 1 |
| `docs/getting-started/index.html` | 68,042 | 2 |
| `docs/getting-started/coverage/index.html` | 79,433 | 4 |

The raw HTML has one additional change per page, from `islands-940169b2.js` to `islands-69280505.js`. Restoring the old identity and islands entry filename reproduces all three raw pages byte-for-byte. Normalization and the strict identity contract are unchanged. The release still requires a fresh hosted A2 pass on the updated PR head and separate integration verification.
