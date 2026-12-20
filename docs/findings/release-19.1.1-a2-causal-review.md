# Release 19.1.1 and the A2 build identity

[PR #4977](https://github.com/zudolab/zudo-doc/pull/4977) updates the lockstep package versions and changelogs used by the native build. The first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted | [50688570399](https://github.com/zudolab/zudo-doc/actions/runs/50688570399) | 17391263065 | `bfeeeed71619fb3b4e9d5a6e95df1524b2ad7f0a3829eca8cc47232839fc6755` | `be5a889c0586f9504e11a4c15e66764a7edc7ce6` |
| 19.1.1 | [50692568602](https://github.com/zudolab/zudo-doc/actions/runs/50692568602) | 17392717627 | `8fe6bf5c11c949f28b89bf8f038a2b29814e6de8a67ffbebb93a3c395bea200c` | `7c7053fa07b12950d9ba39623697de19daee542a` |

The archive digests matched GitHub. The candidate checkout has parents `50963e03e` and `140059786`. Its tree equals the candidate tree. Each normalized file matched its manifest digest and the accepted capture matched the checked-in reference.

| Page | Raw bytes in both captures | Build markers |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

In all three normalized pages, replacing `data-zfb-build=3f2ae424b9a9f404` with `data-zfb-build=139ccc6c2665ef14` reproduced the accepted bytes exactly. The raw HTML also changed `islands-7d8bc85b.js` to `islands-6fbcd26b.js`. Reversing both substitutions reproduced all accepted raw bytes. The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
