import { describeTarget, expect, test } from '../../fixtures';
import { el } from '../../helpers/harness';
import { CLIENT_ONLY_IDS, CLIENT_ONLY_PATHS, clientOnlySpace, LIVE_IDS, liveSpace, minimalSpace } from '../../spaces';

import type { Page } from '@playwright/test';
import type { PlitziSdkProps } from '@plitzi/plitzi-sdk';
import type { AuthoredSpace } from '@plitzi/sdk-authoring';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

/**
 * The SDK as npm ships it — its built module and vendor bundle — on a page that installs it and calls `render()`, with
 * no server behind it but a static one. What the harness checks through the sources and `<PlitziSdk>`, this checks
 * through what a person gets: the server-side work of the SDK (the page server's shell, its boundaries, its payload)
 * must leave a page drawn in the browser alone doing exactly what it did — asking no server, failing nothing.
 */

declare global {
  interface Window {
    plitziBundle?: {
      render: (container: string, params: PlitziSdkProps) => boolean;
      unmount: (container: string) => void;
      replaceSpace: (container: string, documents: OfflineDataRaw) => boolean;
    };
  }
}

const space = clientOnlySpace();

/** Only the documents cross into the page: an authored space's handles are functions. */
const documentsOf = ({ schema, style }: OfflineDataRaw): OfflineDataRaw => ({ schema, style });

/** What the page asked of its origin beyond the SDK's own files, and what it was refused or failed with. */
const watchPage = (page: Page, origin: string) => {
  const asked: string[] = [];
  const failures: string[] = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin === origin && !url.pathname.startsWith('/sdk-assets/')) {
      asked.push(url.pathname);
    }
  });
  page.on('response', response => {
    if (response.status() >= 400) {
      failures.push(`${String(response.status())} ${new URL(response.url()).pathname}`);
    }
  });
  page.on('pageerror', error => failures.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') {
      failures.push(`console: ${message.text()}`);
    }
  });

  return { asked, failures };
};

/** The providers' answers, counted: the outer one names the item, the inner one asks for its stock by that id. */
const answerProviders = async (page: Page) => {
  const served = { catalog: 0, stock: [] as string[] };
  await page.route(`**${CLIENT_ONLY_PATHS.catalog}`, route => {
    served.catalog += 1;

    return route.fulfill({ json: { id: 'tea-7', title: 'Green tea' } });
  });
  await page.route(`**${CLIENT_ONLY_PATHS.stock}/*`, route => {
    served.stock.push(new URL(route.request().url()).pathname);

    return route.fulfill({ json: { count: 12 } });
  });

  return served;
};

const open = async (page: Page, origin: string) => {
  await page.goto(origin);
  await page.waitForFunction(() => window.plitziBundle !== undefined);
};

const renderInto = async (
  page: Page,
  container: string,
  authored: OfflineDataRaw,
  params: Omit<PlitziSdkProps, 'offlineData'> = { renderMode: 'raw' }
) => {
  const rendered = await page.evaluate(
    ([where, documents, rest]) =>
      window.plitziBundle?.render(where, { offlineMode: true, environment: 'main', ...rest, offlineData: documents }),
    [container, documentsOf(authored), params] as const
  );

  expect(rendered, `render() drew nothing into #${container}`).toBe(true);
};

const shown = (page: Page, authored: AuthoredSpace, id: string) => el(page, authored, id);

