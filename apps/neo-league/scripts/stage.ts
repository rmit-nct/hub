/**
 * Local stage manager for testing by hand: creates one account per role and
 * moves the event to any point of the season. Local database only.
 *
 *   bun scripts/stage.ts            # list the commands
 *   bun scripts/stage.ts people     # accounts (password below)
 *   bun scripts/stage.ts day        # Hackathon Day
 */
import { account, PASSWORD, pdf, requireLocal, sql } from '../e2e/fixtures';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
requireLocal();

const DOMAIN = '@test.local';
const JUDGES = [1, 2, 3, 4, 5].map((n) => `judge${n}`);
const SOLOS = ['captain', 'member1', 'member2', 'member3'];
const POOL = ['solo1', 'solo2', 'solo3', 'solo4'];
const CROWD = [
  'Fern Forge',
  'Pixel Pioneers',
  'Saigon Sparks',
  'Lotus Labs',
  'Night Owls',
  'Delta Drift',
];
const TESTERS = `(select id from auth.users where email like '%${DOMAIN}')`;
const CROWD_TEAMS = `(${CROWD.map((n) => `'${n}'`).join(',')})`;

/** Times relative to now; null clears the column. */
function settings(times: Record<string, string | null>): void {
  const set = Object.entries(times).map(([column, offset]) =>
    offset === null
      ? `${column} = null`
      : `${column} = now() + interval '${offset}'`
  );
  // The reminders stay before their deadlines, or saving any time on the site
  // is refused.
  sql(`update nl_event_settings set ${set.join(', ')} where id = 1;
       update nl_event_settings set withdraw_reminder_at = withdraw_deadline_at - interval '39 hours',
         checkin_reminder_at = checkin_opens_at - interval '14 hours' where id = 1`);
}

/** Three back-to-back checkpoints. Parked on an unused century first, so they never overlap on the way. */
function checkpoints(starts: string, hours: number): void {
  const park =
    sql("select max(opens_at) > '2200-01-01' from nl_checkpoints") === 't'
      ? '2100-01-01'
      : '2300-01-01';
  sql(`update nl_checkpoints set judging_closed_at = null,
         opens_at = '${park}'::timestamptz + (right(key::text, 1)::int * 2) * interval '1 day',
         closes_at = '${park}'::timestamptz + (right(key::text, 1)::int * 2 + 1) * interval '1 day';
       update nl_checkpoints set
         opens_at = now() + interval '${starts}' + (right(key::text, 1)::int - 1) * interval '${hours} hours',
         closes_at = now() + interval '${starts}' + right(key::text, 1)::int * interval '${hours} hours'`);
}

function clearResults(): void {
  sql(`update nl_event_settings set final_locked_at = null where id = 1;
       update nl_reveal_state set step = 0, started_at = null, finished_at = null;
       delete from nl_board_snapshots; delete from nl_board_events; delete from nl_board_ranks`);
}

function removePeople(): void {
  sql(`update nl_event_settings set final_locked_at = null where id = 1;
       update nl_judge_panels set judge_id = null where judge_id in ${TESTERS};
       delete from nl_match_runs where id in (select run_id from nl_match_proposals where user_id in ${TESTERS});
       delete from nl_teams where id in (select team_id from nl_team_members where user_id in ${TESTERS})
         or created_by in ${TESTERS};
       delete from nl_staff_invites where email like '%${DOMAIN}';
       delete from nl_staff where user_id in ${TESTERS};
       delete from auth.users where email like '%${DOMAIN}'`);
}

function profile(id: string, who: string, name: string, bg: string): void {
  sql(`insert into nl_profiles (user_id, email, full_name, university, student_id, background,
         is_adult_confirmed, is_undergrad_confirmed, consent_at, consent_version)
       values ('${id}', '${who}${DOMAIN}', '${name}', 'RMIT University Vietnam',
         'T' || upper(substr(md5('${who}'), 1, 8)), '${bg}', true, true, now(), '2027-1')`);
}

function registeredTeam(name: string, members: string[]): void {
  sql(`with t as (insert into nl_teams (name, name_key, invite_code, created_by, status,
           registered_via, registered_at, committed_at, min_size_reached_at)
         values ('${name}', lower('${name}'), nl_new_invite_code(), '${members[0]}', 'registered',
           'commit', now(), now(), now()) returning id)
       insert into nl_team_members (team_id, user_id, member_role, joined_via)
         select t.id, u, (case when u = '${members[0]}' then 'captain' else 'member' end)::nl_member_role, 'code'
         from t, unnest(array['${members.join("','")}']::uuid[]) u`);
}

