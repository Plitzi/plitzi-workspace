import { authorSpace, e2e, text } from '@plitzi/sdk-authoring';

import { describeTarget, expect, test } from '../../fixtures';

import type { Request } from '@playwright/test';

/**
 * The space's own tests beside a version being saved: told where nothing shows it yet, held to where a domain shows each
 * new one as it is saved — until they pass, or the person writes why they go on. The mocked backend fails a test named
 * `wrong-…`, and has a domain follow Production; what is held back for real is the server's suite.
 */

const failing = authorSpace({
  name: 'tests-gate',
  permanentUrl: 'tests-gate',
  tests: {
    e2e: [
      e2e.test({ id: 'greets', title: 'Greets', page: '/', steps: [e2e.expectShown('greeting')] }),
      e2e.test({
        id: 'wrong-words',
        title: 'Expects words the page never shows',
        page: '/',
        steps: [e2e.expectText('greeting', 'Goodbye')]
      })
    ]
  },
  pages: [{ id: 'gate-page', name: 'Home', slug: '', body: [text({ id: 'greeting', content: 'Welcome back' })] }]
});

const isSave = (request: Request): boolean => (request.postData() ?? '').includes('SpacePublishMutation');

describeTarget('builder', subject => {
  test.use({ mockSpace: failing });

  test('saves a version whatever its tests come to, and holds it where a domain shows it at once', async ({
    page,
    capture
  }) => {
    await page.goto(`${subject.origin}/`);
    await expect(page.getByText('Publish')).toBeVisible({ timeout: 60_000 });
    await page.locator('#header-snapshot').click();

    const save = page.getByRole('button', { name: 'Save version' }).last();
    const environments = page.getByRole('radiogroup', { name: 'Environment' });
    await environments.getByRole('radio', { name: /Development/ }).click();
    await expect(page.getByText('1 test of 2 does not pass.')).toBeVisible();
    await expect(page.getByText(/The version is saved either way/)).toBeVisible();
    await expect(save).toBeEnabled();
    await capture('version-tests-told');

    await environments.getByRole('radio', { name: /Production/ }).click();
    await expect(page.getByText(/www\.e2e\.test shows each new Production version at once/)).toBeVisible();
    await expect(save).toBeDisabled();

    await page.getByRole('button', { name: 'Save anyway…' }).click();
    await page.getByLabel(/Why go on/).fill('The kitchen is closed today');
    await capture('version-tests-held');
    const sent = page.waitForRequest(isSave);
    await save.click();
    expect((await sent).postData()).toContain('"despiteTests":"The kitchen is closed today"');
    await expect(page.getByText(/^Saved as/)).toBeVisible();
  });
});
