import { expect, test } from '@playwright/test';
import { hackathonDay, pdf, restore, signIn, sql } from './fixtures';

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
