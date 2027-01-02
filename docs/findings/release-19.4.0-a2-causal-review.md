# Release 19.4.0 A2 build identity review

[Release PR #5016](https://github.com/zudolab/zudo-doc/pull/5016) changes the lockstep package versions to 19.4.0. The first hosted run selected six inputs and executed all 20 A2 cases. The three normalized page fingerprints failed. The other 17 cases passed.

## Hosted captures

| Capture | PR Checks, attempt 1 | Artifact | ZIP SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted, #5013 | [53119059654](https://github.com/zudolab/zudo-doc/actions/runs/53119059654/job/164489930259) | 18392538613 | `0d745faa7fe5c68fab6e84f74f0415f969327511a278db71d4ab69fbddc69df6` | `88a34940e321999328f558f09127ec70d760ee5d` |
| Candidate, #5016 | [53129049418](https://github.com/zudolab/zudo-doc/actions/runs/53129049418/job/164521135079) | 18396283927 | `5b969a946c7dca6414ecfc34592feed2539dbd41302400db88eef67cb1e6afd6` | `e9cafab147d629d3f22efa30a87a7e2c2741dc11` |

Both ZIP digests and sizes match GitHub. All eight entries in each archive passed CRC verification. Both manifests identify the checkouts recorded in the job logs. The accepted checkout has the same tree as the release base `32b6021d5d1a6ec7b72410bbd09ad85348543e51`. The candidate checkout has the same tree as release head `20ea311f8d9b02375064daff7b0de38195e65e00`.

## Byte comparison

The calculated normalized SHA-256 values match both manifests. The three accepted hashes match the previous checked-in reference.

| Page | Normalized bytes in each capture | Build markers | Residual bytes after reversal |
| --- | ---: | ---: | ---: |
| `404.html` | 58,573 | 1 | 0 |
| `docs/getting-started/index.html` | 76,363 | 3 | 0 |
| `docs/getting-started/coverage/index.html` | 87,721 | 5 | 0 |

Replacing only `data-zfb-build=c61b3ee19ce9ad77` with `data-zfb-build=51a9488fa4dc2e05` reproduced every accepted normalized page byte for byte. The forward substitution also reproduced all three candidate pages exactly.

Only the three expected fingerprints change. The normalizer and strict assertions stay unchanged. A fresh hosted A2 run must verify the corrected release candidate.
