/**
 * Stable error codes raised by the NEO League database (`NL_*` in the
 * exception message, the failing field in DETAIL) and the text users see.
 */
export const NL_ERROR_MESSAGES = {
  NL_NOT_SIGNED_IN: 'Please sign in first.',
  NL_PROFILE_REQUIRED: 'Complete your profile first.',
  NL_REGISTRATION_NOT_OPEN: 'Registration has not opened yet.',
  NL_REGISTRATION_CLOSED: 'Registration has closed.',
  NL_REGISTRATION_FULL: 'All 40 team slots are taken.',
  NL_LOCKED:
    'Profiles are locked after registration closes. Contact the organisers.',
  NL_INVALID_FIELD: 'Please check this field.',
  NL_STUDENT_ID_TAKEN:
    'A profile with this student ID at this university already exists.',
  NL_STAFF_CANNOT_PARTICIPATE:
    'Staff accounts cannot take part as participants.',
  NL_NOT_ADMIN: 'Only admins can do this.',
  NL_REASON_REQUIRED: 'Write a reason (at least 3 characters).',
  NL_INVITE_EXISTS: 'This email already has a pending invite for that role.',
  NL_NOT_FOUND: 'Not found.',
  NL_ALREADY_IN_TEAM: 'You are already in a team.',
  NL_TEAM_NAME_TAKEN: 'That team name is taken.',
  NL_INVALID_CODE:
    'That invite code does not work. Ask your captain for the current code.',
  NL_TEAM_FULL: 'This team already has 4 members.',
  NL_TEAM_NOT_JOINABLE: 'This team cannot take new members.',
  NL_NOT_A_MEMBER: 'That person is not in this team.',
  NL_NOT_CAPTAIN: 'Only the captain can do this.',
  NL_TEAM_LOCKED: 'This team cannot be changed any more.',
  NL_ROLE_CHANGED:
    'Your role in the team just changed. Reload the page and try again.',
  NL_TRANSFER_CLOSED:
    'The captaincy can only be handed over until 12 April. Contact an admin.',
  NL_TEAM_NOT_FORMING: 'This team is already registered.',
  NL_COMMITMENT_REQUIRED: 'Tick the attendance commitment to continue.',
  NL_TEAM_TOO_SMALL: 'A team needs 3 or 4 members.',
  NL_CANNOT_REMOVE_CAPTAIN: 'Change the captain before removing this person.',
  NL_FINDER_CLOSED: 'Team Finder is closed.',
  NL_TEAM_NOT_OPEN: 'This team is not looking for members.',
  NL_PERSON_NOT_AVAILABLE: 'This person is not available any more.',
  NL_REQUEST_EXISTS: 'There is already a pending request between you.',
  NL_REQUEST_NOT_PENDING: 'This request is no longer pending.',
  NL_NOT_ALLOWED: 'You cannot answer this request.',
  NL_WITHDRAW_CLOSED: 'Withdrawal closed on 12 April. Contact the organisers.',
  NL_TEAM_NOT_REGISTERED: 'Only a registered team can be withdrawn.',
  NL_TEAM_NOT_WITHDRAWN: 'Only a withdrawn team can be reinstated.',
  NL_REINSTATE_CLOSED: 'Reinstatement closed on 12 April.',
  NL_REGISTRATION_NOT_CLOSED: 'Matching runs after registration closes.',
  NL_MATCHING_NOT_OPEN: 'Matching opens on 5 April.',
  NL_MATCHING_PUBLISHED: 'Matching has already been published.',
  NL_MATCH_NOT_DRAFT: 'This matching run is not a draft any more.',
  NL_MATCH_INVALID: 'Every group needs 3–4 people and must fit the free slots.',
  NL_MATCH_ACCEPT_CLOSED: 'The time to accept closed on 7 April.',
  NL_ALREADY_RESPONDED: 'You have already answered.',
  NL_CHECKPOINT_CLOSED: 'This checkpoint is not open for submissions.',
  NL_CHECKPOINT_NOT_OPEN: 'This checkpoint is not open right now.',
  NL_CHECKPOINT_STILL_OPEN:
    'This checkpoint still takes submissions. Judging starts when it closes.',
  NL_CHECKPOINT_OVERLAP:
    'Two checkpoints would be open at the same time. Change the other one first.',
  NL_JUDGING_CLOSED: 'Judging for this checkpoint is closed.',
  NL_JUDGING_NOT_CLOSED: 'Judging for this checkpoint is still open.',
  NL_RUBRIC_TOTAL:
    'The sub-criteria must add up to the checkpoint maximum score.',
  NL_RUBRIC_IN_USE:
    'Judges have already scored this checkpoint, so its rubric cannot change.',
  NL_NOT_CHECKIN_STAFF: 'Only check-in staff can use the scanner.',
  NL_CHECKIN_CODE_UNKNOWN: 'This code does not belong to anyone.',
  NL_CHECKIN_CLOSED: 'Check-in is open only on Hackathon Day.',
  NL_TEAM_NOT_CHECKED_IN:
    'Your team has not checked in yet. One member checking in at the desk is enough.',
  NL_FILE_LIMIT:
    'Your team has uploaded 10 files for this checkpoint, the most allowed.',
  NL_SUBMISSION_LIMIT:
    'Your team has used all 3 submissions for this checkpoint.',
  NL_FIELD_REQUIRED: 'This field is required.',
  NL_NOT_A_PDF: 'This file is not a PDF. Export it as PDF and try again.',
  NL_FILE_TOO_LARGE: 'The file is larger than 20 MB.',
  NL_TOO_FEW_PAGES: 'The pitch deck needs at least 5 pages.',
  NL_URL_NOT_ALLOWED:
    'This address cannot be used. Give a public http or https link to your demo.',
  NL_WORD_COUNT: 'The description needs 100 to 300 words.',
  NL_PANEL_SIZE: 'Each panel needs exactly one judge.',
  NL_JUDGE_IN_PANEL: 'This judge is already on another panel.',
  NL_NOT_A_JUDGE: 'Only invited judges can do this.',
  NL_SCORES_EXIST:
    'This judge has already scored. Confirm that the score will be deleted.',
  NL_SAME_PANEL: 'This submission is already on that panel.',
  NL_NOT_ASSIGNED: 'This submission is not assigned to you.',
  NL_SCORE_INVALID:
    'Give every sub-criterion a whole number from 0 to its maximum.',
  NL_INVALID_DISPLAY: 'Invalid display link.',
  NL_FINAL_LOCKED: 'The results are locked; nothing can change any more.',
  NL_JUDGING_OPEN:
    'Close judging for every checkpoint before locking the results.',
  NL_LOCK_CHECKPOINT_OPEN:
    '{detail} is taking submissions. Close it and finish its judging before locking the results.',
  NL_LOCK_UNSCORED:
    'Submissions without a score: {detail}. Reopen judging for the judge or use "Set score", then lock the results.',
  NL_FREEZE_STARTED:
    'The board is already frozen, so the Freeze time cannot move: it would show the live scores.',
  NL_REVEAL_STARTED: 'The Reveal has started, so its time cannot change.',
  NL_SCORED_BY_OTHER:
    'The previous judge already scored this submission. Only an admin can change that score.',
  NL_NOT_LOCKED: 'Lock the results before starting the Reveal.',
  NL_CODE_INVALID: 'This code does not work. Ask an organiser for a new one.',
  NL_NOT_NO_SHOW:
    'Only a registered team that never checked in can be marked as no-show, after Hackathon Day.',
} as const;

