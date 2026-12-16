# Feature Map

One file per module (`teams.md`, `scoring.md`, …). Each requirement:

```md
## R1.team.cap-40 — Registration closes at 40 eligible teams
status: draft

Given 40 eligible teams exist
When a 41st team becomes eligible
Then the team is rejected and registration shows as closed
```

- **ID**: `R<proposal requirement number>.<area>.<short-name>` (lowercase, `-`).
- **status**: `draft` until the project owner approves it, then `approved`.
  Only approved requirements may be implemented.
- **Tests** reference the ID in brackets: `it('[R1.team.cap-40] …')` or a
  pgTAP description `'[R1.team.cap-40] …'`.

The `features` gate (`bun run gates`) fails when an approved requirement has no
tagged test, a test references an unknown ID, or an ID is duplicated. Its table
is the "Requirements covered" section of every Evidence Report.
