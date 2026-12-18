# ZFB 9.2.0 A2 fingerprint comparison

Adopting the ZFB 9.2.0 family (PR #4925, issue #4923) changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run. The baseline archive is the passing A2 diagnostic from PR #4921, whose tree is the current `main` content (`46bd0e80c862f9cc094958850c1c019eef8f3c3d`) and whose hashes are the checked-in reference.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Baseline, ZFB 9.1.0 | [50169638780, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50169638780) | `17170485116` · `sha256:dcb45a91b0f8cb4052d92a98b29f6e38df90cae99a8f18084b0042d38c831152` | `c136fb785b612fa8d1bc078cf0e2d6e97893976d` |
| ZFB 9.2.0 before rebaseline | [50290142170, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50290142170) | `17223916761` · `sha256:ebbb331ac32c1654cca0d03590af64ee3e7ef6d51e6fc533c2e9ccd0940a0104` | `a012afd668b5dd7504eccc6bc7ceac7ec387eaaa` (merge source `71439185b9c2eb9e9a45b9722a4d06a0fd32b5f5`) |

The candidate run failed only the three normalized-HTML hash assertions. Replacing only `data-zfb-build=7afe39c3572f8842` with `data-zfb-build=81bb9af6cc444b0b` in each candidate normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,252 | 1 |
| `docs/getting-started/index.html` | 69,019 | 3 |
| `docs/getting-started/coverage/index.html` | 80,328 | 5 |

The raw lengths are unchanged. After neutralizing the build identity and the content-hashed asset filenames, the raw pages are byte-identical to the baseline capture. The island bundle moves from `islands-cd265326.js` to `islands-fed6c149.js`, which follows the `@takazudo/zfb-runtime` 9.2.0 client-router fixes. `styles-cd577930.css` is unchanged. The normalizer strips both filenames, so neither enters the fingerprint. ZFB 9.2.0's heading-slug, minify-whitespace and base-prefix fixes produce no difference on these fixture pages. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
