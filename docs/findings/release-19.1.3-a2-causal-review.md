# Release 19.1.3 and the A2 build identity

[PR #4982](https://github.com/zudolab/zudo-doc/pull/4982) updates the lockstep package versions and changelogs used by the native build. The first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted | [50863424222](https://github.com/zudolab/zudo-doc/actions/runs/50863424222) | 17464118366 | `3cfc1b91c7cc1e89b9e54907517fa64367311341e7486a2900119568a9561b9b` | `89921d6ca5774f51612d295a0aa38786602859cc` |
| 19.1.3 | [50879694907](https://github.com/zudolab/zudo-doc/actions/runs/50879694907) | 17470544778 | `ac641490af82524ef666e4314c22a5ae45d62f8b4beb8912d22dd6d28111557b` | `46850b6e5e9108de2fb48f47a9c59c557d23a53b` |

The archive digests matched GitHub. The candidate checkout has parents `230774fe0` and `f3392e388`. Its tree equals the candidate tree. Each normalized file matched its manifest digest and the accepted capture matched the checked-in reference.

| Page | Raw bytes in both captures | Build markers |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

In all three normalized pages, replacing `data-zfb-build=5d6e521d9a117e43` with `data-zfb-build=869e42aee2743b7e` reproduced the accepted bytes exactly. The raw HTML also changed `islands-faa187d6.js` to `islands-a3a54df7.js`. Reversing both substitutions reproduced all accepted raw bytes. The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
