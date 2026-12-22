import { describeTarget, expect, isMockBackend, test } from '../../fixtures';

/**
 * Server → Skills: what the space tells the agents that work on it, written as a person speaks — its notes, and a skill
 * started from an example — and the Agent panel's way there. Captured in both of the builder's themes.
 */
describeTarget('builder', subject => {
  test('teaches agents how a space is worked on, from the Agent panel to a skill saved', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'saves what agents are told, so never on a real space');
    // A load of the builder for each theme, as `pageSettings.spec.ts`.
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.context().addCookies([{ name: 'builder-theme', value: 'dark', url: subject.origin }]);
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const agent = page.getByRole('button', { name: /^Work with an AI agent/ });
    await expect(agent).toBeVisible({ timeout: 30_000 });

    await test.step('the Agent panel leads to it', async () => {
      await agent.click();
      const link = page.getByRole('button', { name: /Teach it how you work/ });
      await expect(link).toBeInViewport({ ratio: 1 });
      await capture('agent-panel-link');
      await link.click();
      await expect(page.getByRole('heading', { name: 'Always keep in mind' })).toBeVisible();
      await expect(link).toBeHidden();
    });

    await test.step('notes every agent reads', async () => {
      const notes = page.getByRole('textbox', { name: 'What every agent should keep in mind' });
      await notes.fill('Call people guests, never users.');
      await capture('skills-empty-dark');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
      await expect(notes).toHaveValue('Call people guests, never users.');
    });

    await test.step('a skill started from an example', async () => {
      await page.getByRole('button', { name: /Write in our voice/ }).click();
      await expect(page.getByRole('textbox', { name: 'When to use it' })).not.toHaveValue('');
      await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Our Voice');
      await expect(page.getByText('our-voice', { exact: true })).toBeVisible();
      await capture('skill-editor-dark');
      await page.getByRole('button', { name: 'Create skill' }).click();
      await expect(page.getByRole('button', { name: 'New skill' })).toBeVisible();
      await expect(page.getByText('our-voice', { exact: true })).toBeVisible();
    });

    await test.step('it is there on the next load, in the light theme', async () => {
      await page.context().addCookies([{ name: 'builder-theme', value: 'light', url: subject.origin }]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByText('our-voice', { exact: true })).toBeVisible({ timeout: 60_000 });
      await capture('skills-light');
    });
  });
});
