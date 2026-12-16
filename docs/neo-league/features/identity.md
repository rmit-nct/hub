# Identity — sign-in, profile, staff roles (R1)

Module: `identity`. Decisions referenced as D# are in
[../spec/README.md](../spec/README.md).

## R1.auth.google-only — Sign in with Google only
status: draft

Given a visitor on the sign-in page
Then the only sign-in option is "Continue with Google"
And the page says "Use your personal Google account" and explains that RMIT student accounts are Microsoft accounts
When they complete Google sign-in
Then they are signed in and sent to profile completion if they have no profile yet

## R1.profile.required-before-anything — Profile must be completed first
status: draft

Given a signed-in user without a NEO League profile
When they open any participant page or call any team/finder action
Then they are redirected to profile completion (pages) or receive NL_PROFILE_REQUIRED (RPC)

## R1.profile.fields — Profile fields and validation
status: draft

Given a user completing their profile
Then they must provide: full name (2–100 chars), university (from the list or "Other" with text), student ID (3–20 letters/digits), background (Tech / Business / Design / Other), 2–3 distinct skills from the list
And they must tick "I am 18 or older" and "I am currently enrolled as an undergraduate"
And they must accept the data-processing consent
When any rule fails
Then the profile is not saved and the failing field is named
And the same rules are enforced by the database, not only by the form

Placeholder skills list (to be replaced by the Program team, D9): Frontend,
Backend, Mobile, Data/AI, UI/UX, Product, Marketing, Finance, Pitching,
Research.

## R1.profile.consent-recorded — Consent is recorded
status: draft

When a profile is created
Then the server stores the consent time and the version of the privacy notice that was shown
And a profile without consent cannot exist

## R1.profile.unique-student — One person, one profile
status: draft

Given a profile with university U and student ID S already exists
When another account tries to create a profile with the same U and S (ignoring case and spacing)
Then it is rejected with NL_STUDENT_ID_TAKEN (D10)

## R1.profile.edit-until-lock — Profile editable until the lock
status: draft

Given a participant before registration closes
When they edit their profile
Then the change is saved (email cannot be changed)
Given registration has closed
When they try to edit their profile
Then it is rejected with NL_LOCKED
And an admin can still edit it with a reason that is written to the audit log

## R1.profile.privacy — Other participants never see private fields
status: draft

Given participants A and B (teammates or not)
When A uses any page or function
Then A can never read B's email or student ID
And teammates and Team Finder only show full name, university, background, skills (and the finder intro)

## R1.staff.invite-by-email — Staff roles by email invite
status: draft

Given an admin invites an email address as judge or admin
When the person with that Google email first opens NEO League after signing in
Then they receive the role and the invite is marked claimed
And the invite and the claim are both written to the audit log
And staff cannot create a participant profile (NL_STAFF_CANNOT_PARTICIPATE)

## R1.staff.first-admin — Bootstrapping the first admin
status: draft

Given an empty staff table in production
Then the first admin is created by a one-off SQL statement run by the project owner (documented in the operator guide)
And there is no self-service way to become admin
