# Data model — Phase 2 scope

All objects live in `public` with the `nl_` prefix and have RLS enabled.
Times are `timestamptz`; windows are compared in the database (see
[team-lifecycle.md](team-lifecycle.md)). This is a specification, not a
migration — names may still change during review.

Tables for later phases (check-in, checkpoints, submissions, judging, scores,
leaderboard views) follow the proposal's draft data model and get their own
spec before Phase 3.

## Overview

```
auth.users ──1:1── nl_profiles ──0..1── nl_finder_cards
     │                  │
     │                  └──0..1── nl_team_members ──n:1── nl_teams
     │                                                      │
     ├──0..n── nl_staff (admin | judge)                      ├──0..n── nl_team_requests
     └── (email) nl_staff_invites                            └──0..n── nl_match_proposals ──n:1── nl_match_runs

nl_event_settings (single row)      nl_audit_log (append-only)
```

## Enums

| Enum | Values |
|---|---|
| `nl_background` | `tech`, `business`, `design`, `other` |
| `nl_staff_role` | `admin`, `judge` |
| `nl_team_status` | `forming`, `registered`, `withdrawn`, `disqualified`, `not_participating` |
| `nl_member_role` | `captain`, `member` |
| `nl_join_source` | `code`, `request`, `invite`, `matching`, `admin` |
| `nl_request_direction` | `user_to_team`, `team_to_user` |
| `nl_request_status` | `pending`, `accepted`, `declined`, `cancelled` |
| `nl_match_run_status` | `draft`, `published`, `discarded` |
| `nl_proposal_status` | `proposed`, `accepted`, `declined`, `expired` |

## Tables

### `nl_event_settings` — single row (`id = 1`)

| Column | Type | Default / rule |
|---|---|---|
| `registration_opens_at` | timestamptz | 2027-01-04 00:00 +07 |
| `finder_opens_at` / `finder_closes_at` | timestamptz | 2027-01-04 00:00 +07 / 2027-02-26 23:59:59 +07 |
| `registration_closes_at` | timestamptz | 2027-03-05 23:59:59 +07 (also the team lock) |
| `withdraw_deadline_at` | timestamptz | 2027-03-08 23:59:59 +07 |
| `reinstate_until_at` | timestamptz | 2027-03-10 23:59:59 +07 |
| `max_teams` | int | 40 |
| `min_team_size` / `max_team_size` | int | 3 / 4 |
| `commitment_text` | text | "Our team commits to attend Hackathon Day on 13 March 2027 and will withdraw on the platform by 8 March if we cannot." |
| `consent_version` | text | version of the privacy notice participants accept |
| `updated_at`, `updated_by` | | |

Phase 3 adds checkpoint, freeze and reveal columns here.

### `nl_profiles`

| Column | Type | Rule |
|---|---|---|
| `user_id` | uuid PK | → `auth.users(id)` on delete cascade |
| `email` | text | copied from `auth.users` when the profile is created; not editable by the user |
| `full_name` | text | 2–100 chars, trimmed |
| `university` | text | from the list, or free text when "Other" (2–120 chars) |
| `student_id` | text | 3–20 chars, letters/digits; **unique per `(lower(university), upper(student_id))`** (D10) |
| `background` | `nl_background` | required |
| `skills` | text[] | 2–3 distinct values from the skills list |
| `is_adult_confirmed` | boolean | must be `true` |
| `is_undergrad_confirmed` | boolean | must be `true` |
| `consent_at` | timestamptz | set by the server when consent is given |
| `consent_version` | text | copied from `nl_event_settings.consent_version` |
| `created_at`, `updated_at` | timestamptz | |

### `nl_staff` and `nl_staff_invites`

| Table | Columns | Rule |
|---|---|---|
| `nl_staff` | `user_id`, `role`, `granted_by`, `granted_at` | PK `(user_id, role)` |
| `nl_staff_invites` | `email` (lower-cased), `role`, `invited_by`, `created_at`, `claimed_at`, `claimed_by` | unique pending `(email, role)` |

An invited person gets the role the first time they open NEO League after
signing in (`nl_claim_staff_invites()`). The shared Hub sign-up trigger is not
modified. Staff do not need a participant profile; staff cannot also be
participants.

### `nl_teams`

