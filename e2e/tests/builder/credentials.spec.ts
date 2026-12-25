import { describeTarget, expect, test } from '../../fixtures';
import { openPanel } from '../../helpers/panels';

/**
 * A credential of named values — an API's token, a webhook's secret. Its form could not be sent: the row that adds
 * another value was required and empty, and the browser refused the whole form for it, which no test of the form's own
 * logic sees.
 */
describeTarget('builder', subject => {
  test('keeps a credential of the author’s own values', async ({ page }) => {
    const kept: unknown[] = [];
    page.on('request', request => {
      const body = request.postData() ?? '';
      if (body.includes('SpaceAddCredentialMutation')) {
        const { variables }: { variables: unknown } = JSON.parse(body) as { variables: unknown };
        kept.push(variables);
      }
    });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    await openPanel(page, 'Server');
    await page.getByRole('button', { name: 'Credentials', exact: true }).click();
    await page.getByRole('button', { name: 'New credential' }).first().click();
    await page.getByRole('button', { name: /API, CMS or secret/ }).click();
    await page.getByLabel('Name', { exact: true }).fill('Strapi');
    await page.getByLabel('Value of token').fill('s3cret');
    await page.getByRole('button', { name: 'Add another value' }).click();
    await page.getByLabel('Name of the value').last().fill('space');
    await page.getByLabel('Value of space').fill('blog');
    await page.getByRole('button', { name: 'Add credential' }).click();

    await expect(page.getByRole('button', { name: 'Add credential' })).toBeHidden();
    expect(kept).toEqual([
      expect.objectContaining({ name: 'Strapi', provider: 'custom', data: { token: 's3cret', space: 'blog' } })
    ]);
  });
});