async function people(): Promise<void> {
  removePeople();
  registration();
  const admin = await account(`admin${DOMAIN}`);
  sql(`insert into nl_staff (user_id, role) values ('${admin}', 'admin')`);
  for (const [i, who] of JUDGES.entries()) {
    const id = await account(`${who}${DOMAIN}`);
    sql(`insert into nl_staff (user_id, role) values ('${id}', 'judge');
         insert into nl_staff_invites (email, role, claimed_at, claimed_by)
           values ('${who}${DOMAIN}', 'judge', now(), '${id}');
         update nl_judge_panels set judge_id = '${id}' where panel_no = ${i + 1}`);
  }
  const staff = await account(`staff${DOMAIN}`);
  sql(`insert into nl_staff (user_id, role) values ('${staff}', 'checkin')`);
  const bg = ['tech', 'business', 'design', 'tech'];
  for (const group of [SOLOS, POOL]) {
    for (const [i, who] of group.entries()) {
      const name = `Test ${who[0]?.toUpperCase()}${who.slice(1)}`;
      profile(await account(`${who}${DOMAIN}`), who, name, bg[i] ?? 'other');
    }
  }
  await account(`newcomer${DOMAIN}`);
}

function requirePeople(): void {
  if (sql(`select count(*) from nl_staff where user_id in ${TESTERS}`) === '0')
    throw new Error('Run "people" first.');
}

/** Six registered teams of three that need no sign-in, so the board has a Top 5. */
function crowd(): void {
  requirePeople();
  sql(
    `delete from auth.users where email like 'crowd%${DOMAIN}'; delete from nl_teams where name in ${CROWD_TEAMS}`
  );
  for (const [t, name] of CROWD.entries()) {
    const ids = [1, 2, 3].map((m) => {
      const who = `crowd${t + 1}-${m}`;
      const id =
        sql(`insert into auth.users (id, email, email_confirmed_at, aud, role)
        values (gen_random_uuid(), '${who}${DOMAIN}', now(), 'authenticated', 'authenticated') returning id`);
      profile(id, who, `${name} ${m}`, m === 1 ? 'tech' : 'business');
      return id;
    });
    registeredTeam(name, ids);
  }
}

function registration(): void {
  clearResults();
  checkpoints('54 days', 2);
  settings({
    registration_opens_at: '-1 day',
    registration_closes_at: '30 days',
    finder_opens_at: '-1 day',
    finder_closes_at: '30 days',
    registration_closed_processed_at: null,
    match_draft_at: '31 days',
    match_accept_until_at: '33 days',
    withdraw_deadline_at: '38 days',
    reinstate_until_at: '38 days',
    qr_visible_from: '39 days',
    checkin_opens_at: '54 days',
    checkin_closes_at: '55 days',
    freeze_at: '54 days 5 hours',
    reveal_at: '54 days 7 hours',
  });
}

function closed(): void {
  settings({
    registration_closes_at: '-1 second',
    finder_closes_at: '-1 second',
    match_draft_at: '-1 second',
    match_accept_until_at: '2 days',
    withdraw_deadline_at: '7 days',
    reinstate_until_at: '7 days',
  });
  sql('select nl_close_registration(); select nl_matching_tick()');
}

function matched(): void {
  settings({ match_accept_until_at: '-1 second' });
  sql('select nl_matching_tick()');
}

function eve(): void {
  settings({
    registration_closes_at: '-9 days',
    finder_closes_at: '-9 days',
    match_accept_until_at: '-6 days',
    withdraw_deadline_at: '-1 day',
    reinstate_until_at: '-1 day',
    qr_visible_from: '-1 hour',
  });
}

function day(): void {
  requirePeople();
  eve();
  clearResults();
  sql(`delete from nl_submissions where team_id in (select id from nl_teams);
       delete from nl_checkins where team_id in (select id from nl_teams)`);
  checkpoints('10 minutes', 1);
  settings({
    checkin_opens_at: '-1 hour',
    checkin_closes_at: '10 hours',
    freeze_at: '150 minutes',
    reveal_at: '240 minutes',
  });
  sql(`insert into nl_checkins (user_id, team_id, checked_in_by)
       select m.user_id, m.team_id, (select user_id from nl_staff where role = 'admin' and user_id in ${TESTERS})
       from nl_team_members m join nl_teams t on t.id = m.team_id
       where t.name in ${CROWD_TEAMS} and m.member_role = 'captain'`);
}

