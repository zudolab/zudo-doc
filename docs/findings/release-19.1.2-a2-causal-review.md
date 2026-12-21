# Release 19.1.2 and the A2 build identity

[PR #4980](https://github.com/zudolab/zudo-doc/pull/4980) updates the lockstep package versions and changelogs used by the native build. The first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted | [50692880468](https://github.com/zudolab/zudo-doc/actions/runs/50692880468) | 17392249065 | `ab4a8329eb280bd29fbb1ef8f122fb9ae569edb4321aebaefc1a3f3118ef735d` | `bb3044e83f04821ec99e7db9fb2e06310ee2455c` |
| 19.1.2 | [50862627588](https://github.com/zudolab/zudo-doc/actions/runs/50862627588) | 17463258635 | `3d06de3bb946b11a61c1afdee96f88a188894bcfa92e3217676037e6280d51da` | `2f9ef04174a138a1bbcd6a1fac31d7c8eaf3fc3e` |

The archive digests matched GitHub. The candidate checkout has parents `5d44c5546` and `2318ec614`. Its tree equals the candidate tree. Each normalized file matched its manifest digest and the accepted capture matched the checked-in reference.

| Page | Raw bytes in both captures | Build markers |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

In all three normalized pages, replacing `data-zfb-build=869e42aee2743b7e` with `data-zfb-build=3f2ae424b9a9f404` reproduced the accepted bytes exactly. The raw HTML also changed `islands-6fbcd26b.js` to `islands-faa187d6.js`. Reversing both substitutions reproduced all accepted raw bytes. The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
