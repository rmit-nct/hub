/**
 * Takes the operator guide's screenshots (apps/docs/images/neo-league) on the
 * local site; run it again after a redesign. Every step waits for the text the
 * guide quotes, so it also fails when a screen no longer matches the guide.
 *
 *   bun run build && bun run start -p 7805 -H 127.0.0.1   # with the local keys
 *   bun scripts/guide-shots.ts                            # same keys
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Locator, type Page } from '@playwright/test';
import { requireLocal, signIn, sql } from '../e2e/fixtures';

requireLocal();
const OUT = join(process.cwd(), '../docs/images/neo-league');
const REASON = 'Screenshot for the guide';
const TEAM = 'Fern Forge';
mkdirSync(OUT, { recursive: true });

const stage = (command: string) =>
  execFileSync('bun', ['scripts/stage.ts', command]);

const browser = await chromium.launch({ channel: 'chrome' });
async function open(who: string | null, width: number, height: number) {
  const context = await browser.newContext({
    baseURL: 'http://127.0.0.1:7805',
    viewport: { width, height },
    deviceScaleFactor: width < 500 ? 2 : 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  if (who) await signIn(page, `${who}@test.local`);
  return page;
}
const button = (at: Page | Locator, name: string) =>
  at.getByRole('button', { name, exact: true }).first();
const sees = (at: Page | Locator, text: string | RegExp) =>
  at.getByText(text).first().waitFor();
async function shot(at: Page | Locator, name: string) {
  await at.screenshot({ path: join(OUT, `${name}.png`) });
  console.log(`✓ ${name}`);
}
/** A part of a page with some room around it. */
async function part(at: Locator, name: string, maxHeight = 2000) {
  await at.scrollIntoViewIfNeeded();
  const box = await at.boundingBox();
  if (!box) throw new Error(`${name}: not on the page`);
  const y = await at.page().evaluate(() => window.scrollY);
  await at.page().screenshot({
    path: join(OUT, `${name}.png`),
    fullPage: true,
    clip: {
      x: Math.max(0, box.x - 10),
      y: Math.max(0, box.y + y - 10),
      width: box.width + 20,
      height: Math.min(box.height + 20, maxHeight),
    },
  });
  console.log(`✓ ${name}`);
}
async function confirm(page: Page, name: string, reason?: string) {
  const dialog = page.getByRole('alertdialog');
  if (reason) await dialog.getByRole('textbox').fill(reason);
  await button(dialog, name).click();
  await dialog.waitFor({ state: 'hidden' });
  await page.waitForTimeout(800);
}
const section = (page: Page, title: string) =>
  page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .last();
const codeOf = (person: string) =>
  sql(`select c.code from nl_checkin_codes c join nl_profiles p using (user_id)
       where p.full_name = '${person}'`);

stage('people');
stage('crowd');
stage('day');
sql(`insert into nl_checkin_codes (user_id, code)
       select user_id, nl_new_checkin_code() from nl_team_members on conflict do nothing`);

const admin = await open('admin', 1100, 900);
const staff = await open('staff', 390, 720);

// Check-in desk
await staff.goto('/checkin');
await sees(staff, /people checked in/);
await shot(staff, 'checkin-start');
await staff.goto(`/checkin?code=${codeOf(`${TEAM} 2`)}`);
await sees(staff, 'Compare the name and student ID with the student card.');
await shot(staff, 'checkin-person');
await button(staff, 'Check in').click();
await sees(staff, 'Already checked in');
await shot(staff, 'checkin-done');
sql(`update nl_teams set status = 'withdrawn' where name = 'Delta Drift'`);
await staff.goto(`/checkin?code=${codeOf('Delta Drift 2')}`);
await sees(staff, 'Do not check in');
await shot(staff, 'checkin-refused');
sql(`update nl_teams set status = 'registered' where name = 'Delta Drift'`);

