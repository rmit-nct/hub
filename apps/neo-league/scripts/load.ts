/**
 * Load test: 200 people on Hackathon Day against a local production build.
 *
 *   bun run build && bun run start -p 7805     # in one terminal
 *   bun scripts/load.ts                        # in another, about a minute
 *
 * Uses the stage tool, so it only ever touches the local database, and
 * removes its accounts at the end. k6 runs from its Docker image.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServerClient } from '@supabase/ssr';
import { account, PASSWORD, requireLocal, sql } from '../e2e/fixtures';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:7805';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const TEAMS = 40;

requireLocal();

const stage = (command: string): void => {
  execFileSync('bun', ['scripts/stage.ts', command], { stdio: 'inherit' });
};

/** Signs in and returns the cookie header the site itself would set. */
async function cookieOf(email: string): Promise<string> {
  const jar = new Map<string, string>();
  const client = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => {
        for (const c of list) jar.set(c.name, c.value);
      },
    },
  });
  const { error } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  });
  if (error) throw error;
  return [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
}

/** 40 registered, checked-in teams of three; every captain can sign in. */
async function teams(): Promise<string[]> {
  const emails: string[] = [];
  for (let t = 1; t <= TEAMS; t++) {
    const no = String(t).padStart(2, '0');
    const email = `load${no}@test.local`;
    const captain = await account(email);
    emails.push(email);
    sql(`with m as (
           insert into auth.users (id, email, email_confirmed_at, aud, role)
           select gen_random_uuid(), 'load${no}-' || i || '@test.local', now(), 'authenticated', 'authenticated'
           from generate_series(2, 3) i returning id, email),
         p as (
           insert into nl_profiles (user_id, email, full_name, university, student_id, background,
             is_adult_confirmed, is_undergrad_confirmed, consent_at, consent_version)
           select id, email, 'Load Person', 'RMIT University Vietnam', upper('L' || substr(md5(email), 1, 8)),
             'tech', true, true, now(), '2027-1'
           from (select id, email from m union all select '${captain}'::uuid, '${email}') x
           returning user_id),
         t as (
           insert into nl_teams (name, name_key, invite_code, created_by, status, registered_via,
             registered_at, committed_at, min_size_reached_at)
           values ('Load ${no}', 'load ${no}', nl_new_invite_code(), '${captain}', 'registered', 'commit', now(), now(), now())
           returning id)
         insert into nl_team_members (team_id, user_id, member_role, joined_via)
         select t.id, p.user_id, (case when p.user_id = '${captain}' then 'captain' else 'member' end)::nl_member_role, 'code'
         from t, p`);
  }
  return emails;
}

const dir = mkdtempSync(join(tmpdir(), 'nl-load-'));
let status = 1;
try {
  stage('people');
  const emails = await teams();
  stage('day');
  // Every team is checked in and has submitted CP1, which has just closed, so
  // the judges have full queues.
  sql(`insert into nl_checkins (user_id, team_id, checked_in_by)
         select created_by, id, (select user_id from nl_staff where role = 'admin' limit 1)
         from nl_teams where name like 'Load %';
       update nl_checkpoints set opens_at = now() - interval '5 minutes' where key = 'cp1';
       do $$ declare t record; begin
         for t in select id, created_by from nl_teams where name like 'Load %' loop
           perform nl_submit_checkpoint(t.created_by, 'cp1', t.id || '/cp1/a.pdf', 3, 1000, null, null, null, null, null, null);
         end loop; end $$;
       update nl_checkpoints set closes_at = clock_timestamp() where key = 'cp1'`);
  sql('select nl_assign_due()');
  const captains = [];
  for (const email of emails) captains.push({ cookie: await cookieOf(email) });
  const judges = [];
  for (let i = 1; i <= 5; i++)
    judges.push({ cookie: await cookieOf(`judge${i}@test.local`) });
  writeFileSync(
    join(dir, 'people.json'),
    JSON.stringify({
      captains,
      judges,
      admin: { cookie: await cookieOf('admin@test.local') },
      display: sql('select token from nl_display_tokens'),
    }),
    { mode: 0o644 }
  );
  status =
    spawnSync(
      'docker',
      [
        'run',
        '--rm',
        '--network=host',
        `--user=${process.getuid?.() ?? 0}`,
        '-v',
        `${process.cwd()}/load:/load:ro`,
        '-v',
        `${dir}:/data:ro`,
        '-e',
        `BASE_URL=${BASE_URL}`,
        '-e',
        'PEOPLE_FILE=/data/people.json',
        'grafana/k6',
        'run',
        '--quiet',
        '/load/hackathon-day.js',
      ],
      { stdio: 'inherit' }
    ).status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
  stage('reset');
}
process.exit(status);
