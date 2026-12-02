import { describeTarget, expect, test } from '../../../fixtures';
import { ACTION_IDS, ACTION_OUTPUT } from '../../../spaces';

/**
 * A server provider the page does not wait for (`defer: true`): the page is sent without it, and the browser asks the
 * page server for it by id once the page is up — still resolved there, by its action.
 */
describeTarget('action-server', subject => {
  test('the page is sent without it, and the browser asks for it and draws it', async ({ page, request }) => {
    const html = await (await request.get(`${subject.origin}/deferred`)).text();
    expect(html, 'the deferred section was in the HTML the server sent').not.toContain(ACTION_OUTPUT.title);

    const asked: string[] = [];
    page.on('request', each => {
      const url = new URL(each.url());
      if (url.pathname === '/_rsc') {
        asked.push(url.searchParams.get('ids') ?? '*');
      }
    });
    await page.goto(`${subject.origin}/deferred`);

    await expect(page.locator(`[data-id="${ACTION_IDS.deferredText}"]`)).toHaveText(ACTION_OUTPUT.title);
    expect(asked, 'the page asked anything but the deferred element, or asked it twice').toEqual([ACTION_IDS.deferred]);
  });
});
