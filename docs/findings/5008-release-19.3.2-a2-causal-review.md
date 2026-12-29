# A2 causal review for release 19.3.2

The first [PR Checks run for #5008](https://github.com/zudolab/zudo-doc/actions/runs/52557715835) selected and executed A2. Seventeen tests passed. Three strict HTML fingerprints failed on candidate `30a2bfada52876c08cd7fb4c8ab0a00096dd16d3` against main `cf939b468d545587c55a3b8877da126b2c2dd1b9`.

## Hosted captures

| Source | Run | Artifact | Checkout |
| --- | --- | --- | --- |
| Accepted #5007 | 52546589498 | 18154698059 | `d667f5ab6e64e882fea7ff604a07297e8b6a0116` |
| Initial #5008 | 52557715835 | 18158489085 | `7662f4b5b656f81ca385ac051880e25437d467e3` |

The accepted archive has SHA-256 `4f8c64e029a6661a10d6e34d7e66591529d328c3b5f91dbebef72aa21aa69e31`. Its normalized files match the three prior references. The candidate archive has SHA-256 `821a3646320086e101d41473079da55f335b8caa213ed7a4199cb59914952c3b`. All six candidate HTML files match fresh local captures byte for byte.

## What changed

The version change from 19.3.1 to 19.3.2 changed 83 package labels in the 122-node browser graph. Source digests, edges, placeholder JavaScript and resources stayed identical. Two local compiler captures and independent review reproduced the new native build ID. The full digest is `be6a9133449c62631447c2aeca099d7584ff2c31745a758a0e5f853c299759ca`.

Replacing only the candidate `data-zfb-build` value `be6a9133449c6263` with `832938813fac8cbd` reproduced every accepted normalized byte. The lengths remained constant.

| Page | ID occurrences | Normalized bytes | Candidate SHA-256 |
| --- | ---: | ---: | --- |
| 404 | 1 | 58573 | `b11f845b8e1e1cc172c0e16b4527a3d9c82b4cf0f6aa03a86087c192e6207a5e` |
| Getting Started | 3 | 76363 | `e3907a8933d593da5ffe7f22a80c44622c07a830b3fd825d0af7d685ee3e138d` |
| Coverage | 5 | 87721 | `954c9044acbb52431cf63669785e8aa883789b01dc2833962cebdfd92daa2c4f` |

Each raw page also changed one script filename from `islands-6aed1f98.js` to `islands-daba0ec7.js`. Substituting the new ID at both occurrences in the accepted entry script reproduced the new filename digest prefix. Reversing the filename and ID changes restored all three raw captures exactly.

Only the three strict expectations change. The selector, normalization and assertions remain intact. Fresh PR Checks must execute A2 on the updated candidate before acceptance.
