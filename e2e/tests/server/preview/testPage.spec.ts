import { unusedPort } from '@plitzi/sdk-kernel/http';
import { createMemoryDraftStore } from '@plitzi/sdk-server';
import { createPlatform } from '@plitzi/sdk-server/platform';

import { expect, test } from '../../../fixtures';
import { journeysSpace, QUOTE_ACTION } from '../../../spaces';

import type { E2eResult, E2eStepResult } from '@plitzi/sdk-authoring';
import type { SSRServer } from '@plitzi/sdk-server';
import type { E2eTest } from '@plitzi/sdk-shared';

/**
 * The page a space's journeys are played in on the server, played as its browser service plays it: opened, told a
 * journey, heard. Playwright only opens it here — what presses, types, waits and reads is Plitzi's own player, which
 * nothing but a real browser shows to work.
 */

interface PlayedInPage {
  plitziTests: { play: (test: E2eTest, told: (step: E2eStepResult) => Promise<void>) => Promise<E2eResult> };
}

const { schema, style } = journeysSpace();
const journeys = schema.tests?.e2e ?? [];
const TOKEN = 'the-draft';

test.describe('the test page', () => {
  // The journey "member" asks for a page its account may not see, which the server refuses.
  test.use({ allowedConsoleErrors: [/status of 403/] });

  let server: SSRServer;
  let base: string;

  test.beforeAll(async () => {
    const draftStore = createMemoryDraftStore();
    const draft = { schema, style };
    await draftStore.put(TOKEN, draft, { ttlMs: 600_000, reusable: true, spaceId: 1, inspected: true });
    await draftStore.put('a-look', draft, { ttlMs: 600_000, reusable: true, spaceId: 1 });
    const port = await unusedPort();
    server = createPlatform({
      port,
      draftStore,
      // The strictest a deployment sets: nobody frames its pages, and no script but the page's own runs.
      security: { frameOptions: 'DENY', cspMode: 'enforce' },
      adapters: {
        space: {
          document: () => Promise.resolve(draft),
          resolve: () => Promise.resolve({ spaceId: 1, environment: 'main', revision: 0 }),
          action: (_spaceId, id) => Promise.resolve(id === QUOTE_ACTION.id ? QUOTE_ACTION : undefined)
        }
      }
    });
    await server.listen(port, '127.0.0.1');
    base = `http://127.0.0.1:${String(port)}`;
  });

  test.afterAll(() => server.close());

  for (const journey of journeys) {
    test(`plays "${journey.id}": ${journey.title}`, async ({ page }) => {
      await page.goto(`${base}/_plitzi/tests?__pt=${TOKEN}`);
      await page.waitForFunction(() => 'plitziTests' in window);
      const { result, told } = await page.evaluate(async played => {
        const steps: string[] = [];
        const { plitziTests } = window as unknown as PlayedInPage;

        return {
          result: await plitziTests.play(played, step => {
            steps.push(step.said);

            return Promise.resolve();
          }),
          told: steps
        };
      }, journey);

      if (journey.id === 'fails') {
        expect(result.steps.map(({ ok, read, notRun }) => ({ ok, read, notRun }))).toEqual([
          { ok: true },
          { ok: false, read: 'it reads "1"' },
          { ok: false, notRun: true }
        ]);
        expect(told).toHaveLength(2);

        return;
      }

      expect(result.problem).toBeUndefined();
      expect(result.steps.filter(step => !step.ok)).toEqual([]);
      expect(result.ok).toBe(true);
      expect(told).toHaveLength(journey.steps.length);
    });
  }

  test('is only for a session a test runner minted', async ({ request }) => {
    expect((await request.get(`${base}/_plitzi/tests`)).status()).toBe(404);
    expect((await request.get(`${base}/_plitzi/tests?__pt=a-look`)).status()).toBe(404);
  });

  test('is framed by its own server alone', async ({ request }) => {
    const [tested, looked] = await Promise.all(
      [TOKEN, 'a-look'].map(token => request.get(`${base}/?__pt=${token}`, { headers: { cookie: '' } }))
    );

    expect(tested.headers()['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(tested.headers()['x-frame-options']).toBeUndefined();
    expect(looked.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  });
});