| Column | Type | Rule |
|---|---|---|
| `id` | uuid PK | |
| `name` | text | 3–40 chars, trimmed |
| `name_key` | text | `lower(regexp_replace(trim(name), '\s+', ' ', 'g'))`, **unique** |
| `invite_code` | text | `NEO-` + 4 chars from `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (no 0/O/1/I/L), **unique** |
| `status` | `nl_team_status` | see [team-lifecycle.md](team-lifecycle.md) |
| `open_to_members` | boolean | default false; forced false when the team has 4 members |
| `looking_for` | text | ≤ 200 chars, shown in Team Finder |
| `is_matched` | boolean | team created by the matching run |
| `committed_at`, `committed_by` | | set when the captain commits; cleared when the team returns to `forming` |
| `registered_at` | timestamptz | last time it entered `registered` |
| `withdrawn_at`, `withdrawn_by`, `withdraw_reason` | | |
| `created_by`, `created_at`, `updated_at` | | |

Member count is not stored: it is counted inside the RPC while the team row is
locked (`select … for update`), so it cannot drift.

### `nl_team_members`

| Column | Type | Rule |
|---|---|---|
| `team_id` | uuid | → `nl_teams` on delete cascade |
| `user_id` | uuid | → `nl_profiles`; **unique** (one team per person) |
| `member_role` | `nl_member_role` | partial unique index: one `captain` per team |
| `joined_via` | `nl_join_source` | |
| `joined_at` | timestamptz | |

### `nl_finder_cards`

| Column | Type | Rule |
|---|---|---|
| `user_id` | uuid PK | → `nl_profiles` |
| `intro` | text | one line, ≤ 140 chars |
| `is_published` | boolean | only for people without a team; auto-unpublished on joining |
| `updated_at` | timestamptz | |

University, background and skills come from the profile, so they cannot
disagree with it.

### `nl_team_requests`

| Column | Type | Rule |
|---|---|---|
| `id` | uuid PK | |
| `team_id`, `user_id` | uuid | |
| `direction` | `nl_request_direction` | `user_to_team` = a solo asks to join; `team_to_user` = the captain invites |
| `status` | `nl_request_status` | partial unique: one `pending` per `(team_id, user_id)` |
| `message` | text | ≤ 280 chars |
| `created_by`, `created_at`, `responded_by`, `responded_at` | | |

### `nl_match_runs` and `nl_match_proposals`

| Table | Columns |
|---|---|
| `nl_match_runs` | `id`, `status`, `params` (jsonb), `summary` (jsonb), `created_by`, `created_at`, `published_at`, `published_by` |
| `nl_match_proposals` | `id`, `run_id`, `user_id`, `team_id` (existing team) **or** `group_no` (new team), `status`, `expires_at` (publish + 48 h), `responded_at` |

The matching algorithm itself is specified in [../features/matching.md](../features/matching.md)
and implemented in Phase 4; the tables are created in Phase 2 so the schema is
stable.

### `nl_audit_log` (append-only)

| Column | Type |
|---|---|
| `id` | bigint identity |
| `actor_id` | uuid |
| `action` | text, e.g. `team.reinstate`, `team.member.remove`, `staff.invite` |
| `target_table`, `target_id` | text |
| `before`, `after` | jsonb |
| `reason` | text, **required for admin actions** |
| `at` | timestamptz default `now()` |

No update or delete is possible, not even for admins.

## Write path (RPC functions)

All are `security definer`, `set search_path = ''`, and raise a stable error
code (e.g. `NL_TEAM_FULL`) that the UI maps to a message.

| Function | Caller | Purpose |
|---|---|---|
| `nl_upsert_profile(...)` | signed-in user | create/update own profile (until lock) |
| `nl_claim_staff_invites()` | signed-in user | apply pending staff invites for own email |
| `nl_create_team(name)` | profile, no team | create team, become captain, get invite code |
| `nl_join_team(code)` | profile, no team | join by code |
| `nl_leave_team()` | member | leave (captain must transfer first, D7) |
| `nl_transfer_captain(user_id)` | captain | |
| `nl_remove_member(user_id)` | captain | before lock |
| `nl_regenerate_invite_code()` | captain | old code stops working |
| `nl_commit_team()` | captain | forming → registered (cap check) |
| `nl_set_team_openness(open, looking_for)` | captain | Team Finder visibility |
| `nl_save_finder_card(intro, published)` | profile, no team | |
| `nl_send_team_request(team_id \| user_id, message)` | solo or captain | |
| `nl_respond_team_request(id, accept)` | the other side | accept = join with all join rules |
| `nl_cancel_team_request(id)` | sender | |
| `nl_withdraw_team(reason)` | captain | until withdraw deadline |
| `nl_finder_list_people()` / `nl_finder_list_teams()` | profile | safe columns only |
| `nl_team_roster(team_id)` | member or admin | names, university, background, skills |
| `nl_admin_*` (invite staff, reinstate, disqualify, move/remove member after lock, edit settings) | admin | every call writes `nl_audit_log` with a reason |
