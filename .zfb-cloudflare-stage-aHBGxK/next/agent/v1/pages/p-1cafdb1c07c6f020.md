## Settings

| Key | Value |
| --- | --- |
| — | — |

## Sections

- `[agents]`
- `[[skills.config]]`

## Source

```toml
# Project-scoped defaults for working on zudo-doc.

[agents]
max_concurrent_threads_per_session = 6

[[skills.config]]
path = ".codex/skills/check-docs"
enabled = true
```