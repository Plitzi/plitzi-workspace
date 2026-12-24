import { describeTarget, expect, isMockBackend, test } from '../../fixtures';

/**
 * Server → Skills: what the space tells the agents that work on it, written as a person speaks — its notes, and a skill
 * started from a template, in its parts — and the Agent panel's way there. Captured in both of the builder's themes.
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
      await expect(page.getByRole('heading', { name: 'General instructions' })).toBeVisible();
      await expect(link).toBeHidden();
    });

    await test.step('notes every agent reads', async () => {
      const notes = page.getByRole('textbox', { name: 'General instructions for every agent' });
      await notes.fill('Call people guests, never users.');
      await capture('skills-empty-dark');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
      await expect(notes).toHaveValue('Call people guests, never users.');
    });

    await test.step('a skill started from a template, whole in every part', async () => {
      await page.getByRole('button', { name: /Write in our voice/ }).click();
      await expect(page.getByRole('textbox', { name: 'When to use it' })).not.toHaveValue('');
      await expect(page.getByText(/Change what is in brackets/)).toContainText('[guests]');
      await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Our Voice');
      await expect(page.getByText('our-voice', { exact: true })).toBeVisible();
      await capture('skill-editor-dark');
      await page.getByRole('button', { name: 'Before you finish, written' }).click();
      const checks = page.getByRole('textbox', { name: 'Before you finish' });
      await expect(checks).toBeFocused();
      await checks.fill('- Every button starts with a verb.');
      await page.getByRole('button', { name: 'What the agent reads' }).click();
      await expect(page.getByText(/^## Before you finish/m)).toBeVisible();
      await expect(page.getByRole('button', { name: 'Create skill' })).toBeInViewport({ ratio: 1 });
      await capture('skill-editor-parts-dark');
      await page.getByRole('button', { name: 'Create skill' }).click();
      // What only its writer knows is still in brackets: said before agents read it so.
      await expect(page.getByRole('heading', { name: 'Create it with parts still in brackets?' })).toBeVisible();
      await capture('skill-brackets-dark');
      await page.getByRole('button', { name: 'Create it anyway' }).click();
      await expect(page.getByRole('button', { name: 'New skill' })).toBeVisible();
      await expect(page.getByRole('button', { name: /^our-voice/ })).toContainText('Goal, unfinished');
    });

    await test.step('it is there on the next load, in the light theme', async () => {
      await page.context().addCookies([{ name: 'builder-theme', value: 'light', url: subject.origin }]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.getByText('our-voice', { exact: true })).toBeVisible({ timeout: 60_000 });
      await capture('skills-light');
      await page.getByRole('button', { name: /^our-voice/ }).click();
      await expect(page.getByRole('textbox', { name: 'Before you finish' })).toHaveValue(
        '- Every button starts with a verb.'
      );
      await capture('skill-editor-light');
      // The menu's own entry leads back to the list, as Back does.
      await page
        .getByRole('navigation', { name: 'Server' })
        .getByRole('button', { name: 'Skills', exact: true })
        .click();
      await page.getByRole('button', { name: 'New skill' }).click();
      const scratch = page.getByRole('button', { name: /^Start from scratch/ });
      await expect(scratch).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Your skills' })).toContainText('our-voice');
      await capture('skill-templates-light');
      await scratch.click();
      await expect(page.getByRole('textbox', { name: 'Steps' })).not.toHaveValue('');
      await capture('skill-scratch-light');
    });
  });
});
