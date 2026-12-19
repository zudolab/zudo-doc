# ZFB 10.0.0 A2 fingerprint comparison

Adopting the ZFB 10.0.0 family (PR #4964) changes the native build identity recorded by the strict injected-route fingerprints. The candidate archive is the A2 diagnostic from the failed PR Checks run. The baseline archive is the passing A2 diagnostic from the 18.0.0 release PR #4962 after that release's rebaseline, whose `manifest.json` hashes equal the previous checked-in reference.

| Capture | PR Checks run and attempt | Diagnostic artifact | Tested checkout |
| --- | --- | --- | --- |
| Baseline, 18.0.0 | [50475682484, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50475682484) | `17304931840` · `sha256:33d064cf20876d765f0f41352b82b1e414cc060909b2eefbbda465d9bced1b11` | `4fadb70cf15a6f5b26dd2261bce0f0adc1a4d639` |
| ZFB 10.0.0 before rebaseline | [50504419338, attempt 1](https://github.com/zudolab/zudo-doc/actions/runs/50504419338) | `17315574299` · `sha256:0fe9649efe67552141bc37f17224e1558f3c18abd4e9039d54b582fa30a73337` | `b2f5576549d5631c0bc99fca7e2b9b98e3e9e67b` (merge source `71b21e3a68dc6d7100d02dfa0d45508c6f13f904`) |

The candidate run failed only the three normalized-HTML hash assertions. The other 17 assertions in that describe passed. Replacing only `data-zfb-build=134edd71876766d7` with `data-zfb-build=6bc4aa88e89d6e3c` in each candidate normalized page makes its SHA-256 equal the previous checked-in reference.

| Page | Raw bytes | Identity occurrences |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

The raw lengths are unchanged. After neutralizing the build identity and the content-hashed islands filename, the raw pages are byte-identical to the baseline capture. The island bundle moves from `islands-75e82e86.js` to `islands-aaf4a6d1.js`, which follows the `@takazudo/zfb-runtime` 10.0.0 pin. `styles-d1bd8948.css` is unchanged. The normalizer strips both filenames, so neither enters the fingerprint. ZFB 10.0.0's decoded UTF-8 static output paths produce no difference on these fixture pages. The offline causal helper rejects both captures because its component inventory omits `SectionCueTooltip` on the two docs pages; the captures were compared directly. The normalizer and the strict identity contract are unchanged. A fresh hosted A2 pass on the updated PR head certifies the new reference.