describeTarget('bundle', subject => {
  test('renders a space with its providers, asking nothing of a server', async ({ page, step }) => {
    const watched = watchPage(page, subject.origin);
    const served = await answerProviders(page);
    await open(page, subject.origin);
    await renderInto(page, 'plitzi', space);

    await step('the page is drawn', async () => {
      await expect(shown(page, space, CLIENT_ONLY_IDS.heading)).toHaveText('Rendered in the browser');
      await expect(shown(page, space, CLIENT_ONLY_IDS.serverText)).toHaveText('drawn by a server');
    });

    await step(
      'a provider and the one inside it answer, each asked once, the inner with what the outer said',
      async () => {
        await expect(shown(page, space, CLIENT_ONLY_IDS.catalogTitle)).toHaveText('Green tea');
        await expect(shown(page, space, CLIENT_ONLY_IDS.stockCount)).toHaveText('12');
        // Long enough for a request that was going to be made again to have been made.
        await page.waitForTimeout(500);
        expect(served.catalog).toBe(1);
        expect(served.stock).toEqual([`${CLIENT_ONLY_PATHS.stock}/tea-7`]);
      }
    );

    await step('nothing is asked of a server that is not there, and nothing fails', () => {
      expect(watched.asked.filter(path => !path.startsWith('/__e2e/client-only/'))).toEqual(['/']);
      expect(watched.failures).toEqual([]);
      return Promise.resolve();
    });
  });

  test('runs a flow, and moves between its pages in the browser and back', async ({ page, step }) => {
    const watched = watchPage(page, subject.origin);
    await answerProviders(page);
    await open(page, subject.origin);
    await renderInto(page, 'plitzi', space);

    await step('a press writes the page’s state, and what is bound to it says so', async () => {
      await expect(shown(page, space, CLIENT_ONLY_IDS.pressed)).toHaveText('not pressed');
      await shown(page, space, CLIENT_ONLY_IDS.press).click();
      await expect(shown(page, space, CLIENT_ONLY_IDS.pressed)).toHaveText('pressed');
    });

    await step('a link opens the other page at its own address', async () => {
      await shown(page, space, CLIENT_ONLY_IDS.toDetail).click();
      await expect(shown(page, space, CLIENT_ONLY_IDS.detailText)).toHaveText('The detail page');
      expect(new URL(page.url()).pathname).toBe('/detail');
      await expect(shown(page, space, CLIENT_ONLY_IDS.heading)).toBeHidden();
    });

    await step('the browser’s back button comes home', async () => {
      await page.goBack();
      await expect(shown(page, space, CLIENT_ONLY_IDS.heading)).toBeVisible();
      expect(new URL(page.url()).pathname).toBe('/');
    });

    await step('and the link back does too', async () => {
      await shown(page, space, CLIENT_ONLY_IDS.toDetail).click();
      await shown(page, space, CLIENT_ONLY_IDS.toHome).click();
      await expect(shown(page, space, CLIENT_ONLY_IDS.heading)).toBeVisible();
      expect(watched.failures).toEqual([]);
    });
  });

  // A space dropped into a page it knows nothing about, drawn in a frame of its own.
  test('draws the space in a frame when the page asks for one', async ({ page }) => {
    const watched = watchPage(page, subject.origin);
    await answerProviders(page);
    await open(page, subject.origin);
    await renderInto(page, 'plitzi', space, { renderMode: 'iframe' });

    const frame = page.frameLocator('#plitzi iframe');
    await expect(frame.locator(`[data-plitzi-el="${CLIENT_ONLY_IDS.heading}"]`)).toHaveText('Rendered in the browser');
    await expect(frame.locator(`[data-plitzi-el="${CLIENT_ONLY_IDS.catalogTitle}"]`)).toHaveText('Green tea');
    expect(watched.failures).toEqual([]);
  });

  test('takes a space down and draws it again, and draws two on one page', async ({ page, step }) => {
    const watched = watchPage(page, subject.origin);
    await answerProviders(page);
    await open(page, subject.origin);
    const minimal = minimalSpace({ heading: 'The second space' });

    await step('two spaces, one page', async () => {
      await renderInto(page, 'plitzi', space);
      await renderInto(page, 'plitzi-second', minimal);
      await expect(shown(page, space, CLIENT_ONLY_IDS.heading)).toBeVisible();
      await expect(page.getByRole('heading', { name: 'The second space' })).toBeVisible();
    });

    await step('taken down, nothing of it is left', async () => {
      await page.evaluate(() => {
        window.plitziBundle?.unmount('plitzi');
      });
      await expect(page.locator('#plitzi')).toBeEmpty();
      await expect(page.getByRole('heading', { name: 'The second space' })).toBeVisible();
    });

    await step('drawn again, it works as the first time', async () => {
      await renderInto(page, 'plitzi', space);
      await shown(page, space, CLIENT_ONLY_IDS.press).click();
      await expect(shown(page, space, CLIENT_ONLY_IDS.pressed)).toHaveText('pressed');
      expect(watched.failures).toEqual([]);
    });
  });

  // What a server whose space changed hands an open page: the new version, with what the person did there kept.
  test('is handed another version of its space where it stands', async ({ page }) => {
    const watched = watchPage(page, subject.origin);
    await open(page, subject.origin);
    const first = liveSpace(1);
    await renderInto(page, 'plitzi', first);
    await shown(page, first, LIVE_IDS.press).click();
    await expect(shown(page, first, LIVE_IDS.pressed)).toHaveText('pressed before the update');

    const next = liveSpace(2);
    const swapped = await page.evaluate(
      documents => window.plitziBundle?.replaceSpace('plitzi', documents),
      documentsOf(next)
    );

    expect(swapped).toBe(true);
    await expect(shown(page, next, LIVE_IDS.version)).toHaveText('Version 2');
    await expect(shown(page, next, LIVE_IDS.pressed)).toHaveText('pressed before the update');
    expect(watched.failures).toEqual([]);
  });

  // The SDK's own files — the frame's stylesheet above, the dev tools' — were asked at the page's root
  // (`/plitzi-sdk.css`): a page serving the SDK anywhere else drew them unstyled. Beside the module, wherever it is.
  test('finds its own files beside it when the page says nothing of where they are', async ({ page }) => {
    const watched = watchPage(page, subject.origin);
    await open(page, subject.origin);
    await page.evaluate(
      documents =>
        window.plitziBundle?.render('plitzi', {
          offlineMode: true,
          environment: 'main',
          renderMode: 'shadow',
          debugMode: true,
          offlineData: documents
        }),
      documentsOf(minimalSpace({ heading: 'In a shadow root' }))
    );

    await expect(page.getByRole('heading', { name: 'In a shadow root' })).toBeVisible();
    await expect(page.getByTitle('Plitzi dev tools — drag to the other corner')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(watched.failures).toEqual([]);
  });

  // A page that renders the space itself with a key asks the server for it (`/_plitzi/space.json`) — the SDK's own
  // index.html. Its state before the answer was read as a space with no schema, and it threw as it mounted: nothing
  // drawn, ever, from November 2026 until this was written.
  test('renders a space it asks a server for', async ({ page }) => {
    const watched = watchPage(page, subject.origin);
    await answerProviders(page);
    const asked: string[] = [];
    await page.route('**/_plitzi/space.json*', route => {
      const request = route.request();
      asked.push(`${new URL(request.url()).search} ${request.headers().authorization ?? ''}`);

      // Where it answers the space's server elements: told beside the space, as a page drawn there is in its bootstrap.
      return route.fulfill({ json: { space: documentsOf(space), visit: {}, endpoints: { rscPath: '/_rsc' } } });
    });
    const rsc: string[] = [];
    await page.route('**/_rsc*', route => {
      rsc.push(route.request().headers().authorization ?? '');

      return route.fulfill({ json: { serverData: { [CLIENT_ONLY_IDS.server]: { title: 'Answered by the server' } } } });
    });
    await open(page, subject.origin);
    const rendered = await page.evaluate(
      origin =>
        window.plitziBundle?.render('plitzi', {
          webKey: 'a-render-key',
          environment: 'main',
          revision: 0,
          renderMode: 'raw',
          server: {
            basePath: '/',
            // No analytics derived from it: nothing here collects them.
            apiServer: '',
            ssrServer: origin,
            serverUrl: origin,
            websocketServer: '',
            subscriptionServer: ''
          }
        }),
      subject.origin
    );

    expect(rendered).toBe(true);
    await expect(shown(page, space, CLIENT_ONLY_IDS.heading)).toHaveText('Rendered in the browser');
    await expect(shown(page, space, CLIENT_ONLY_IDS.stockCount)).toHaveText('12');
    expect(asked).toEqual(['?environment=main Bearer a-render-key']);
    // Its server provider, asked where the server said and named by the page's key: that host's own space is another.
    await expect(shown(page, space, CLIENT_ONLY_IDS.serverText)).toHaveText('Answered by the server');
    expect(rsc).toEqual(['Bearer a-render-key']);
    // Answered by this test, nothing else: what a key's page asks of a server it would ask here, and fail.
    expect(watched.failures).toEqual([]);
  });
});
