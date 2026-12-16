# RLS matrix — Phase 2 tables

Roles:
- **anon**: not signed in.
- **user**: signed in, no profile yet.
- **participant**: has an `nl_profiles` row.
- **member** / **captain**: participant in a given team.
- **judge** / **admin**: rows in `nl_staff`.

Every table has RLS enabled and **only `select` policies**. No role,
admin included, can insert/update/delete directly; all writes go through
the RPCs in [data-model.md](data-model.md). The pgTAP tests check both
directions: who **can** read a row and who **cannot**.

## Read access (`select`)

| Table | anon | user | participant | member / captain | judge | admin |
|---|---|---|---|---|---|---|
| `nl_event_settings` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| `nl_profiles` | ❌ | ❌ | own row | own row | ❌ | ✅ all |
| `nl_staff` | ❌ | own rows | own rows | own rows | own rows | ✅ all |
| `nl_staff_invites` | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| `nl_teams` | ❌ | ❌ | ❌ | own team (incl. invite code) | ❌ | ✅ all |
| `nl_team_members` | ❌ | ❌ | own row | rows of own team | ❌ | ✅ all |
| `nl_finder_cards` | ❌ | ❌ | own card | own card | ❌ | ✅ all |
| `nl_team_requests` | ❌ | ❌ | requests where they are the user | + requests of own team | ❌ | ✅ all |
| `nl_match_runs` | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| `nl_match_proposals` | ❌ | ❌ | own proposal (after publish) | own proposal | ❌ | ✅ all |
| `nl_audit_log` | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

Judges see nothing about registration. Their access starts with Phase 3
tables (assigned submissions only).

## Cross-user views (curated functions, safe columns only)

| Function | Who can call | Returns | Never returns |
|---|---|---|---|
| `nl_team_roster(team_id)` | members of that team, admin | full name, university, background, skills, role | email, student ID |
| `nl_finder_list_people()` | participant, during finder window | published cards: full name, university, background, skills, intro | email, student ID, team |
| `nl_finder_list_teams()` | participant, during finder window | open teams: name, member count, members' backgrounds, looking_for | invite code, member names |
| `nl_registration_status()` | anon and up | registered count / 40, open or closed | team names |

## Who may call each write RPC

| RPC | Allowed caller | Extra conditions |
|---|---|---|
| `nl_upsert_profile` | user / participant | not staff; before lock |
| `nl_claim_staff_invites` | any signed-in user | invite email = caller's email |
| `nl_create_team`, `nl_join_team`, `nl_save_finder_card` | participant without a team | registration window (finder window for the card) |
| `nl_send_team_request` | participant without a team (to an open team), or captain (to a published solo) | finder window |
| `nl_respond_team_request` | the side that did not send it | join rules apply |
| `nl_cancel_team_request` | the sender | still pending |
| `nl_leave_team` | member | before lock; captain must transfer first |
| `nl_transfer_captain`, `nl_remove_member`, `nl_regenerate_invite_code`, `nl_set_team_openness`, `nl_commit_team`, `nl_withdraw_team` | captain of that team | each with its window (see team-lifecycle) |
| `nl_admin_*` | admin | reason required, writes audit log |
