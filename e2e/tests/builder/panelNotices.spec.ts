import { describeTarget, expect, test } from '../../fixtures';
import { openPanel } from '../../helpers/panels';

import type { Page, Route } from '@playwright/test';

/**
 * What a panel says when the space cannot use something — its plan leaves it out, or the deployment cannot ask a third
 * party — as it is drawn in the builder. The plan's notice sat flush against the panel's edges in Connectors and
 * Functions; the Fonts panel asked for a catalog the server answered with a 503, a red line in the console of every
 * builder on a deployment with no Google key, at every keystroke.
 */

/** Answers the builder's cross-origin request for `body`, as the api role would. */
const answer = async (route: Route, body: unknown): Promise<void> => {
  const headers = {
    'access-control-allow-origin': (await route.request().headerValue('origin')) ?? '*',
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'plitzi-access-token, content-type'
  };
  await route.fulfill(
    route.request().method() === 'OPTIONS'
      ? { status: 204, headers }
      : { status: 200, contentType: 'application/json', headers, body: JSON.stringify(body) }
  );
};

/** A plan that leaves out the space's connectors and the running of its functions. */
const withoutServerCapabilities = (page: Page) =>
  page.route(
    url => /^api\./.test(url.host) && /^\/spaces\/[^/]+\/entitlements$/.test(url.pathname),
    route =>
      answer(route, {
        entitlements: {
          tierLabel: 'Free',
          capabilities: {
            connectors: { included: false, label: 'Connectors', requires: 'Site', upgradeUrl: 'https://plitzi.test/p' },
            functions: {
              included: false,
              label: 'Running space functions',
              requires: 'Site',
              upgradeUrl: 'https://plitzi.test/p'
            }
          }
        }
      })
  );

/** How far the notice's box stands in from the panel's edge: what its wrapper's left is to the alert drawn in it. */
const inset = (page: Page, words: RegExp) =>
  page
    .getByRole('status')
    .filter({ hasText: words })
    .evaluate(wrapper => {
      const drawn = wrapper.firstElementChild?.getBoundingClientRect().left ?? 0;

      return Math.round(drawn - wrapper.getBoundingClientRect().left);
    });

describeTarget('builder', subject => {
  test('holds the plan’s notice in from the panel’s edges, in Connectors and in Functions', async ({
    page,
    capture
  }) => {
    await withoutServerCapabilities(page);
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Publish')).toBeVisible({ timeout: 60_000 });
    // The header's plan and its Upgrade side by side, one height: the pill sat 4px shorter than the button.
    const plan = page.locator('#header-plan');
    const heights = await plan.evaluate(header =>
      [...header.children].map(child => Math.round(child.getBoundingClientRect().height))
    );
    expect(heights).toEqual([heights[0], heights[0]]);
    await openPanel(page, 'Server');

    await page.getByRole('button', { name: 'Connectors', exact: true }).click();
    await expect(page.getByText(/Connectors is included in the Site plan and above/)).toBeVisible();
    expect(await inset(page, /Connectors is included/)).toBe(24);
    await capture('connectors-plan-notice');

    await page.getByRole('button', { name: 'Functions', exact: true }).click();
    await expect(page.getByText(/Running space functions is included in the Site plan and above/)).toBeVisible();
    expect(await inset(page, /Running space functions is included/)).toBe(24);
    await capture('functions-plan-notice');
  });

  test('says the Google catalog is out of reach, with nothing failed in the console, and stops asking', async ({
    page,
    capture
  }) => {
    let asked = 0;
    await page.route(
      url => /^api\./.test(url.host) && url.pathname === '/fonts/catalog',
      route => {
        asked += route.request().method() === 'OPTIONS' ? 0 : 1;

        return answer(route, { fonts: [], total: 0, available: false, reason: 'no-api-key' });
      }
    );
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Assets', exact: true }).click({ timeout: 60_000 });
    await page.getByText('Fonts', { exact: true }).click();

    await expect(page.getByText(/This server has no Google Fonts API key/)).toBeVisible();
    await capture('fonts-catalog-unavailable');
    // The console guard fails the spec on any error: a 503 put one there on every open.
    expect(asked).toBe(1);
  });
});
