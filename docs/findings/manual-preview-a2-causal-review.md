# Manual playback and the A2 build identity

The package changes in [#4973](https://github.com/zudolab/zudo-doc/pull/4973)
alter the linked package and its island bundle. The three injected routes
contain no manual demo. Their rendered content should remain unchanged.

| Capture | PR Checks, attempt 1 | Artifact | SHA-256 of archive | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted | [50586641927](https://github.com/zudolab/zudo-doc/actions/runs/50586641927) | 17350111411 | `c9677fa2e4ac674ccb65586363e90066719c2e64ad3aa768228e34dfb5a1ff0e` | `dc06c9745edbe8aff4733f0859780c8c34533299` |
| Feature | [50608428054](https://github.com/zudolab/zudo-doc/actions/runs/50608428054) | 17358982067 | `7e04c16ffe08564ff9c57494afe42ce009b40bae52573090170aacd928ba0779` | `a15e316ca50d7bcce1f5c1ebebd5f43c99af1703` |

Both archive digests matched GitHub. Both checkout trees matched their
respective source trees on main at `000578aa8` and the PR at `fa9c389e4`.
Each normalized capture matched its manifest SHA-256, and the accepted
capture matched the previous checked-in references.

The offline comparison script expects an older component inventory without
`SectionCueTooltip`. Both captures contain that same additional component
on the two documentation pages. Direct comparison of all six page pairs
(raw and normalized) gives the following result.

| Page | Raw bytes in each capture | Build markers |
| --- | ---: | ---: |
| `404.html` | 57,799 | 1 |
| `docs/getting-started/index.html` | 69,564 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 5 |

Replacing only `data-zfb-build=3d07d8d9e0b481dd` with
`data-zfb-build=92c9b3d7a0ed3397` reproduces each accepted normalized file
byte for byte. In raw files, also replacing `islands-96ce8ab5.js` with
`islands-f5ee1a88.js` reproduces every byte. The stylesheet remains
`styles-52c1789f.css`. The reference update preserves the strict normalizer
and assertions. A fresh hosted A2 execution is required on the new head.
