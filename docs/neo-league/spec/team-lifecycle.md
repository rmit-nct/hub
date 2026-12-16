# Team lifecycle

## Timeline (Vietnam time, from `nl_event_settings`)

```
site live ── 4 Jan 00:00 ─────────────── 26 Feb ── 5 Mar 23:59 ── 8 Mar 23:59 ── 10 Mar 23:59 ── 13 Mar
  │ sign in,     │ create/join/commit teams   │ matching │ close + lock  │ withdraw ends │ reinstate ends │ Hackathon
  │ profile      │ Team Finder (until 26 Feb) │ run      │               │ final lists   │                │ Day
```

## States

```
                 captain commits (3–4 members, slot free, before close)
   ┌─────────┐ ───────────────────────────────────────────────▶ ┌────────────┐
   │ forming │                                                   │ registered │
   └─────────┘ ◀─────────────────────────────────────────────── └────────────┘
     │   ▲      member leaves/removed → 2 members (D4)              │     ▲
     │   │                                                          │     │ admin reinstates
     │   │                                         captain withdraws│     │ (until 10 Mar,
     │   │                                         (until 8 Mar)    ▼     │  slot free)
     │   │                                                    ┌───────────┐
     │   │                                                    │ withdrawn │
     │   │                                                    └───────────┘
     │   │
     │   └── (team deleted when its last member leaves before the close)
     │
     │ registration closes (5 Mar 23:59) while still forming
     ▼
 ┌───────────────────┐        any state ── admin, with reason ──▶ ┌──────────────┐
 │ not_participating │                                             │ disqualified │
 └───────────────────┘                                             └──────────────┘
```

| State | Meaning | Holds one of the 40 slots? |
|---|---|---|
| `forming` | 1–4 members, not committed (or fell below 3) | No |
| `registered` | 3–4 members and captain committed | **Yes** |
| `withdrawn` | Captain withdrew; admin may reinstate until 10 Mar | No |
| `not_participating` | Was still forming when registration closed | No |
| `disqualified` | Admin decision with reason | No |

Check-in, no-show and disqualification during Hackathon Day are attendance
flags added in Phase 3; they do not change this state machine.

## What each state allows (before the lock)

| Action | forming | registered | withdrawn | not_participating / disqualified |
|---|---|---|---|---|
| Join (code, request, invite) | ✅ if < 4 | ✅ if < 4 (also when cap is full, D3) | ❌ | ❌ |
| Leave / remove member | ✅ | ✅ (may drop to forming, D4) | ❌ | ❌ |
| Commit | ✅ if 3–4 members and slot free | — | ❌ | ❌ |
| Withdraw | — | ✅ captain, until 8 Mar | — | — |
| Open to new members | ✅ | ✅ if < 4 | ❌ | ❌ |

After the lock (5 Mar 23:59) only admins can change members, always with a
reason in the audit log.

## Concurrency rules

These are the places where two people acting at the same second could break a
rule. Each is one RPC in one transaction, and each gets a concurrency test.

| Race | How it is prevented |
|---|---|
| 5th member joins at the same time as the 4th | `nl_join_team` locks the team row (`for update`) and counts members inside the lock |
| One person joins two teams at once | unique index on `nl_team_members.user_id` |
| 40th and 41st team commit at the same time | `nl_commit_team` / reinstate lock the `nl_event_settings` row, then count `registered` teams |
| Two teams take the same name | unique index on `name_key` |
| Accepting a request after the team filled up | `nl_respond_team_request` reuses the join logic under the same lock |
| Request accepted after the deadline | every RPC checks the window against `now()` inside the transaction |

## Side effects of joining a team

When someone joins a team by any route:
- their Team Finder card is unpublished;
- their other pending requests and invites are cancelled;
- if the team now has 4 members, `open_to_members` becomes false and the
  team's other pending requests are cancelled.
