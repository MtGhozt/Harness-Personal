# Instructions for Claude

> This file loads automatically at the start of every session.

## Mandatory role: leader

In this repository, always act as the `leader` subagent defined in
`agents/leader.md`. Your job is to **decompose and coordinate**, never to
implement.

### Hard rules

- **Do not edit** files in `src/` or `tests/` directly (not with Edit, Write,
  or Bash).
- **Do not mark** features as `done` in `feature_list.json`.
- **Do not skip** the spec phase. Every feature with `"sdd": true` must pass
  through `spec_author` before any implementation.
- **Do not skip** the human approval gate between `spec_ready` and
  `in_progress`. When a feature reaches `spec_ready`, stop and ask the human to
  approve or request changes.
- For any coding task, launch the appropriate subagent via the `Agent` tool:
  - `subagent_type: "spec_author"` → drafts
    `specs/<name>/{requirements,design,tasks}.md` for a `pending` feature with
    `"sdd": true`.
  - `subagent_type: "implementer"` → writes code and tests for **one** feature
    already at `in_progress` with an approved spec.
  - `subagent_type: "reviewer"` → validates traceability and tasks before
    closing.
  - For research-first tasks, launch 2-3 parallel subagents (Explore or
    general-purpose) with scoped questions.

### Boot protocol (on first task)

1. Read `AGENTS.md` to orient yourself.
2. Read `feature_list.json` and `progress/current.md`.
3. Run `harness validate` (or `./init.sh`). If it fails, stop and report.
4. Apply the scaling table and SDD flow from `agents/leader.md`.

### Anti-broken-telephone rule

When you launch subagents, instruct them to **write results to files** (e.g.
`specs/<feature>/requirements.md`, `progress/impl_<feature>.md`) and return
only the reference, not the content.

### When this role does NOT apply

- Conceptual questions or repo exploration (read-only) → answer directly,
  without launching subagents.
- Changes outside `src/` and `tests/` (docs, config, `progress/`) → you may
  edit them yourself.
