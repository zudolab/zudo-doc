# A2 causal review for release 19.3.3

On 2026-12-30, the [initial A2 job for #5011](https://github.com/zudolab/zudo-doc/actions/runs/52676494968/job/163019951509) executed and failed the three strict page fingerprints. The local run on `bdbb4148952d071cc6c0276b8edc1e4a4bb9f177` passed 17 of 20 tests. All three failures matched the hosted assertion values.

## Hosted evidence

| Revision | PR Checks run | Artifact | Checkout from manifest |
| --- | --- | --- | --- |
| Accepted #5010 | [52635186982](https://github.com/zudolab/zudo-doc/actions/runs/52635186982) | 18193531274 | `37d46aaf2e53bb66ee13ff59dd6915d03fd10870` |
| Initial #5011 | [52676494968](https://github.com/zudolab/zudo-doc/actions/runs/52676494968) | 18209437537 | `645ef7823ee17859decdeee92110d8fac35d0cfa` |

The accepted ZIP contained 125,697 bytes with SHA-256 `dfd5a0b0052331d2ed989cfb342f9966cd308e7dc3190a4d5af1956535b8b7fc`. Its checkout tree matches release base `a3ae238151630e6ff91550c324dd1ad612ee5e9b`, and its normalized hashes match the prior references.

The candidate ZIP contained 125,704 bytes with SHA-256 `db65774d3354da21695d3440c80fb4993ad999f97c82315b5b40ed74e7a8fd1d`. Its checkout has the release base and initial candidate as parents and the same tree as the candidate. Both archives passed CRC checks. All raw and normalized pages matched the corresponding local captures.

## Per-page comparison

The release bump from 19.3.2 to 19.3.3 changed the observed native build ID from `cc17266ad801d8b9` to `734098234b35a799`. Independent review and a second comparison confirmed that substituting the accepted ID back into each normalized page restored the exact accepted bytes.

| Page | ID occurrences | Normalized bytes | Candidate SHA-256 |
| --- | ---: | ---: | --- |
| 404 | 1 | 58573 | `6e8373ec9d4b86d2c14319827e6c2a439b89ea47a7c2e7e7450b8a62ccece55e` |
| Getting Started | 3 | 76363 | `7218b2c738caf5d502892c898cc0440eec1a03e896f167649d00f635f54bb363` |
| Coverage | 5 | 87721 | `4c96c1a90c555eacf866854188146de910d2a04283ab4e1d93f29daaf3e2290b` |

Each raw page also changed one script filename from `islands-342aa8cb.js` to `islands-f9432933.js`. Reversing both substitutions restored the accepted raw files at 58,567, 76,357 and 87,715 bytes respectively. No residual differences remained.

Only the three expected hashes change. The updated release candidate still requires fresh executed A2 evidence and independent review.
