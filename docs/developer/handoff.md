# Handoff Guide

Run npm run handoff -- "concise state and next action" before ending a long or
complex session. It writes docs/handoffs/HANDOFF.md and an ignored timestamped
snapshot with Git state, foundation, planning and the ledger tail. Review the
result for accuracy; no raw credentials or transcripts belong in the handoff.

Start future sessions with AGENTS.md and the required startup files, then read
the handoff. docs/planning/To-do.md is the active plan and docs/dev-ledger.md keeps
rationale, validation limits and rollback notes. Final reports identify changed
files, commands checked, dist rebuilds, migrations and any delivery action left.