export type NlErrorCode = keyof typeof NL_ERROR_MESSAGES;

export interface NlError {
  code: NlErrorCode | 'NL_UNKNOWN';
  field: string | null;
  message: string;
}

function isNlErrorCode(value: string): value is NlErrorCode {
  return Object.hasOwn(NL_ERROR_MESSAGES, value);
}

/** Turn a database error ({ message, details }) into what the UI shows. */
export function toNlError(error: {
  message?: string | null;
  details?: string | null;
}): NlError {
  const code = (error.message ?? '').trim();
  const field = error.details?.trim() || null;
  if (isNlErrorCode(code)) {
    return {
      code,
      field,
      message: NL_ERROR_MESSAGES[code].replace('{detail}', field ?? ''),
    };
  }
  return {
    code: 'NL_UNKNOWN',
    field: null,
    message: 'Something went wrong. Please try again.',
  };
}

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: NlError };

/** State of a form submitted through a server action (useActionState). */
export interface FormState {
  status: 'idle' | 'ok' | 'error';
  message: string | null;
}

export const IDLE_FORM: FormState = { status: 'idle', message: null };

export function toFormState(
  result: ActionResult<unknown>,
  okMessage: string
): FormState {
  return result.ok
    ? { status: 'ok', message: okMessage }
    : { status: 'error', message: result.error.message };
}
