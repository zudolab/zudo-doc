# ZFB 9.1.0 A2 fingerprint comparison

Adopting the ZFB 9.1.0 family (PR #4911) changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run. The accepted fingerprints are the hashes checked in before this update (`data-zfb-build=5797919f9a982068`, the 17.0.1 release).

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| ZFB 9.1.0 before rebaseline | [49763990195, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/49763990195) | `16982685741` · `sha256:c4f5163ad55d66cc4eb654fe4e4774c6b931fa8514dfb67be38bf777a17bb077` | `ddb5e54de436a411c0fa512be310a8b92938af12` |

The candidate run failed only the three normalized-HTML hash assertions. Content assertions in the same suite passed (17 passed, 3 failed). Replacing only `data-zfb-build=c669c5f4cc076d33` with `data-zfb-build=5797919f9a982068` in each normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

Those raw lengths match the 9.0.3 and 17.0.1 captures. After neutralizing the build identity and the content-hashed asset filenames, the raw pages are byte-identical to the 17.0.1 capture. The candidate raw HTML references `islands-4a620c0a.js` and `styles-cd577930.css`. The stylesheet name moved from `styles-e9ccc35e.css` because zudo-wind 9.1.0 regenerated `packages/zudo-doc/dist/compiled.css` (ring and elevation properties, a responsive `.container`, and `.shadow-lg` composing those layers). The normalizer strips both filenames, so that change does not enter the fingerprint. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
