import { authorSpace, heading } from '@plitzi/sdk-authoring';

import { describeTarget, expect, isMockBackend, test } from '../../fixtures';
import { mockSketches, VIEWER_ID } from '../../mock';

import type { SketchServer, SketchTold } from '../../mock';
import type { Page, WebSocketRoute } from '@playwright/test';
import type { SketchOperation } from '@plitzi/sdk-shared/sketch';

/**
 * A sketch in the builder, the platform played by `mockSketches` — which writes as the server does, with
 * `applySketchOperations`: its pages drawn, a page made by hand and kept, an agent's write played piece by piece, a
 * flow played page to page from the keyboard, and a page made a page of the space.
 */
const space = () =>
  authorSpace({
    name: 'Café',
    permanentUrl: 'cafe',
    pages: [
      { id: 'home', name: 'Home', slug: '', isDefault: true, body: [heading('Café Lumen', { id: 'home-title' })] }
    ]
  });

const SEED: SketchOperation[] = [
  { op: 'addPage', id: 'sk-home', title: 'Landing', width: 1440, height: 900, x: 0, y: 0 },
  {
    op: 'add',
    pageId: 'sk-home',
    node: {
      type: 'object',
      kind: 'heading',
      id: 'sk-home-title',
      text: 'Fresh every morning',
      box: { x: 160, y: 120, width: 800, height: 80 }
    }
  },
  { op: 'addPage', id: 'sk-menu', title: 'Menu', width: 1440, height: 1600, x: 1600, y: 0 },
  {
    op: 'add',
    pageId: 'sk-menu',
    node: {
      type: 'object',
      kind: 'heading',
      id: 'sk-menu-title',
      text: 'This week’s menu',
      box: { x: 160, y: 120, width: 800, height: 80 }
    }
  }
];

/** What an agent writes on the menu: three dishes, each a card with its name. */
const AGENT_WRITE: SketchOperation[] = ['Risotto', 'Curry', 'Hake'].flatMap((dish, index) => [
  {
    op: 'add' as const,
    pageId: 'sk-menu',
    node: {
      type: 'layer' as const,
      id: `dish-${String(index)}`,
      name: 'dish',
      box: { x: 160 + index * 400, y: 320, width: 360, height: 240 }
    }
  },
  {
    op: 'add' as const,
    pageId: 'sk-menu',
    node: {
      type: 'object' as const,
      kind: 'heading' as const,
      id: `dish-${String(index)}-name`,
      parentId: `dish-${String(index)}`,
      text: dish,
      box: { x: 24, y: 24, width: 300, height: 40 }
    }
  }
]);

const AGENT = 'agent-7-claude';

/** A realtime frame as the server writes it: its event, the payload's length, the payload. */
const frame = (type: number, payload: unknown): Buffer => {
  const json = Buffer.from(JSON.stringify(payload));
  const head = Buffer.alloc(5);
  head.writeUInt8(type, 0);
  head.writeUInt32BE(json.length, 1);

  return Buffer.concat([head, json]);
};

/** The two sockets as a server with an agent on the space answers them; resolves to what tells a sketch's write. */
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
        socket.send(frame(0, { collaborators: [agent], instanceId: 'server' }));
        socket.onMessage(() => undefined);

        return;
      }

      subscriptions = socket;
      socket.onMessage(message => {
        const data: unknown = JSON.parse(typeof message === 'string' ? message : message.toString());
        const type: unknown = typeof data === 'object' && data !== null ? Reflect.get(data, 'type') : undefined;
        const subscription: unknown = typeof data === 'object' && data !== null ? Reflect.get(data, 'id') : undefined;
        if (type === 'connection_init') {
          socket.send(JSON.stringify({ type: 'connection_ack' }));
        }

        if (type === 'subscribe' && typeof subscription === 'string') {
          id = subscription;
        }
      });
    }
  );

  return async (told: SketchTold) => {
    await expect.poll(() => id, { timeout: 30_000 }).not.toBe('');
    subscriptions?.send(
      JSON.stringify({
        type: 'next',
        id,
        payload: { data: { SpaceEvent: { event: 'SPACE_SKETCH_UPDATED', data: told } } }
      })
    );
  };
};

/** The builder opened on the sketch: its pages drawn, each with its Play. */
const openSketch = async (page: Page, origin: string): Promise<void> => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page
    .getByRole('button', { name: /^Sketches/ })
    .first()
    .click({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Play from Landing' })).toBeAttached({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Play from Menu' })).toBeAttached();
};

/** The objects and layers drawn on the sketch, each by its handle. */
const handles = (page: Page) => page.getByRole('button', { name: /^(heading|layer)\b/ });

const sentOps = (server: SketchServer): string[] => server.sent.flat().map(operation => operation.op);

