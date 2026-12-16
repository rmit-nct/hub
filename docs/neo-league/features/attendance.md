# Attendance — withdrawal and reinstatement (R3, Phase 2 part)

Module: `attendance`. Check-in, QR codes, final lists and reminder emails are
specified before Phase 3/4.

## R3.withdraw.captain — Captain withdraws the team
status: draft

Given a registered team before 8 Mar 2027 23:59:59 Vietnam time
When the captain clicks Withdraw and confirms in a dialog
Then the team becomes `withdrawn`, its slot is freed and the time and reason are stored
When a non-captain tries, or the deadline has passed
Then it is rejected (NL_NOT_CAPTAIN / NL_WITHDRAW_CLOSED) (D6)

## R3.withdraw.notice — Deterrent notice is shown
status: draft

Given a registered team's members open their team page
Then they see that teams which do not attend without withdrawing may face consequences in future club events
And no automatic penalty is applied by the system

## R3.reinstate.admin — Admin can reinstate until 10 March
status: draft

Given a withdrawn team and fewer than 40 registered teams
When an admin reinstates it before 10 Mar 2027 23:59:59 with a reason
Then the team becomes `registered` again and the change is in the audit log
When no slot is free or the date has passed
Then reinstatement is rejected (NL_REGISTRATION_FULL / NL_REINSTATE_CLOSED)
