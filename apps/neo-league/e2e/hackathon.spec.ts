import { expect, test } from '@playwright/test';
import { account, hackathonDay, pdf, restore, signIn, sql } from './fixtures';

// One Hackathon Day, in order: sign in, submit, score, see the board.
test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  await hackathonDay();
});

test.afterAll(() => {
  restore();
});

test('[R1.auth.email-sign-in] a participant signs in and sees their team', async ({
  page,
}) => {
  await signIn(page, 'captain@e2e.test');
  await page.goto('/team');
  await expect(page.getByText('E2E Tigers').first()).toBeVisible();
});

test('[R4.submit.gate] the captain submits the CP1 PDF', async ({ page }) => {
  await signIn(page, 'captain@e2e.test');
  await page.goto('/submissions');
  const card = page.getByTestId('submission-cp1');
  await card.locator('input[type=file]').setInputFiles({
    name: 'problem.pdf',
    mimeType: 'application/pdf',
    buffer: await pdf(2),
  });
  await expect(card.getByText('PDF checked')).toBeVisible();
  await card.getByRole('button', { name: 'Submit' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Submit' })
    .click();
  await expect(card.getByText('Submitted 1 of 3')).toBeVisible();
});

test('[R5.judge.score] a judge scores the submission after CP1 closes', async ({
  page,
}) => {
  sql(`update nl_checkpoints set opens_at = now() - interval '3 hours', closes_at = now() - interval '1 minute' where key = 'cp1';
       select nl_assign_due();`);
  const panel =
    sql(`select a.panel_no from nl_judge_assignments a join nl_submissions s on s.id = a.submission_id
                     join nl_teams t on t.id = s.team_id where t.name = 'E2E Tigers'`);
  await signIn(page, `judge${panel}@e2e.test`);
  await page.goto('/judge');
  await page.locator('a[href^="/judge/"]').first().click();
  const groups = page.locator('fieldset');
  await expect(groups.first()).toBeVisible();
  for (let g = 0; g < (await groups.count()); g++) {
    const buttons = groups.nth(g).locator('button');
    if ((await buttons.count()) > 0) await buttons.last().click();
  }
  await page.getByRole('button', { name: 'Save score' }).click();
  await expect(page.getByText('Score saved')).toBeVisible();
});

test('[R7.board.admin] admins and the hallway display see the team on the board', async ({
  page,
  browser,
}) => {
  await signIn(page, 'admin@e2e.test');
  await page.goto('/admin/leaderboard');
  await expect(page.getByText('E2E Tigers').first()).toBeVisible();
  const token = sql(`select token from nl_display_tokens limit 1`);
  const display = await browser.newPage();
  await display.goto(`/display/${token}`);
  await expect(display.getByText('E2E Tigers').first()).toBeVisible();
  await display.close();
});

/** The panel that scores E2E Tigers' CP1. */
const tigersPanel = () =>
  sql(`select a.panel_no from nl_judge_assignments a join nl_submissions s on s.id = a.submission_id
         join nl_teams t on t.id = s.team_id where t.name = 'E2E Tigers' and s.checkpoint_key = 'cp1'`);

test('[R8.admin.hackathon-live] the Hackathon Day page follows changes and keeps what the admin types', async ({
  page,
}) => {
  await signIn(page, 'admin@e2e.test');
  // Reached by a link, so the page is rendered in the browser.
  await page.goto('/admin');
  await page.locator('a[href="/admin/hackathon"]').first().click();
  await expect(page.getByTestId('live-status')).toHaveText('Live');

  await page.getByLabel('Reason for panel 1').fill('Half-typed reason');
  const cp3 = page.getByTestId('checkpoint-cp3');
  await cp3.getByText('Change times').click();
  await cp3.locator('#cp3-opens').fill('2027-04-17T15:15:15');
  const before = await cp3.locator('#cp3-closes').inputValue();
  const from = tigersPanel();
  const target = from === '3' ? '2' : '3';
  const move = page.getByLabel('New panel for E2E Tigers').first();
  await move.selectOption(target);

  sql(`update nl_checkpoints set closes_at = closes_at + interval '7 minutes' where key = 'cp3';
       update nl_scores set not_genuine = true, not_genuine_note = 'Copied slides'
       where submission_id = (select s.id from nl_submissions s join nl_teams t on t.id = s.team_id
                              where t.name = 'E2E Tigers' and s.checkpoint_key = 'cp1')`);
  await expect(page.getByText('Flagged: Copied slides')).toBeVisible();
  await expect(cp3.locator('#cp3-closes')).not.toHaveValue(before);
  await expect(cp3.locator('#cp3-opens')).toHaveValue('2027-04-17T15:15:15');
  await expect(page.getByLabel('Reason for panel 1')).toHaveValue(
    'Half-typed reason'
  );
  await expect(cp3.locator('#cp3-opens')).toBeVisible();

  // Another admin makes the same move first: the choice must not jump.
  sql(`update nl_judge_assignments set panel_no = ${target} where submission_id =
         (select s.id from nl_submissions s join nl_teams t on t.id = s.team_id
          where t.name = 'E2E Tigers' and s.checkpoint_key = 'cp1')`);
  await expect(
    page.locator('tr', { hasText: 'E2E Tigers' }).locator('td').first()
  ).toContainText(`judge${target}@e2e.test`);
  await expect(move).toHaveValue(target);
  sql(`update nl_judge_assignments set panel_no = ${from} where submission_id =
         (select s.id from nl_submissions s join nl_teams t on t.id = s.team_id
          where t.name = 'E2E Tigers' and s.checkpoint_key = 'cp1')`);
});

test('[R5.judge.replace] an admin replaces a judge and the score stays', async ({
  page,
  browser,
}) => {
  const panel = tigersPanel();
  const spare = await account('judge6@e2e.test');
  sql(`insert into nl_staff (user_id, role) values ('${spare}', 'judge');
       insert into nl_staff_invites (email, role, claimed_by, claimed_at)
         values ('judge6@e2e.test', 'judge', '${spare}', now())`);
  await signIn(page, 'admin@e2e.test');
  await page.goto('/admin/hackathon');
  await page.locator(`#panel-${panel}`).selectOption('judge6@e2e.test');
  await page.getByLabel(`Reason for panel ${panel}`).fill('Judge went home');
  const card = page.locator('li', { has: page.locator(`#panel-${panel}`) });
  await card.getByRole('button', { name: 'Save' }).click();
  await expect(card.getByText('Panel saved.')).toBeVisible();
  await expect(card.locator('p').first()).toHaveText('judge6@e2e.test');
  await expect(page.getByText(`by judge${panel}@e2e.test`)).toBeVisible();

  const judge = await browser.newPage();
  await signIn(judge, 'judge6@e2e.test');
  await judge.goto('/judge?show=all');
  await expect(judge.getByText('Scored by the previous judge')).toBeVisible();
  await judge.locator('a[href^="/judge/"]').first().click();
  await expect(judge.getByText('only an admin can change it')).toBeVisible();
  await expect(judge.getByRole('button', { name: /^Save/ })).toHaveCount(0);
  await judge.close();
});

test('[R7.board.change-times] an admin moves the Freeze and Reveal, and the open display follows', async ({
  page,
  browser,
}) => {
  const display = await browser.newPage();
  await display.goto(
    `/display/${sql('select token from nl_display_tokens limit 1')}`
  );
  await signIn(page, 'admin@e2e.test');
  await page.goto('/admin/leaderboard');
  const controls = page.getByTestId('board-controls');
  await controls.getByText('Change times').click();

  await controls.getByLabel('Freeze (Vietnam time)').fill('2027-04-17T18:30');
  await controls.getByLabel('Reveal (Vietnam time)').fill('2027-04-17T18:10');
  await controls.getByLabel('Reason (audit log)').fill('Judging runs late');
  await controls.getByRole('button', { name: 'Save times' }).click();
  await expect(
    controls.getByText('The Reveal must be in the future and after the Freeze.')
  ).toBeVisible();

  await controls.getByLabel('Reveal (Vietnam time)').fill('2027-04-17T20:15');
  await controls.getByRole('button', { name: 'Save times' }).click();
  await expect(controls.getByText('Saved. Every screen')).toBeVisible();
  await expect(controls).toContainText('Freeze 18:30');
  await expect(controls).toContainText('Reveal 20:15');

  // Frozen: the display, left open, follows; only the Reveal can still move.
  sql(`update nl_event_settings set freeze_at = now() - interval '1 second' where id = 1;
       select nl_freeze_tick();`);
  await expect(display.getByText(/frozen/i).first()).toBeVisible();
  await expect(controls.getByLabel('Freeze (Vietnam time)')).toHaveCount(0);
  await controls.getByLabel('Reveal (Vietnam time)').fill('2027-04-17T21:00');
  await controls.getByLabel('Reason (audit log)').fill('Later still');
  await controls.getByRole('button', { name: 'Save times' }).click();
  await expect(controls).toContainText('Reveal 21:00');
  sql(`delete from nl_board_snapshots where kind = 'freeze'`);
  await display.close();
});

test('[R3.checkin.one-time-code] an admin issues a one-time code and the participant signs in with it', async ({
  page,
  browser,
}) => {
  await signIn(page, 'admin@e2e.test');
  await page.goto('/admin');
  await page.getByLabel("Participant's account email").fill('member1@e2e.test');
  await page.locator('#code-reason').fill('Lost phone at the door');
  await page.getByRole('button', { name: 'Issue a code' }).click();
  const message = page.getByText(/One-time code: /);
  await expect(message).toBeVisible();
  const code = (await message.textContent())?.match(
    /[A-Z2-9]{4}-[A-Z2-9]{4}/
  )?.[0];
  expect(code).toBeTruthy();

  const participant = await browser.newPage();
  await participant.goto('/sign-in');
  await participant.getByText('Got a one-time code from an organiser?').click();
  await participant.getByLabel('One-time code').fill(code ?? '');
  await participant
    .getByRole('button', { name: 'Sign in with the code' })
    .click();
  await participant.waitForURL(/\/team/);
  await expect(participant.getByText('E2E Tigers').first()).toBeVisible();

  // The same code a second time is refused with the single message.
  const again = await browser.newPage();
  await again.goto('/sign-in');
  await again.getByText('Got a one-time code from an organiser?').click();
  await again.getByLabel('One-time code').fill(code ?? '');
  await again.getByRole('button', { name: 'Sign in with the code' }).click();
  await expect(
    again.getByText('This code does not work. Ask an organiser for a new one.')
  ).toBeVisible();
});

test('[R4.control.status-banner] a page left open follows every checkpoint change', async ({
  page,
}) => {
  await signIn(page, 'captain@e2e.test');
  // CP1 closes in 8 seconds and CP2 in 16; nobody reloads the page.
  sql(`update nl_checkpoints set opens_at = opens_at + interval '10 years', closes_at = closes_at + interval '10 years';
       update nl_checkpoints set
         opens_at = now() + (case key when 'cp1' then -60 when 'cp2' then 8 else 16 end) * interval '1 second',
         closes_at = now() + (case key when 'cp1' then 8 when 'cp2' then 16 else 3600 end) * interval '1 second'`);
  await page.goto('/submissions');
  const banner = page.getByTestId('status-banner');
  await expect(banner).toContainText('CP1');
  await expect(banner).toContainText('CP2', { timeout: 15_000 });
  await expect(banner).toContainText('CP3', { timeout: 15_000 });
});
