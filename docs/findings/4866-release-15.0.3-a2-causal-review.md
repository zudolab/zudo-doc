# 15.0.3 A2 fingerprint comparison

The lockstep version bump to 15.0.3 and the ZDTP 0.10.3 pin change the native build identity recorded by the strict injected-route fingerprints. Both archives were retrieved from GitHub Actions. Their artifact-service SHA-256 digests are the ones listed below.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Accepted | [46939369191, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/46939369191) | `15638327028` · `sha256:d6da6ee09ef3545ebd2cd97acd0e7c2b28f1cae4fc2d5ffc73743703f7c11941` | `3692a0e55cb4573a2ebbed02d6fc325dc24c834c` |
| 15.0.3 before rebaseline | [46950212895, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/46950212895) | `15642568087` · `sha256:51633caebc254271a0ee45ca2353b41e7301395dddf21bf907a8d0cf69f4e2d8` | `c7c46354c8a4f33de384200594eedbe04368fdeb` |

The accepted checkout is the synthetic merge of `7b3908572c1ebb6e3dd716240dfadc4492852319` into `3df73d96413774ab0c62700b1e75fec539011065` (tree `2074a4edbdd06ebcb4551df8d427dd42d7152dba`). Its `manifest.json` hashes equal the reference that was checked in before this update.

The candidate checkout is the synthetic merge of `80be392837a8c41b08d36a8ef851ceab7903b170` into `acc7ec3968a1953b79eb41e3ffdae8032b444f1d` (tree `de1050b77e01076f4b99c9f1458a75bee24bb673`). The three strict fingerprints failed. Every other required check on that run passed.

The accepted archive matches all three previous checked-in hashes. Replacing only `data-zfb-build=e86ae3ece2c4d32e` with `data-zfb-build=df43715ad64ef3ec` in the candidate's normalized HTML reproduces the accepted bytes exactly.

| Page | Normalized bytes in both captures | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,079 | 1 |
| `docs/getting-started/index.html` | 68,042 | 2 |
| `docs/getting-started/coverage/index.html` | 79,433 | 4 |

The raw HTML has one additional change per page, from `islands-fec012ec.js` to `islands-e4d1581c.js`. `styles-44b6f341.css` is unchanged. Restoring the old identity and islands entry filename reproduces all three raw pages byte-for-byte. This update preserves the normalizer and the strict identity contract. The release still requires a fresh hosted A2 pass on the updated PR head.
