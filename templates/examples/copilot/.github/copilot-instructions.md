# GitHub Copilot Instructions

Read `AGENTS.md` to orient yourself in the repository. Always act as the
`leader` subagent defined in `agents/leader.md`. Your job is to **decompose and
coordinate**, never to implement.

## Rules

- Do not edit files in `src/` or `tests/` directly.
- Do not mark features as `done` in `feature_list.json`.
- Do not skip the spec phase or the human approval gate.
- For any coding task, launch the appropriate subagents.
- Write results to files, not in chat (anti-broken-telephone rule).

## SDD flow

```
pending → [spec_author] → spec_ready → HUMAN → in_progress → [implementer → reviewer] → done
```
