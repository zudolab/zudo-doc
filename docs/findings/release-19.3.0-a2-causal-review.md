# Release 19.3.0: A2 build identity rebaseline

[PR #4997](https://github.com/zudolab/zudo-doc/pull/4997) only bumps the lockstep versions to 19.3.0 and adds release notes. Its first run failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted (19.2.0, PR #4996) | [51598777552](https://github.com/zudolab/zudo-doc/actions/runs/51598777552) | 17773511151 | `b36d2fab0a48e13772a0e392f93a7ca19b7e192680dc174aab49e255553c890a` | `9c8b9160065ce823cf8a16c8c0e493baf922961e` |
| 19.3.0 | [51603965472](https://github.com/zudolab/zudo-doc/actions/runs/51603965472) | 17774203831 | `7b434c88e4d79e6201e465a3f7f1888b27031c417d62d1fa5558e26d18a282ba` | `b9cf257eadda670260eb828f54f6d74280891a98` |

The archive digests matched GitHub. The accepted capture's manifest hashes equal the checked-in reference.

| Page | Raw bytes (both) | Normalized bytes (both) | Build markers |
| --- | ---: | ---: | ---: |
| `404.html` | 58,222 | 58,228 | 1 |
| `docs/getting-started/index.html` | 75,998 | 76,004 | 3 |
| `docs/getting-started/coverage/index.html` | 87,296 | 87,302 | 5 |

## Version bump only

In all three normalized pages, replacing `data-zfb-build=c12926c45ce6a874` with `data-zfb-build=bceda6e4ec52a087` reproduced the accepted capture exactly. The raw HTML also changed `islands-6cf49b77.js` to `islands-8bcfa905.js`; reversing both substitutions reproduced all raw bytes. No other residual.

The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
