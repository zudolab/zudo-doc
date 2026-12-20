# Release 19.1.0 and the A2 build identity

[PR #4975](https://github.com/zudolab/zudo-doc/pull/4975) updates the lockstep package versions and changelogs used by the native build. The first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted | [50627756695](https://github.com/zudolab/zudo-doc/actions/runs/50627756695) | 17367070820 | `f308540fa47c857b0f03572c7205fc2bbdc56c07d0242efc7a79194b63ec2db7` | `7ac4dbbbef178445a93eddf4daeebacb3775bb57` |
| 19.1.0 | [50631076398](https://github.com/zudolab/zudo-doc/actions/runs/50631076398) | 17367574685 | `f40d47f3985c31158243425d87b6b17fff5328a995f07465d39fae7e224d4e84` | `237c0703460885fd681704f845932e8ee4c07b8a` |

The archive digests matched GitHub. The candidate checkout has parents `3c4265fb0` and `3b3e74e63`. Its tree equals the candidate tree. Each normalized file matched its manifest digest and the accepted capture matched the checked-in reference.

| Page | Raw bytes in both captures | Build markers |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

In all three normalized pages, replacing `data-zfb-build=139ccc6c2665ef14` with `data-zfb-build=09a70c75ba125e58` reproduced the accepted bytes exactly. The raw HTML also changed `islands-1feb398a.js` to `islands-7d8bc85b.js`. Reversing both substitutions reproduced all accepted raw bytes. The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
