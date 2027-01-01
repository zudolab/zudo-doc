# Changelog

All notable changes to `@takazudo/zudo-doc-history-server` are documented in this file.

The format is based on Keep a Changelog, and release notes are generated from the changelog MDX pages.

## [Unreleased]

No unreleased changes yet.

## [19.4.0] - 2027-01-01

### Other Changes

- No package-specific changes.

## [19.3.3] - 2026-12-30

### Other Changes

- No package-specific changes.

## [19.3.2] - 2026-12-30

### Other Changes

- No package-specific changes.

## [19.3.1] - 2026-12-26

### Other Changes

- No package-specific changes.

## [19.3.0]

Release date: 2026-12-24

### Features

- `doc-history-server --help` and `doc-history-generate --help` (or `-h`) print usage and exit with status 0. They used to fail with "Unknown option: --help". Unknown or missing required options now print the usage after the error. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))

### Bug Fixes

- Starting the server on a port that is already in use prints `doc-history-server: port <n> is already in use` and exits with status 1, instead of crashing with an unhandled error stack. The process holding the port is left alone. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))
- A missing git binary and a directory that is not a git repository get different hints, and git's raw `fatal:` line is no longer printed. ([#4988](https://github.com/zudolab/zudo-doc/issues/4988))

## [19.2.0] - 2026-12-23

### Bug Fixes

