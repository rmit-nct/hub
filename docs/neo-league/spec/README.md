# Phase 1 Spec — Registration & Team Finder (R1, R2, R3 withdrawal)

Status: **draft — waiting for owner approval.** Nothing here is implemented.
Once approved, the Feature Map entries change to `status: approved` and Phase 2
(implementation) may start.

| Document | Content |
|---|---|
| [data-model.md](data-model.md) | Tables, columns, constraints, write path |
| [team-lifecycle.md](team-lifecycle.md) | Team state machine, timeline, concurrency |
| [rls-matrix.md](rls-matrix.md) | Who can read what, which RPC each role may call |
| [../features/identity.md](../features/identity.md) | R1 sign-in, profile, staff roles |
| [../features/teams.md](../features/teams.md) | R1 team creation, joining, caps, commitment, lock |
| [../features/matching.md](../features/matching.md) | R2 Team Finder and automatic matching |
| [../features/attendance.md](../features/attendance.md) | R3 withdrawal and reinstatement (check-in is Phase 3) |

## Design principles

1. **Read through RLS, write through RPC.** Participants and judges never
   insert/update/delete tables directly. Every change goes through a
   `security definer` Postgres function that checks the rules, the clock and
   the caller's role in one transaction. Tables only have `select` policies.
2. **Server time only.** Every window (registration, finder, withdrawal) is
   checked inside the database against `now()` in `Asia/Ho_Chi_Minh`, using
   dates stored in `nl_event_settings` — never against the browser clock.
3. **Cross-user discovery through curated functions.** Pages that show other
   people (Team Finder, team member list) call functions returning only safe
   columns. Student ID and email are never visible to other participants.
4. **Every admin change is audited** with actor, before/after and a reason.

## Decisions needed from the owner

Defaults are what the spec currently assumes. Mark each ✅ or give a change.

| # | Question | Default in this spec |
|---|---|---|
| **D1** | Supabase Auth is **shared with the Hub app**: every sign-up also creates a row in `public.users` and `platform_user_roles` (existing trigger). Participants therefore also exist as Hub users. Keep the shared project, or create a separate Supabase project for NEO League? | **Shared project**; the deletion script (by 8 Aug 2027) deletes NEO League data *and* the auth user for anyone who is not otherwise a Hub user. Needs Hub owners' agreement. |
| **D2** | What does the 40-team cap count? | **Registered** teams = 3–4 members **and** captain committed. Teams still forming do not hold a slot. |
| **D3** | When 40 teams are registered, what is still allowed? | No new teams can register. Forming teams may keep members but cannot commit. Registered teams of 3 may still add a 4th member until the lock. |
| **D4** | A registered team drops to 2 members (someone leaves). | Team returns to `forming`, **loses its slot** and must commit again later. |
| **D5** | Exact deadline times. | End of day in Vietnam time: close 5 Mar 23:59:59, withdraw 8 Mar 23:59:59, reinstate 10 Mar 23:59:59. Team Finder 4 Jan 00:00 – 26 Feb 23:59:59. |
| **D6** | Who may withdraw the team? | **Captain only**, after a confirmation dialog. |
| **D7** | Captain wants to leave. | Must transfer captaincy first. If the captain is the last member, leaving deletes the team. |
| **D8** | Can matching create teams beyond the 40-team cap? | **No**: matching only uses free slots; extra participants stay in the pool for admins. |
| **D9** | University and skills input. | University from a fixed list of HCMC universities plus "Other (type it)". Skills: pick 2–3 from a fixed list (list to be supplied by the Program team; placeholder list in identity.md). |
| **D10** | Duplicate people with two Gmail accounts. | Student ID must be unique per university; a second profile with the same pair is rejected. |
| **D11** | Before 4 Jan. | Sign-in and profile completion are open as soon as the site is live; creating/joining teams opens 4 Jan 00:00. |
