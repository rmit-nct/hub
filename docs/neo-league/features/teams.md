# Teams — create, join, commit, lock (R1)

Module: `teams`. State machine and race rules:
[../spec/team-lifecycle.md](../spec/team-lifecycle.md).

## R1.team.create — Create a team
status: draft

Given a participant without a team, inside the registration window
When they create a team with a name of 3–40 characters
Then the team is created in state `forming`
And they become its captain
And the team gets an invite code like NEO-7KQ2 (no 0/O/1/I/L) and an invite link

## R1.team.name-unique — Team names are unique
status: draft

Given a team named "Neo  Coders" exists
When someone creates "neo coders" (case and extra spaces ignored)
Then it is rejected with NL_TEAM_NAME_TAKEN

## R1.team.one-team-per-person — One team per person
status: draft

Given a participant who is already in a team
When they try to create or join another team (by any route)
Then it is rejected with NL_ALREADY_IN_TEAM
And this also holds when the two actions happen at the same moment

## R1.team.join-by-code — Join with code or link
status: draft

Given a team with fewer than 4 members in state forming or registered, inside the registration window
When a participant without a team enters its code (or opens its invite link)
Then they join as a member

Given an unknown or regenerated (old) code
Then joining is rejected with NL_INVALID_CODE

## R1.team.max-4 — At most 4 members
status: draft

Given a team with 4 members
When anyone tries to join (code, request, invite, matching)
Then it is rejected with NL_TEAM_FULL
And when two people join a 3-member team at the same moment, exactly one succeeds

## R1.team.invite-code-regenerate — Captain can regenerate the code
status: draft

When the captain regenerates the invite code
Then a new unique code is issued and the old code no longer works

## R1.team.leave-and-remove — Leaving and removing members
status: draft

Given registration is still open
When a member leaves, or the captain removes a member
Then that person is no longer in the team and may join another team
When the captain tries to leave while other members remain
Then it is rejected with NL_TRANSFER_CAPTAIN_FIRST (D7)
When the last member leaves
Then the team is deleted

## R1.team.commit — Attendance commitment registers the team
status: draft

Given a forming team with 3 or 4 members and fewer than 40 registered teams
When the captain ticks the commitment "Our team commits to attend Hackathon Day on 13 March 2027 and will withdraw on the platform by 8 March if we cannot."
Then the team becomes `registered` and the commitment time and captain are stored
When the team has fewer than 3 members, or a non-captain tries
Then it is rejected (NL_TEAM_TOO_SMALL / NL_NOT_CAPTAIN)

## R1.team.cap-40 — Hard cap of 40 registered teams
status: draft

Given 40 teams are registered (D2)
When any captain tries to commit
Then it is rejected with NL_REGISTRATION_FULL and the site shows registration as full
And when the 40th and 41st teams commit at the same moment, exactly one succeeds
And registered teams of 3 can still add a 4th member (D3)

## R1.team.drop-below-3 — Falling below 3 members loses the slot
status: draft

Given a registered team with 3 members
When one member leaves or is removed
Then the team returns to `forming`, its commitment is cleared and its slot is freed (D4)
And all members are told they must reach 3 members and commit again

## R1.team.registration-close — Registration closes on 5 March
status: draft

Given the time is after 5 Mar 2027 23:59:59 Vietnam time (D5)
Then creating, joining, leaving, removing and committing are all rejected with NL_REGISTRATION_CLOSED
And teams still `forming` become `not_participating`

## R1.team.admin-edit-after-lock — Only admins change teams after the lock
status: draft

Given registration has closed
When an admin adds, removes or moves a member, or changes the captain
Then the change is made only with a written reason
And it is recorded in the audit log with before and after values
And the 4-member maximum and one-team-per-person rules still apply

## R1.team.registration-status — Public registration counter
status: draft

Given any visitor (signed in or not)
Then the site can show how many teams are registered out of 40 and whether registration is open, closed or full
And no team names or member data are exposed
