@AGENTS.md

## Claude Code specifics

- `.claude/settings.json` runs `.claude/web-bootstrap.sh` at session start; it is a no-op outside Claude Code on the web unless the per-user `CLAUDE_WEB_PROFILE_OPT_IN=1` is set.
- Skills under `.claude/skills/` are invoked as `/<name>`. The entries for `l-release`, `l-release-audit`, `l-release-recover`, `l-zudo-bump`, `l-deps-bump`, `l-make-release` and `zudo-doc-version-bump` are generated from `.agents/skills/` — do not edit them.
- `.claude/agents/doc-reviewer.md` is the documentation review subagent (Codex twin: `.codex/agents/doc-reviewer.toml`).