- The published npm metadata includes `gitHead`. ([#4910](https://github.com/zudolab/zudo-doc/issues/4910))

## [19.1.4] - 2026-12-23

### Other Changes

- No package-specific changes.

## [19.1.3] - 2026-12-21

### Other Changes

- No package-specific changes.

## [19.1.2] - 2026-12-21

### Other Changes

- No package-specific changes.

## [19.1.1] - 2026-12-20

### Other Changes

- Raise the `tsx` floor to `^4.23.16` and the `typescript` floor to `^7.1.2`.

## [19.1.0] - 2026-12-20

### Other Changes

- No package-specific changes.

## [19.0.1] - 2026-12-20

### Other Changes

- No package-specific changes.

## [19.0.0] - 2026-12-19

### Other Changes

- No package-specific changes.

## [18.0.0] - 2026-12-19

### Other Changes

- No package-specific changes.

## [17.1.1] - 2026-12-19

### Other Changes

- No package-specific changes.

## [17.1.0] - 2026-12-18

### Other Changes

- No package-specific changes.

## [17.0.2] - 2026-12-16

### Other Changes

- `engines.node` is `>=26.15.0`, matching `@takazudo/zudo-doc`.

## [17.0.1] - 2026-12-14

### Other Changes

- No package-specific changes.

## [17.0.0] - 2026-12-12

### Other Changes

- No package-specific changes.

## [16.0.1] - 2026-12-09

### Other Changes

- No package-specific changes.

## [16.0.0] - 2026-12-08

### Breaking Changes

- `engines.node` is `>=26.13.1`, matching `@takazudo/zudo-doc`.

## [15.0.3] - 2026-12-02

- No package-specific changes.

## [15.0.2] - 2026-12-01

- No package-specific changes.

## [15.0.1] - 2026-11-30

### Other Changes

- No package-specific changes. This release stays in lockstep with `@takazudo/zudo-doc` 15.0.1.

## [15.0.0] - 2026-11-29

### Other Changes

- The package declares `engines.node` `>=24`, matching `@takazudo/zudo-doc` and `@takazudo/zdtp` 0.10.0. This release stays in lockstep with `@takazudo/zudo-doc` 15.0.0.

## [14.0.0] - 2026-11-24

- No package-specific changes.

## [13.0.1] - 2026-11-19

- No package-specific changes.

## [13.0.0] - 2026-11-16

- No package-specific changes.

## [12.0.1] - 2026-11-14

- No package-specific changes.

## [12.0.0] - 2026-11-13

- No package-specific changes.

## [11.0.0] - 2026-11-13

- No package-specific changes.

## [10.0.3] - 2026-11-11

- No package-specific changes.

## [10.0.2] - 2026-11-11

- No package-specific changes.

## [10.0.1] - 2026-11-11

- No package-specific changes.

## [10.0.0] - 2026-11-10

- No package-specific changes.

## [9.1.5] - 2026-11-08

- No package-specific changes.

## [9.1.4] - 2026-11-06

- No package-specific changes.

## [9.1.3] - 2026-11-06

- No package-specific changes.

## [9.1.2] - 2026-11-03

- No package-specific changes.

## [9.1.1] - 2026-10-30

- No package-specific changes.

## [9.1.0] - 2026-10-28

- No package-specific changes.

## [9.0.0] - 2026-10-27

- No package-specific changes.

## [8.1.3] - 2026-10-26

- No package-specific changes.

## [8.1.2] - 2026-10-26

- No package-specific changes.

## [8.1.1] - 2026-10-26

- No package-specific changes.

## [8.1.0] - 2026-10-25

- No package-specific changes.

## [8.0.0] - 2026-10-24

- No package-specific changes.

## [7.1.0] - 2026-10-23

- No package-specific changes.

## [7.0.0] - 2026-10-15

- No package-specific changes.

## [6.2.0] - 2026-10-14

- No package-specific changes.

## [6.1.1] - 2026-10-12

- No package-specific changes.

## [6.1.0] - 2026-10-12

- No package-specific changes.

## [6.0.2] - 2026-10-12

- No package-specific changes.

## [6.0.1] - 2026-10-12

- No package-specific changes.

## [6.0.0] - 2026-10-11

- No package-specific changes.

## [5.28.2] - 2026-09-28

- No package-specific changes.

## [5.28.1] - 2026-09-27

- No package-specific changes.

## [5.28.0] - 2026-09-27

- No package-specific changes.

## [5.27.0] - 2026-09-24

- No package-specific changes.

## [5.26.5] - 2026-09-23

- No package-specific changes.

## [5.26.4] - 2026-09-22

- No package-specific changes.

## [5.26.3] - 2026-09-21

- No package-specific changes.

## [5.26.2] - 2026-09-20

- No package-specific changes.

## [5.26.1] - 2026-09-20

- No package-specific changes.

## [5.26.0] - 2026-09-20

- No package-specific changes.

## [5.25.0] - 2026-09-16

- No package-specific changes.

## [5.24.2] - 2026-09-15

- No package-specific changes.

## [5.24.1] - 2026-09-15

- No package-specific changes.

## [5.24.0] - 2026-09-13

- No package-specific changes.

## [5.23.0] - 2026-09-13

- No package-specific changes.

## [5.22.1] - 2026-09-13

### Bug Fixes

- Normalized Git's alternate zero-UTC-offset spellings so generated document and asset history metadata stays consistent across Git versions. (50338104)

## [5.22.0] - 2026-09-11

- No package-specific changes.

## [5.21.0] - 2026-09-09

- No package-specific changes.

## [5.20.0] - 2026-09-09

- No package-specific changes.

## [5.19.1] - 2026-09-08

- No package-specific changes.

## [5.19.0] - 2026-09-07

- No package-specific changes.

## [5.18.2] - 2026-09-06

- No package-specific changes.

## [5.18.1] - 2026-09-06

- No package-specific changes.

## [5.18.0] - 2026-09-06

- No package-specific changes.

## [5.17.2] - 2026-09-05

- No package-specific changes.

## [5.17.1] - 2026-09-04

- No package-specific changes.

## [5.17.0] - 2026-09-04

- No package-specific changes.

## [5.16.2] - 2026-09-03

- No package-specific changes.

## [5.16.1] - 2026-09-02

- No package-specific changes.

## [5.16.0] - 2026-09-02

- No package-specific changes.

## [5.15.0] - 2026-09-01

- No package-specific changes.

## [5.14.0] - 2026-08-31

- No package-specific changes.

## [5.13.1] - 2026-08-28

- No package-specific changes.

## [5.13.0] - 2026-08-27

- No package-specific changes.

## [5.12.1] - 2026-08-24

- No package-specific changes.

## [5.12.0] - 2026-08-23

- No package-specific changes.

## [5.11.0] - 2026-08-23

### Other Changes

- No package-specific changes. This lockstep release keeps doc-history-server aligned with the zudo-doc package family.
