// Test data for the end-to-end flows: accounts through the Auth admin API,
// everything else straight into the local database.
import { execFileSync } from 'node:child_process';
import type { Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const auth = createClient(url, serviceKey, {
  auth: { persistSession: false },
});

/** Stops a tool that changes data unless everything it reaches is on this machine. */
export function requireLocal(): void {
  const docker =
    process.env.DOCKER_HOST ||
    execFileSync(
      'docker',
      ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'],
      { encoding: 'utf8' }
    ).trim();
  if (
    !/^http:\/\/(127\.0\.0\.1|localhost):81\d\d$/.test(url) ||
    !docker.startsWith('unix://') ||
    (process.env.NL_DB_CONTAINER ?? 'supabase_db_neo-league') !==
      'supabase_db_neo-league'
  ) {
    console.error('Refusing to run: this is not the local database.');
    process.exit(1);
  }
}

export const PASSWORD = 'E2e-pass-123';

export function sql(query: string): string {
  return execFileSync(
    'docker',
    [
      'exec',
      process.env.NL_DB_CONTAINER ?? 'supabase_db_neo-league',
      'psql',
      '-U',
      'postgres',
      '-tAqc',
      query,
    ],
    { encoding: 'utf8' }
  ).trim();
}

export async function account(email: string): Promise<string> {
  const { data, error } = await auth.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  return data.user.id;
}

export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/sign-in'));
}

export async function pdf(pages: number): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (let i = 0; i < pages; i++) {
    doc
      .addPage([842, 595])
      .drawText(`E2E slide ${i + 1}`, { x: 60, y: 480, size: 40, font });
  }
  return Buffer.from(await doc.save());
}

// Settings and checkpoint times the flows change, restored afterwards so
// the shared local database is left as it was.
const SETTINGS = [
  'registration_opens_at',
  'registration_closes_at',
  'finder_opens_at',
  'finder_closes_at',
  'withdraw_deadline_at',
  'registration_closed_processed_at',
  'qr_visible_from',
  'checkin_opens_at',
  'checkin_closes_at',
  'final_locked_at',
  'freeze_at',
  'reveal_at',
  'withdraw_reminder_at',
  'checkin_reminder_at',
];
const FAR_CHECKPOINTS = `update nl_checkpoints
  set opens_at = '2100-01-01'::timestamptz + (case key when 'cp1' then 0 when 'cp2' then 2 else 4 end) * interval '1 day',
    closes_at = '2100-01-01'::timestamptz + (case key when 'cp1' then 1 when 'cp2' then 3 else 5 end) * interval '1 day'`;
let saved: { settings: string; checkpoints: string } | null = null;

/** Removes everything the flows created; safe to run any number of times. */
function removeTestData(): void {
  sql(`update nl_judge_panels set judge_id = null where judge_id in (select id from auth.users where email like '%@e2e.test');
       delete from nl_teams where name = 'E2E Tigers';
       delete from nl_staff_invites where email like '%@e2e.test';
       delete from nl_staff where user_id in (select id from auth.users where email like '%@e2e.test');
       delete from auth.users where email like '%@e2e.test'`);
}

/** Puts the settings, checkpoints and judge panels back as they were. */
export function restore(): void {
  removeTestData();
  if (!saved) return;
  sql(`update nl_event_settings s set (${SETTINGS.join(', ')}) =
         (select ${SETTINGS.map((c) => `r.${c}`).join(', ')}
          from jsonb_populate_record(null::nl_event_settings, '${saved.settings}'::jsonb) r) where s.id = 1;
       delete from nl_board_snapshots where kind = 'freeze' and now() < (select freeze_at from nl_event_settings);
       ${FAR_CHECKPOINTS};
       update nl_checkpoints c set opens_at = r.opens_at, closes_at = r.closes_at, judging_closed_at = r.judging_closed_at
         from jsonb_populate_recordset(null::nl_checkpoints, '${saved.checkpoints}'::jsonb) r where c.key = r.key`);
}

/** Hackathon Day with CP1 open, one checked-in team and five judges. */
export async function hackathonDay(): Promise<void> {
  saved ??= {
    settings: sql(`select to_jsonb(s) from nl_event_settings s where id = 1`),
    checkpoints: sql(`select jsonb_agg(to_jsonb(c)) from nl_checkpoints c`),
  };
  removeTestData();
  const admin = await account('admin@e2e.test');
  sql(`insert into nl_staff (user_id, role) values ('${admin}', 'admin')`);
  for (let p = 1; p <= 5; p++) {
    const judge = await account(`judge${p}@e2e.test`);
    sql(`insert into nl_staff (user_id, role) values ('${judge}', 'judge');
         update nl_judge_panels set judge_id = '${judge}' where panel_no = ${p}`);
  }
  const members: string[] = [];
  for (const who of ['captain', 'member1', 'member2']) {
    const id = await account(`${who}@e2e.test`);
    sql(`insert into nl_profiles (user_id, email, full_name, university, student_id, background,
           is_adult_confirmed, is_undergrad_confirmed, consent_at, consent_version)
         values ('${id}', '${who}@e2e.test', 'E2E ${who}', 'RMIT University Vietnam',
           'S${Math.floor(Math.random() * 9e6 + 1e6)}', 'tech', true, true, now(), '2027-1')`);
    members.push(id);
  }
  const [captain] = members;
  sql(`update nl_event_settings set registration_opens_at = now() - interval '60 days',
         registration_closes_at = now() - interval '12 days', finder_opens_at = now() - interval '60 days',
         finder_closes_at = now() - interval '12 days', withdraw_deadline_at = now() - interval '4 days',
         registration_closed_processed_at = now() - interval '12 days', qr_visible_from = now() - interval '3 days',
         checkin_opens_at = now() - interval '2 hours', checkin_closes_at = now() + interval '12 hours',
         withdraw_reminder_at = now() - interval '6 days', checkin_reminder_at = now() - interval '1 day',
         final_locked_at = null where id = 1;
       ${FAR_CHECKPOINTS};
       update nl_checkpoints set opens_at = now() - interval '30 minutes', closes_at = now() + interval '2 hours' where key = 'cp1';
       update nl_checkpoints set opens_at = now() + interval '3 hours', closes_at = now() + interval '5 hours' where key = 'cp2';
       update nl_checkpoints set opens_at = now() + interval '6 hours', closes_at = now() + interval '8 hours' where key = 'cp3';
       with t as (insert into nl_teams (name, name_key, invite_code, created_by, status, registered_via, registered_at, committed_at)
         values ('E2E Tigers', 'e2e tigers', nl_new_invite_code(), '${captain}', 'registered', 'commit',
           now() - interval '20 days', now() - interval '20 days') returning id)
       insert into nl_team_members (team_id, user_id, member_role, joined_via)
         select t.id, u, case when u = '${captain}' then 'captain' else 'member' end::nl_member_role, 'code'
         from t, unnest(array['${members.join("','")}']::uuid[]) u;
       insert into nl_checkins (user_id, team_id, checked_in_by)
         select '${captain}', id, '${admin}' from nl_teams where name = 'E2E Tigers'`);
}
