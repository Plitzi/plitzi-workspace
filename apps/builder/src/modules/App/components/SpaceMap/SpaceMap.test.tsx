import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SpaceMap from './SpaceMap';

import type { SpaceMap as SpaceMapData } from '@plitzi/sdk-authoring';
import type { Element, PageFolder } from '@plitzi/sdk-shared';

const dialog = vi.hoisted(() => ({ answer: true }));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@plitzi/plitzi-ui/Modal', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Modal')>()),
  useModal: () => ({ showModal: () => undefined, showDialog: () => Promise.resolve(dialog.answer) })
}));
vi.mock('@plitzi/plitzi-ui/Toast', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Toast')>()),
  useToast: () => ({ addToast: toast })
}));

const page = (id: string, name: string, folder = ''): Element => ({
  id,
  attributes: { name, slug: id, folder, default: id === 'home' },
  definition: { label: name, type: 'page', rootId: id, styleSelectors: { base: '' } }
});

const folders: PageFolder[] = [{ id: 'blog', name: 'Blog', slug: 'blog', parentId: '' }];
const pages = [page('home', 'Home'), page('post', 'Post', 'blog')];

// jsdom draws the map at zoom 1, 48px in. Every part is a frame: the pages' heading at 24, 24; under it, from y 164,
// Home heads the column of top-level pages (x 56) and Blog follows it (x 368).
const AT = { home: { x: 48 + 56 + 10, y: 48 + 164 + 10 }, blog: { x: 48 + 368 + 10, y: 48 + 164 + 10 } };
const press = (target: HTMLElement, x: number, y: number) =>
  fireEvent.pointerDown(target, { button: 0, clientX: x, clientY: y });
const pointer = (type: 'pointermove' | 'pointerup', x: number, y: number) =>
  act(() => {
    window.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y }));
  });

beforeEach(() => {
  // The legend open, as whoever reads it leaves it: its counts and its switches are what is read here.
  localStorage.setItem('builder-state', JSON.stringify({ map: { legendFolded: false } }));
  vi.clearAllMocks();
  dialog.answer = true;
});

