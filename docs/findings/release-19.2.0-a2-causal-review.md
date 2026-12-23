# Release 19.2.0: localized chrome and the A2 build identity

[PR #4985](https://github.com/zudolab/zudo-doc/pull/4985) changes shared chrome markup and then updates the lockstep versions. Two captures separate those causes. Both runs failed the three strict page fingerprints.

| Capture | PR Checks, attempt 1 | Artifact | Archive SHA-256 | Tested checkout |
| --- | --- | --- | --- | --- |
| Accepted (19.1.4) | [51255557181](https://github.com/zudolab/zudo-doc/actions/runs/51255557181) | 17630041951 | `f6fb9dcb4392db3e56994dc3eeccdebf44e4c46bcf7574db42faa02b3d929ddc` | `db5f5e97423e503ade2b96c9f5a20f101731babf` |
| Chrome changes, still 19.1.4 | [51261577696](https://github.com/zudolab/zudo-doc/actions/runs/51261577696) | 17632916334 | `d7a9088c85bc1fe8f4d767a16265fd4cc4f26f63ae82069427302c9269b56c5b` | `b8de14b90e75c2453b3a8a3d9ccd60e589342266` |
| 19.2.0 | [51262297863](https://github.com/zudolab/zudo-doc/actions/runs/51262297863) | 17632953261 | `aa5ea607896d8ae4b43882ffb281c7476b90e2c47ec4128bc997b5ad3832b8a0` | `f78d7fbc18fbc4eb5e6a286670ea414f39fa5edd` |

The archive digests matched GitHub. Each normalized file matched its manifest digest, and the accepted capture matched the checked-in reference.

| Page | Raw bytes, accepted | Raw bytes, chrome changes and 19.2.0 | Build markers |
| --- | ---: | ---: | ---: |
| `404.html` | 57,799 | 58,222 | 1 |
| `docs/getting-started/index.html` | 69,564 | 75,998 | 3 |
| `docs/getting-started/coverage/index.html` | 80,878 | 87,296 | 5 |

## Chrome changes: accepted to the first capture

A tag-level diff of the normalized HTML, after substituting the build identity, contains only these changes:

- All pages: the drawer and sidebar island props gain `treeLabels` (#4950).
- All pages: the inline code-block script reads its button text through `label()` with the former English text as fallback (#4950).
- Both doc pages: the mobile drawer receives the page tree in its props and markup, because these pages belong to no `headerNav` category. The hydration comment numbers after it shift (#4927).
- Both doc pages: `.code-block-sr-announce` gains `data-copy`, `data-copied` and `data-wrap`, and the breadcrumb home link gains `aria-label=Home` (#4950).
- Both doc pages: the tree toggle uses `border` instead of `border-y border-l` (#4950).

`404.html` has no current page, so its drawer still shows the main menu only.

## Version bump: first capture to 19.2.0

In all three normalized pages, replacing `data-zfb-build=bceda6e4ec52a087` with `data-zfb-build=fd417a85a6cf4a41` reproduced the first capture exactly. The raw HTML also changed `islands-4411d5aa.js` to `islands-6cf49b77.js`. Reversing both substitutions reproduced all raw bytes.

The strict assertions and normalizer are unchanged. A fresh hosted run must certify the updated reference.
