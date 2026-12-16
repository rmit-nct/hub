# Team Finder and matching (R2)

Module: `matching`. Team Finder ships in Phase 2 (live 4 Jan). The automatic
matching run ships in Phase 4 (used on 26 Feb); its criteria are fixed now so
they can be reviewed early.

## R2.finder.window — Team Finder is open 4 Jan – 26 Feb
status: draft

Given the time is between 4 Jan 2027 00:00 and 26 Feb 2027 23:59:59 Vietnam time
Then participants can publish cards, list people and teams, send and answer requests
Outside the window
Then these actions are rejected with NL_FINDER_CLOSED and the page says when it opens/closed
And joining by invite code still follows the registration window

## R2.finder.solo-card — Solo participants publish a card
status: draft

Given a participant without a team
When they publish their card with a one-line intro (≤ 140 chars)
Then other participants see their full name, university, background, skills and intro
And never their email or student ID

## R2.finder.open-team — Teams can be open to new members
status: draft

Given a team with fewer than 4 members
When the captain turns on "Open to new members" and describes who they need (≤ 200 chars)
Then the team appears in the finder with its name, member count, members' backgrounds and "looking for" text
And never its invite code or member names

## R2.finder.request-to-join — A solo asks to join a team
status: draft

Given a solo participant and an open team
When the solo sends a request (optional message ≤ 280 chars)
Then the team's captain sees it and can accept or decline
When the captain accepts
Then the solo joins the team under all join rules (max 4, one team per person, windows)

## R2.finder.invite-solo — A captain invites a solo
status: draft

Given a captain of a team with fewer than 4 members and a published solo card
When the captain invites that person
Then the person can accept (joins the team under all join rules) or decline

## R2.finder.one-pending — No duplicate requests
status: draft

Given a pending request or invite between a person and a team
When either side sends another one
Then it is rejected with NL_REQUEST_EXISTS
And the sender can cancel their own pending request

## R2.finder.cleanup-on-join — Finder tidies itself
status: draft

When a person joins any team by any route
Then their card is unpublished and their other pending requests and invites are cancelled
When a team reaches 4 members
Then it is no longer open and its pending requests are cancelled

## R2.match.preview — Admin runs matching as a preview
status: draft

Given the finder has closed
When an admin runs automatic matching
Then a draft result is produced that only admins can see
And the admin can edit the draft (move people, change groups) or discard it before publishing

## R2.match.fill-open-teams-first — Fill open teams first
status: draft

Given open teams with fewer than 4 members and unmatched solo participants
When matching runs
Then open teams are filled first, preferring participants whose background the team does not have yet

## R2.match.new-teams-balanced — Form balanced new teams
status: draft

Given the participants left after filling open teams
When matching forms new teams
Then teams have 4 members, using teams of 3 only when the numbers do not divide by 4
And each new team has at least one Tech and one non-Tech member whenever the pool allows it
And no participant is placed twice
And 1–2 people who cannot form a team of 3 are listed for admins to handle manually

## R2.match.respects-cap — Matching never exceeds 40 teams
status: draft

Given F free slots under the 40-team cap
When matching runs
Then at most F new teams are proposed, and remaining participants stay in the pool for admins (D8)

## R2.match.publish-48h — Matched participants have 48 hours to accept
status: draft

When an admin publishes the matching result
Then each matched participant sees their proposal and can accept or decline within 48 hours
When everyone in a proposed new team accepts
Then the team is created (marked as matched) with a captain chosen by the admin
When someone declines or the 48 hours pass
Then they return to the pool for a manual second pass by admins