describe('SpaceMap', () => {
  it('draws every folder over what it holds, with where each page answers', async () => {
    render(<SpaceMap pages={pages} pageFolders={folders} />);
    // useStorage announces its first write of the folds a microtask later in tests, and the diagram re-reads it then.
    await act(() => Promise.resolve());

    // The pages' frame, its two items and the post in the folder.
    expect(screen.getAllByRole('treeitem')).toHaveLength(4);
    expect(screen.getByTitle('/blog/post')).toBeDefined();
    expect(screen.getByText('1 item')).toBeDefined();
    expect(screen.getByText('2 items')).toBeDefined();
    // Both pages, and the legend.
    expect(screen.getAllByText('Everyone')).toHaveLength(3);
    expect(screen.getByText('2 pages · 1 folder · 0 actions')).toBeDefined();
  });

  it('moves a page dropped onto a folder into it', () => {
    const onMove = vi.fn();
    render(<SpaceMap pages={pages} pageFolders={folders} onMove={onMove} />);
    const home = screen.getByTitle('/home');

    press(home, AT.home.x, AT.home.y);
    pointer('pointermove', AT.blog.x, AT.blog.y);
    pointer('pointerup', AT.blog.x, AT.blog.y);

    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id: 'home', type: 'page' }), 'blog');
  });

  it('keeps a folder that still holds something, and removes an empty one once confirmed', async () => {
    const onRemove = vi.fn();
    const { rerender } = render(<SpaceMap pages={pages} pageFolders={folders} onRemove={onRemove} />);
    const tree = screen.getByRole('tree');

    press(screen.getByTitle('/blog'), AT.blog.x, AT.blog.y);
    pointer('pointerup', AT.blog.x, AT.blog.y);
    await act(async () => {
      fireEvent.keyDown(tree, { key: 'Delete' });
      await Promise.resolve();
    });
    expect(toast).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();

    rerender(<SpaceMap pages={[page('home', 'Home')]} pageFolders={folders} onRemove={onRemove} />);
    await act(async () => {
      fireEvent.keyDown(screen.getByRole('tree'), { key: 'Delete' });
      await Promise.resolve();
    });
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: 'blog', type: 'folder' }));
  });

  it('marks the page being edited, and opens another with a double click', () => {
    const onOpen = vi.fn();
    render(<SpaceMap pages={pages} pageFolders={folders} currentPageId="home" onOpen={onOpen} />);

    expect(screen.getByText('Editing')).toBeDefined();
    fireEvent.doubleClick(screen.getByTitle('/blog/post'));
    expect(onOpen).toHaveBeenCalledWith('post');
  });

  it('counts what a search finds and walks it with Enter', () => {
    render(<SpaceMap pages={pages} pageFolders={folders} />);
    const search = screen.getByPlaceholderText('Find a page or an action');

    fireEvent.change(search, { target: { value: 'po' } });
    expect(screen.getByText('1 of 1')).toBeDefined();

    fireEvent.change(search, { target: { value: 'nothing here' } });
    expect(screen.getByText('No matches')).toBeDefined();
  });

  describe('with what the pages run', () => {
    const map: SpaceMapData = {
      actions: [
        {
          id: 'subscribe',
          name: 'Subscribe',
          origin: 'pages',
          triggers: [{ type: 'call', enabled: true, access: 'public' }],
          hooks: [],
          calledBy: ['home']
        },
        {
          id: 'nightly',
          name: 'Nightly sweep',
          origin: 'schedule',
          triggers: [{ type: 'schedule', enabled: true, cron: '0 3 * * *' }],
          hooks: [],
          calledBy: []
        },
        {
          id: 'paid',
          name: 'Paid',
          origin: 'webhook',
          triggers: [{ type: 'webhook', enabled: true, access: 'public', signed: false }],
          hooks: [],
          calledBy: []
        }
      ],
      calls: [{ page: 'home', action: 'subscribe', via: 'flow', elementId: 'form' }],
      links: [{ from: 'home', to: 'post', via: 'link', elementId: 'to-post' }],
      resources: [{ id: 'kv', kind: 'kv', label: 'Kept data', details: [] }],
      uses: [
        { action: 'subscribe', resource: 'kv', tasks: ['kv.set'], writes: true },
        { action: 'nightly', resource: 'kv', tasks: ['kv.get'], writes: false }
      ],
      missing: [{ kind: 'action', name: 'checkout', from: 'post', elementId: 'buy' }]
    };

    const links = () =>
      [...document.querySelectorAll('[data-tree-canvas-link]')].map(link =>
        [link.getAttribute('data-tone'), link.getAttribute('data-tree-canvas-link')].join(':')
      );

    it('files each action in the frame of how it starts, says its triggers, and draws what calls it and what it reaches', async () => {
      render(<SpaceMap pages={pages} pageFolders={folders} map={map} />);
      await act(() => Promise.resolve());

      for (const frame of ['Run by pages', 'On a schedule', 'From outside']) {
        expect(screen.getByText(frame)).toBeDefined();
      }

      // Its frame, its layer and its cards in the legend: one name for all three.
      expect(screen.getAllByText('What actions use')).toHaveLength(3);

      expect(screen.getByText('0 3 * * *')).toBeDefined();
      // An unsigned webhook is said to be one.
      expect(screen.getByTitle('No signature is checked: anyone who knows the address can run it')).toBeDefined();
      expect(screen.getByText('2 pages · 1 folder · 3 actions')).toBeDefined();
      // Until a card is pointed at or selected no arrow is drawn — a large space would draw hundreds; asked for, every one.
      expect(links()).toEqual([]);
      fireEvent.click(screen.getByLabelText(/All arrows at once/));
      // The page runs the action, the page leads to the post, one action writes the kept data and one reads it.
      expect(links().sort()).toEqual(['neutral:normal', 'primary:normal', 'success:normal', 'warning:normal']);

      // Each kind of arrow is left out from the legend.
      fireEvent.click(screen.getByLabelText('Leads to'));
      expect(links().sort()).toEqual(['primary:normal', 'success:normal', 'warning:normal']);
      fireEvent.click(screen.getByLabelText('Leads to'));
      fireEvent.click(screen.getByLabelText(/All arrows at once/));
    });

    it('brings a selected card’s links forward and dims what it has nothing to do with', async () => {
      render(<SpaceMap pages={pages} pageFolders={folders} map={map} />);
      await act(() => Promise.resolve());

      press(screen.getByTitle('/home'), AT.home.x, AT.home.y);
      pointer('pointerup', AT.home.x, AT.home.y);

      // Home runs the action, the action writes the kept data, and Home leads to the post.
      expect(
        links()
          .filter(link => link.endsWith(':highlighted'))
          .sort()
      ).toEqual(['neutral:highlighted', 'primary:highlighted', 'warning:highlighted']);
      const dimmed = (name: string) =>
        screen.getByText(name).closest('[data-tree-canvas-node]')?.getAttribute('data-dimmed') === 'true';
      expect(dimmed('Nightly sweep')).toBe(true);
      expect(dimmed('Subscribe')).toBe(false);
    });

    // Touching what an action reaches lit the actions and never the pages that run them: the chain stopped a step in.
    it('lights a card’s whole chain: a resource, every action that reaches it and every page that runs one', async () => {
      render(<SpaceMap pages={pages} pageFolders={folders} map={map} />);
      await act(() => Promise.resolve());

      fireEvent.pointerDown(screen.getByText('Kept data'), { button: 0 });
      pointer('pointerup', 0, 0);

      expect(
        links()
          .filter(link => link.endsWith(':highlighted'))
          .sort()
      ).toEqual(['primary:highlighted', 'success:highlighted', 'warning:highlighted']);
      const dimmed = (title: string) =>
        screen.getByTitle(title).closest('[data-tree-canvas-node]')?.getAttribute('data-dimmed') === 'true';
      expect(dimmed('/home')).toBe(false);
      // The post is only a step from the home page, not part of what runs: it stays out.
      expect(dimmed('/blog/post')).toBe(true);
    });

    it('takes a layer away with its frames and its links, and opens an action in its editor', async () => {
      const onOpenAction = vi.fn();
      render(<SpaceMap pages={pages} pageFolders={folders} map={map} onOpenAction={onOpenAction} />);
      await act(() => Promise.resolve());

      fireEvent.click(screen.getByLabelText(/All arrows at once/));
      fireEvent.click(screen.getByLabelText(/Actions that run on their own/));
      expect(screen.queryByText('On a schedule')).toBeNull();
      expect(screen.queryByText('Nightly sweep')).toBeNull();
      // The nightly sweep's read of the kept data went with it.
      expect(links()).not.toContain('success:normal');
      fireEvent.click(screen.getByLabelText(/All arrows at once/));
      fireEvent.click(screen.getByLabelText(/Actions that run on their own/));

      fireEvent.doubleClick(screen.getByText('Subscribe'));
      expect(onOpenAction).toHaveBeenCalledWith('subscribe');
    });

    // Pressed round after round, it fitted the first time only: a zoom, a pan or a card brought into view between them
    // left the view where it was.
    it('fits the view every round — kept to a card, back to everything, kept to another — whatever was zoomed between', async () => {
      render(<SpaceMap pages={pages} pageFolders={folders} map={map} />);
      await act(() => Promise.resolve());
      const tree = screen.getByRole('tree');
      const zoomIn = () => {
        fireEvent.keyDown(tree, { key: '+' });
        expect(screen.getByText('120%')).toBeDefined();
      };

      press(screen.getByTitle('/home'), AT.home.x, AT.home.y);
      pointer('pointerup', AT.home.x, AT.home.y);
      for (let round = 0; round < 3; round++) {
        zoomIn();
        fireEvent.click(screen.getByText('Only what it touches'));
        expect(screen.getByText('100%')).toBeDefined();
        zoomIn();
        fireEvent.click(screen.getByText('Show everything'));
        expect(screen.getByText('100%')).toBeDefined();
      }

      // Inside a view kept to one card, another of it is kept alone in its turn — and fitted.
      fireEvent.click(screen.getByText('Only what it touches'));
      fireEvent.pointerDown(screen.getByText('Subscribe'), { button: 0 });
      pointer('pointerup', 0, 0);
      zoomIn();
      fireEvent.click(screen.getByText('Only what it touches'));
      expect(screen.getByText('100%')).toBeDefined();
      expect(screen.queryByTitle('/blog/post')).toBeNull();
    });

    it('says every reference to something the space does not have, and shows the page it is on', async () => {
      render(<SpaceMap pages={pages} pageFolders={folders} map={map} />);
      await act(() => Promise.resolve());

      fireEvent.click(screen.getByText('1 broken reference'));
      fireEvent.click(
        screen.getByText('runs the action “checkout”, which does not exist in the space', { exact: false })
      );

      expect(screen.getByTitle('/blog/post').closest('[data-tree-canvas-node]')?.getAttribute('aria-selected')).toBe(
        'true'
      );
    });

    it('keeps only a card and what it touches, laid out on their own, until everything is asked back', async () => {
      render(<SpaceMap pages={pages} pageFolders={folders} map={map} />);
      await act(() => Promise.resolve());

      press(screen.getByTitle('/home'), AT.home.x, AT.home.y);
      pointer('pointerup', AT.home.x, AT.home.y);
      fireEvent.keyDown(screen.getByRole('tree'), { key: '+' });
      expect(screen.getByText('120%')).toBeDefined();
      fireEvent.click(screen.getByText('Only what it touches'));

      // Home, the action it runs and the page it leads to — with the folder and the frames that hold them.
      expect(screen.getByText('Subscribe')).toBeDefined();
      expect(screen.getByTitle('/blog/post')).toBeDefined();
      expect(screen.queryByText('Nightly sweep')).toBeNull();
      expect(screen.queryByText('Paid')).toBeNull();
      expect(screen.queryByText('On a schedule')).toBeNull();

      // Kept alone, it is fitted in view: the author's zoom is undone.
      expect(screen.getByText('100%')).toBeDefined();

      fireEvent.click(screen.getByText('Show everything'));
      expect(screen.getByText('Nightly sweep')).toBeDefined();
    });
  });
});