describeTarget('builder', subject => {
  test.use({ mockSpace: space() });

  test('draws the sketch’s pages, and keeps a page made with a double click on its ground', async ({
    page,
    mockSpace
  }) => {
    test.skip(!isMockBackend(), 'the platform is played here: the live backend serves sketches of its own');
    test.slow();
    const server = await mockSketches(page, mockSpace, { title: 'Café ideas', seed: SEED });
    await openSketch(page, subject.origin);

    // The ground under the landing, clear of both pages: a double click there makes a page.
    const landing = await page.getByRole('group', { name: 'Page Landing' }).boundingBox();
    expect(landing).not.toBeNull();
    if (!landing) {
      return;
    }

    await page.mouse.dblclick(landing.x + landing.width / 2, landing.y + landing.height + 40);
    await expect.poll(() => sentOps(server)).toContain('addPage');
    // Each page's title bar has its Play — the page selected has one more, among its own tools, not counted.
    await expect(page.getByRole('button', { name: /^Play from (?!this page$)/ })).toHaveCount(3);
    expect(server.kept().sketch.pageIds).toHaveLength(3);
  });

  test('plays an agent’s write on the sketch piece by piece, then shows it whole', async ({ page, mockSpace }) => {
    test.skip(!isMockBackend(), 'the platform is played here: the live backend has no agent at work');
    test.slow();
    const server = await mockSketches(page, mockSpace, { title: 'Café ideas', seed: SEED });
    const tell = await serveAgent(page);
    await openSketch(page, subject.origin);
    const before = await handles(page).count();

    await tell(server.writeAsAgent(AGENT_WRITE, AGENT));

    // Seen arriving: more than there were, fewer than the write holds — then all of it.
    const seen: number[] = [];
    await expect
      .poll(
        async () => {
          seen.push(await handles(page).count());

          return seen.at(-1);
        },
        { intervals: [50], timeout: 20_000 }
      )
      .toBe(before + AGENT_WRITE.length);
    expect(seen.some(count => count > before && count < before + AGENT_WRITE.length)).toBe(true);
  });

  test('plays a flow page to page from the keyboard, and back to the sketch with Escape', async ({
    page,
    mockSpace
  }) => {
    test.skip(!isMockBackend(), 'the platform is played here: the live backend serves sketches of its own');
    test.slow();
    await mockSketches(page, mockSpace, { title: 'Café ideas', seed: SEED });
    await openSketch(page, subject.origin);

    // Played from its title bar: the toolbar may sit over it at this zoom, and the button is the page's.
    await page.getByRole('button', { name: 'Play from Landing' }).dispatchEvent('click');
    const player = page.locator('[role="dialog"][aria-label^="Playing"]');
    await expect(player).toHaveAttribute('aria-label', 'Playing Landing');

    // Another page drawn in the player: it once took the whole builder down.
    await page.keyboard.press('ArrowRight');
    await expect(player).toHaveAttribute('aria-label', 'Playing Menu');
    await page.keyboard.press('ArrowDown');
    await expect
      .poll(() => player.getByRole('region', { name: 'Page playing' }).evaluate(stage => stage.scrollTop))
      .toBeGreaterThan(0);
    await page.keyboard.press('ArrowRight');
    await expect(player).toHaveAttribute('aria-label', 'Playing Menu');
    await page.keyboard.press('ArrowLeft');
    await expect(player).toHaveAttribute('aria-label', 'Playing Landing');
    await player.locator('select[aria-label="Page"]').selectOption({ label: 'Menu' });
    await expect(player).toHaveAttribute('aria-label', 'Playing Menu');

    await page.keyboard.press('Escape');
    await expect(player).toHaveCount(0);
  });

  test('makes a page of the sketch a page of the space, and says so on the sketch', async ({ page, mockSpace }) => {
    test.skip(!isMockBackend(), 'the platform is played here: the live backend serves sketches of its own');
    test.slow();
    const server = await mockSketches(page, mockSpace, { title: 'Café ideas', seed: SEED });
    await openSketch(page, subject.origin);

    // The pointer, not the hand the sketch opens with: its own ground, clear of what is on it, selects the page.
    await page
      .getByRole('toolbar', { name: 'Sketch tools' })
      .getByRole('button', { name: /^Select and move/ })
      .click();
    const ground = page.getByRole('group', { name: 'Page Landing' });
    const box = await ground.boundingBox();
    expect(box).not.toBeNull();
    await ground.click({ position: { x: 12, y: (box?.height ?? 24) - 12 } });
    await page
      .getByRole('toolbar', { name: 'Page Landing' })
      .getByRole('button', { name: 'Add to the space, as a page or a component' })
      .click();
    const dialog = page.getByRole('region', { name: 'Make “Landing” a page of the space' });
    await dialog.getByRole('button', { name: 'Create page' }).click();

    await expect(dialog.getByRole('button', { name: 'Open the page' })).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => sentOps(server)).toContain('converted');
    expect(server.kept().pages['sk-home'].converted?.spacePageId).toBeTruthy();
  });
});