// CP1: open, times, close
const cp = (key: string) => admin.getByTestId(`checkpoint-${key}`);
await admin.goto('/admin/hackathon');
await button(cp('cp1'), 'Open now').click();
await admin.getByRole('alertdialog').getByRole('textbox').fill(REASON);
await shot(admin.getByRole('alertdialog'), 'admin-reason');
await confirm(admin, 'Open now');
stage('crowd-submit');
await admin.reload();
await cp('cp1').getByText('Change times').click();
await part(cp('cp1'), 'admin-checkpoint');
const display = await open(null, 1600, 900);
await admin.goto('/admin/leaderboard');
const link = (await admin.locator('code').first().textContent()) ?? '';
await display.goto(link.trim());
await sees(display, /CP1 closes in/);
await shot(display, 'display-live');
await admin.goto('/admin/hackathon');
await button(cp('cp1'), 'Close now').click();
await confirm(admin, 'Close now', REASON);
await admin.waitForTimeout(6000); // the split runs every 5 seconds

// Judge
const panel = sql(`select a.panel_no from nl_judge_assignments a
  join nl_submissions s on s.id = a.submission_id join nl_teams t on t.id = s.team_id
  where t.name = '${TEAM}'`);
const judge = await open(`judge${panel}`, 390, 844);
await judge.goto('/judge');
await sees(judge, TEAM);
await shot(judge, 'judge-queue');
await judge.getByRole('link', { name: new RegExp(TEAM) }).click();
await sees(judge, 'Open full screen');
await judge.waitForTimeout(3000); // the PDF draws
await shot(judge, 'judge-submission');
for (const row of await judge.locator('fieldset').all())
  await row.locator('button').nth(6).click();
await judge.locator('fieldset').first().scrollIntoViewIfNeeded();
await judge.getByTestId('score-total').scrollIntoViewIfNeeded();
await shot(judge, 'judge-score');
await button(judge, 'Save score').click();
await sees(judge, 'Score saved');

// Admin, during the day
await admin.goto('/admin');
await part(admin.getByTestId('admin-dashboard'), 'admin-dashboard');
await admin
  .getByLabel("Participant's account email")
  .fill('captain@test.local');
await admin.locator('#code-reason').fill(REASON);
await button(admin, 'Issue a code').click();
await sees(admin, /One-time code: /);
await part(section(admin, 'One-time login code'), 'admin-code');
const team = admin
  .locator('details')
  .filter({ has: admin.locator('summary', { hasText: TEAM }) });
await team.locator('summary').click();
await part(team, 'admin-team');
await admin.goto('/admin/hackathon');
await part(section(admin, 'Judges and panels'), 'admin-panels');
await part(section(admin, 'CP1'), 'admin-judging');

// The evening
await admin.goto('/admin/leaderboard');
await admin.getByText('Change times').click();
await sees(admin, 'The Reveal time only drives the countdown');
await part(admin.getByTestId('board-controls'), 'admin-times');
await admin.goto('/admin/hackathon');
stage('freeze');
await sees(display, /Leaderboard frozen/);
await shot(display, 'display-frozen');
await button(cp('cp1'), 'Close judging').click();
await confirm(admin, 'Close judging');
sql(`update nl_checkpoints set judging_closed_at = now(),
       opens_at = now() - interval '1 day' + right(key::text, 1)::int * interval '1 hour',
       closes_at = now() - interval '1 day' + (right(key::text, 1)::int + 1) * interval '1 hour'
     where key <> 'cp1'`);
await admin.goto('/admin/leaderboard');
await button(admin, 'Lock the results').click();
await confirm(admin, 'Lock the results');
await sees(admin, /Submissions without a score: CP1: \d/);
await part(admin.getByTestId('board-controls'), 'admin-lock-refused');
await admin.goto('/admin/hackathon');
await button(cp('cp1'), 'Reopen judging').click();
await confirm(admin, 'Reopen judging', REASON);
stage('crowd-score');
await admin.reload();
await button(cp('cp1'), 'Close judging').click();
await confirm(admin, 'Close judging');
await admin.goto('/admin/leaderboard');
await button(admin, 'Lock the results').click();
await confirm(admin, 'Lock the results');
await sees(admin, /Results locked/);
await button(admin, 'Start the Reveal').click();
await sees(display, 'The Reveal');
await admin.reload();
await part(admin.getByTestId('board-controls'), 'admin-reveal');
await shot(display, 'display-reveal');
sql('select nl_snapshot_tick()');
await admin.goto('/admin/exports');
await admin.getByTestId('snapshots').waitFor();
await part(admin.locator('main > div'), 'admin-exports', 470);

await browser.close();
stage('reset');