/** Every crowd team submits the open checkpoint, with a real PDF for judges to open. */
async function crowdSubmit(): Promise<void> {
  const key = sql(
    `select key from nl_checkpoints where now() >= opens_at and now() < closes_at`
  );
  if (!key) throw new Error('No checkpoint is open: press "Open now" first.');
  const file = await pdf(6);
  const teams = sql(
    `select t.id || ' ' || t.created_by from nl_teams t where t.name in ${CROWD_TEAMS} and t.status = 'registered'`
  );
  for (const [teamId, captain] of teams.split('\n').map((l) => l.split(' '))) {
    const path = `${teamId}/${key}/crowd.pdf`;
    if (key !== 'cp3') {
      const res = await fetch(
        `${url}/storage/v1/object/nl-submissions/${path}`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
            'content-type': 'application/pdf',
            'x-upsert': 'true',
          },
          body: new Uint8Array(file),
        }
      );
      if (!res.ok) throw new Error(`upload: ${await res.text()}`);
    }
    sql(
      key === 'cp3'
        ? `select nl_submit_checkpoint('${captain}', 'cp3', null, null, null, 'https://example.com',
             '{"allowed":true,"reachable":true,"status":200}', 'Claude', repeat('word ', 120), null, null)`
        : `select nl_submit_checkpoint('${captain}', '${key}', '${path}', 6, ${file.length}, null, null, null, null, null, null)`
    );
  }
}

/** The judges score every crowd submission that is waiting; yours stay for you. */
function crowdScore(): void {
  sql(`select nl_assign_due();
    do $$
    declare r record;
    begin
      for r in
        select s.id, s.checkpoint_key, p.judge_id, t.name
        from nl_submissions s join nl_teams t on t.id = s.team_id
        join nl_judge_assignments a on a.submission_id = s.id
        join nl_judge_panels p on p.panel_no = a.panel_no
        join nl_checkpoints c on c.key = s.checkpoint_key
        left join nl_scores x on x.submission_id = s.id
        where t.name in ${CROWD_TEAMS} and x.submission_id is null and c.judging_closed_at is null
      loop
        perform set_config('request.jwt.claims', json_build_object('sub', r.judge_id, 'role', 'authenticated')::text, true);
        perform nl_save_score(r.id, (select jsonb_object_agg(q.id::text, (q.max_points * (5 + ascii(r.name) % 5)) / 10)
          from nl_rubric_criteria q where q.checkpoint_key = r.checkpoint_key));
      end loop;
    end $$`);
}

function freeze(): void {
  sql(`delete from nl_board_snapshots`);
  settings({ freeze_at: '-1 second', reveal_at: '1 hour' });
  sql('select nl_freeze_tick()');
}

function afterDay(): void {
  settings({ checkin_closes_at: '-1 second' });
}

/** What only the project owner can do on the real site: undo the Final Lock. */
function unlock(): void {
  sql(`update nl_event_settings set final_locked_at = null where id = 1;
       update nl_reveal_state set step = 0, started_at = null, finished_at = null`);
}

const COMMANDS: Record<string, [string, () => void | Promise<void>]> = {
  people: [`one account per role, password ${PASSWORD}`, people],
  crowd: ['six more registered teams (no sign-in)', crowd],
  registration: ['22 Feb: registration and Team Finder open', registration],
  closed: ['5 Apr: registration closed, matching draft built', closed],
  matched: ['8 Apr: accept window over, matched teams created', matched],
  eve: ['13 Apr: withdrawal over, QR codes visible', eve],
  day: ['17 Apr: check-in open, CP1 opens in 10 minutes', day],
  'crowd-submit': ['the six teams submit the open checkpoint', crowdSubmit],
  'crowd-score': ['the judges score the six teams', crowdScore],
  freeze: ['17:30: the display freezes now', freeze],
  'after-day': ['18 Apr: check-in over, no-shows can be marked', afterDay],
  unlock: ['undo the Final Lock and the Reveal', unlock],
  reset: [
    'remove every test account and go back to registration',
    () => {
      removePeople();
      registration();
    },
  ],
};

const name = process.argv[2] ?? '';
const command = COMMANDS[name];
if (!command) {
  console.log('Usage: bun scripts/stage.ts <command>\n');
  for (const [key, [what]] of Object.entries(COMMANDS))
    console.log(`  ${key.padEnd(14)}${what}`);
  process.exit(name ? 1 : 0);
}
await command[1]();
console.log(`${name}: ${command[0]}. Done.`);
if (name === 'people')
  console.log(
    [
      `  /admin    admin${DOMAIN}`,
      `  /judge    judge1${DOMAIN} … judge5${DOMAIN} (panels 1–5)`,
      `  /checkin  staff${DOMAIN}`,
      `  /team     captain, member1, member2, member3, solo1–solo4 (all ${DOMAIN})`,
      `  /profile  newcomer${DOMAIN} (no profile yet)`,
    ].join('\n')
  );
