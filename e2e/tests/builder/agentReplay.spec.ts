import { authorSpace, container, heading, paragraph } from '@plitzi/sdk-authoring';
import { schemaToWire } from '@plitzi/sdk-shared/network';

import { describeTarget, expect, isMockBackend, test } from '../../fixtures';
import { VIEWER_ID } from '../../mock';

import type { Page, WebSocketRoute } from '@playwright/test';

/**
 * An agent's change played on the canvas as it arrives: its elements one by one, its cursor on each — or at once, for
 * whoever turned "Watch it build" off. The server is played here: the agent joins as a collaborator over the realtime
 * socket, and its change arrives over the subscriptions' as the MCP's save publishes it (`SPACE_UPDATED`, `by`).
 */
const home = (extra: ReturnType<typeof container>[]) => [
  { id: 'home', name: 'Home', slug: '', isDefault: true, body: [heading('Café Lumen', { id: 'home-title' }), ...extra] }
];

const card = (id: string, title: string, text: string) =>
  container({
    id,
    css: { padding: '16px', 'border-radius': '12px', 'background-color': '#f4efe9', display: 'flex', gap: '6px' },
    children: [heading(title, { id: `${id}-title`, subType: 'h3' }), paragraph(text, { id: `${id}-text` })]
  });

const before = () => authorSpace({ name: 'Café', permanentUrl: 'cafe', pages: home([]) });

// What the agent saves: a hero, and a menu of three cards.
const after = () =>
  authorSpace({
    name: 'Café',
    permanentUrl: 'cafe',
    pages: home([
      container({
        id: 'hero',
        css: { padding: '32px', 'background-color': '#2b1d14', color: '#fff', display: 'flex', gap: '12px' },
        children: [heading('Fresh coffee, every morning', { id: 'hero-title' })]
      }),
      container({
        id: 'menu',
        css: { padding: '24px', display: 'grid', 'grid-template-columns': 'repeat(3, minmax(0, 1fr))', gap: '16px' },
        children: [
          card('espresso', 'Espresso', 'Short and strong.'),
          card('latte', 'Latte', 'Milk, foam, patience.'),
          card('cortado', 'Cortado', 'Half and half.')
        ]
      })
    ])
  });

const AGENT = 'agent-4-claude';

/** A realtime frame as the server writes it: its event, the payload's length, the payload. */
const frame = (type: number, payload: unknown): Buffer => {
  const json = Buffer.from(JSON.stringify(payload));
  const head = Buffer.alloc(5);
  head.writeUInt8(type, 0);
  head.writeUInt32BE(json.length, 1);

  return Buffer.concat([head, json]);
};

/** The two sockets as a server with an agent at work answers them; resolves to what sends the agent's change. */
const serveAgent = async (page: Page) => {
  let subscriptions: WebSocketRoute | undefined;
  let id = '';
  await page.routeWebSocket(
    url => /server\./.test(url.host),
    socket => {
      if (socket.url().includes('instanceId=')) {
        const agent = {
          instanceId: AGENT,
          color: '#7c3aed',
          // The agent of whom the builder is open for: the one it follows as it joins, and plays the change of.
          user: { id: VIEWER_ID, firstName: 'Claude', surName: '' },
          agent: { for: 'ana' }
        };
        // INIT: who is on the space as the builder joins — the agent.
        socket.send(frame(0, { collaborators: [agent], instanceId: 'server' }));
        socket.onMessage(() => undefined);

        return;
      }

      subscriptions = socket;
      socket.onMessage(message => {
        const data = JSON.parse(typeof message === 'string' ? message : message.toString()) as {
          type: string;
          id?: string;
        };
        if (data.type === 'connection_init') {
          socket.send(JSON.stringify({ type: 'connection_ack' }));
        }

        if (data.type === 'subscribe' && data.id) {
          id = data.id;
        }
      });
    }
  );

  return async () => {
    await expect.poll(() => id, { timeout: 30_000 }).not.toBe('');
    const changed = after();
    const send = (event: string, data: unknown) =>
      subscriptions?.send(JSON.stringify({ type: 'next', id, payload: { data: { SpaceEvent: { event, data } } } }));
    // As the MCP saves it: the style first, then the document, said as the agent's.
    send('STYLE_UPDATED', {
      platform: changed.style.platform,
      variables: changed.style.variables,
      cache: changed.style.cache
    });
    send('SPACE_UPDATED', { schema: schemaToWire(changed.schema), by: { instanceId: AGENT } });
  };
};

const drawn = (page: Page) =>
  page
    .frameLocator('iframe')
    .first()
    .locator('[data-id]')
    .evaluateAll(nodes => nodes.map(node => node.getAttribute('data-id') ?? ''));

describeTarget('builder', subject => {
  test.use({ mockSpace: before() });

  test('plays an agent’s change element by element, its cursor on each', async ({ page, capture }) => {
    test.skip(!isMockBackend(), 'the server is played here: the live backend has no agent at work');

    const sendChange = await serveAgent(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const canvas = page.frameLocator('iframe').first();
    await expect(canvas.getByText('Café Lumen')).toBeVisible({ timeout: 60_000 });
    await sendChange();

    // The hero arrives before the menu's last card: the page is seen being built, not found done.
    await expect
      .poll(async () => {
        const ids = await drawn(page);

        return ids.includes('hero-title') && !ids.includes('cortado-text');
      })
      .toBe(true);
    await expect(canvas.getByText(/Claude · for ana/i).first()).toBeVisible();
    await capture('agent-building');

    await expect(canvas.getByText('Half and half.')).toBeVisible();
    await capture('agent-built');
  });

  // Following, the person's own move takes the canvas back: the follow would pull it from under them the moment the
  // agent moved again.
  test('stops following the agent once the person scrolls the canvas themselves', async ({ page }) => {
    test.skip(!isMockBackend(), 'the server is played here: the live backend has no agent at work');

    await serveAgent(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const canvas = page.frameLocator('iframe').first();
    await expect(canvas.getByText('Café Lumen')).toBeVisible({ timeout: 60_000 });
    const bar = page.getByRole('status').filter({ hasText: 'Following Claude' });
    await expect(bar).toBeVisible();

    await canvas.getByText('Café Lumen').first().hover();
    await page.mouse.wheel(0, 300);

    await expect(bar).toBeHidden();
  });

  test('applies it at once for whoever turned “Watch it build” off', async ({ page }) => {
    test.skip(!isMockBackend(), 'the server is played here: the live backend has no agent at work');

    await page.addInitScript(() => {
      window.localStorage.setItem('builder-state', JSON.stringify({ agent: { watchBuild: false } }));
    });
    const sendChange = await serveAgent(page);
    await page.goto(subject.origin, { waitUntil: 'domcontentloaded' });
    const canvas = page.frameLocator('iframe').first();
    await expect(canvas.getByText('Café Lumen')).toBeVisible({ timeout: 60_000 });
    await sendChange();

    await expect(canvas.getByText('Half and half.')).toBeVisible();
    const ids = await drawn(page);
    expect(ids).toEqual(expect.arrayContaining(['hero', 'hero-title', 'menu', 'cortado-text']));
  });
});
