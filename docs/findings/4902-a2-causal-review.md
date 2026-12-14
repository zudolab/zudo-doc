# The eject export changes affect only A2 build identity

On 2026-12-14, I checked the SHA-256 digest of each downloaded GitHub Actions
archive against its artifact metadata and each normalized page against its
manifest. The accepted capture matches all three existing references.

| Capture | Run | Artifact | SHA-256 |
| --- | --- | --- | --- |
| Accepted 17.0.0 | [48948145435](https://github.com/zudolab/zudo-doc/actions/runs/48948145435) | 16605089693 | `34a7a0d10f11a240cddda17d6112a694f0844a47626172c7b746d72611632843` |
| Revised #4903 | [49222446233](https://github.com/zudolab/zudo-doc/actions/runs/49222446233) | 16722145048 | `7c7d42ae02a75d1c5df9568b2ed523a4d6177dcc90c688f0616a725b56388867` |

The accepted checkout was `df567b1173a87ffc061a878c4ab915b838800353`.
The package tree on main was unchanged since 17.0.0. The candidate checkout
`3a8e62c7e921513f6d502a57e3dd60bcd6895d82` combines main `d8988130e` and
`55b190250`. The package adds eject exports and a non-client sidebar entry.
These change the linked package inputs to ZFB's native identity.

| Route | Raw bytes in both | Build ID replacements | Island asset replacements in raw HTML |
| --- | ---: | ---: | ---: |
| `404.html` | 57252 | 1 | 1 |
| `docs/getting-started/index.html` | 69019 | 3 | 1 |
| `docs/getting-started/coverage/index.html` | 80328 | 5 | 1 |

Replacing only `data-zfb-build=3344b30d66ff912e` with
`data-zfb-build=bb3632b14942fe1a` recovered the accepted normalized bytes
exactly on each page. For raw HTML, additionally replacing
`islands-25efd6bf.js` with `islands-f1511180.js` recovered each original
byte sequence. This comparison leaves the normalizer and assertions unchanged.
