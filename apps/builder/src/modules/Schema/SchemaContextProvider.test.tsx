import { act, render, waitFor } from '@testing-library/react';
import { use } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { EventBridgeContext, EventBridgeContextProvider } from '@plitzi/sdk-event-bridge';
import { stepSchema } from '@plitzi/sdk-shared/history';
import { schemaToWire } from '@plitzi/sdk-shared/network';
import { NetworkContext, NetworkInternalContext } from '@plitzi/sdk-shared/network/react';
import { EMPTY_SCHEMA } from '@plitzi/sdk-shared/schema';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';
import QueueContextProvider from '@pmodules/Queue/QueueContextProvider';
import StyleContextProvider from '@pmodules/Style/StyleContextProvider';
import UndoableContext from '@pmodules/Undoable/UndoableContext';
import UndoableContextProducer from '@pmodules/Undoable/UndoableContextProducer';

import SchemaContextProvider from './SchemaContextProvider';

import type { EventBridge } from '@plitzi/sdk-event-bridge';
import type { Element, PageFolder, Schema, SnippetStyle, Style } from '@plitzi/sdk-shared';
import type { ChangeEntry } from '@plitzi/sdk-shared/history';
import type { UndoableContextValue } from '@pmodules/Undoable/UndoableContext';
import type { ComponentProps } from 'react';

const { addToast, working } = vi.hoisted(() => ({ addToast: vi.fn(), working: { branch: '' } }));
vi.mock('@pmodules/Branches/useWorkingBranch', () => ({ default: () => working.branch || undefined }));
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({
  useSpaceAccess: () => ({ may: () => true, access: undefined })
}));
vi.mock('./hooks/useReplayedDispatch', () => ({
  default: (dispatchSchema: unknown) => ({ dispatchSchema, playAgentChange: () => undefined })
}));

const select = vi.fn();

type Listener = (data: unknown) => void;
type Write = { by: string; mutation: string };

/** The platform: it stores what each builder sends, names what it adds, and tells every OTHER builder of it. */
const platform = () => {
  const listeners = new Map<string, Map<string, Listener>>();
  const writes: Write[] = [];
  let stored = schema;
  let refusing = false;
  const tell = (from: string, event: string, data: unknown) =>
    [...listeners].filter(([builder]) => builder !== from).forEach(([, heard]) => heard.get(event)?.(data));

  const mutate = (by: string) => (mutation: string, variables: { name?: string; slug?: string } | Element) => {
    writes.push({ by, mutation });
    if (refusing) {
      refusing = false;

      return Promise.resolve({ success: false, error: 'Refused' });
    }

    const id = `added-${String(writes.length)}`;
    if (mutation === 'SpaceAddPageFolder' && 'slug' in variables) {
      const pageFolder: PageFolder = { id, name: variables.name ?? '', slug: variables.slug ?? '' };
      queueMicrotask(() => tell(by, 'SPACE_ADD_PAGE_FOLDER', { pageFolder }));

      return Promise.resolve({ success: true, result: pageFolder });
    }

    if (mutation === 'SpaceAddPage') {
      const page = pageOf(id);
      const initialItems = 'from' in variables ? [{ ...pageOf(`${id}-hero`) }] : undefined;
      queueMicrotask(() => tell(by, 'SPACE_ADD_PAGE', { page, initialItems }));

      return Promise.resolve({ success: true, result: { ...page, initialItems } });
    }

    // An element is told as it was sent, and a whole document as the platform then holds it.
    if (mutation === 'SpaceUpdateElement' && 'element' in variables) {
      const { element } = variables as { element: Element };
      stored = { ...stored, flat: { ...stored.flat, [element.id]: element } };
      queueMicrotask(() => tell(by, 'SPACE_UPDATE_ELEMENT', { element }));
    }

    if (mutation === 'SpaceUpdateSchema' && 'entries' in variables) {
      stored = stepSchema(stored, (variables as { entries: ChangeEntry[] }).entries);
      queueMicrotask(() => tell(by, 'SPACE_UPDATED', { schema: schemaToWire(stored) }));
    }

    return Promise.resolve({ success: true });
  };

  return { listeners, writes, mutate, stored: () => stored, tell, refuseNext: () => (refusing = true) };
};

const pageOf = (id: string): Element => ({
  id,
  attributes: { name: id, slug: id },
  definition: { type: 'page', label: id, rootId: id, items: [], styleSelectors: { base: '' } }
});

const schema: Schema = { ...EMPTY_SCHEMA.schema, flat: { home: pageOf('home') }, pages: ['home'] };

type Builder = {
  emit: (event: Parameters<EventBridge['emit']>[1], ...data: unknown[]) => Promise<void>;
  schema: () => Schema;
  style: () => Style;
  history: () => UndoableContextValue;
};

const openBuilder = (name: string, { listeners, mutate }: ReturnType<typeof platform>): Builder => {
  const heard = new Map<string, Listener>();
  listeners.set(name, heard);
  const seen: { bridge?: EventBridge; history?: UndoableContextValue; schema?: () => Schema; style?: () => Style } = {};
  const Probe = () => {
    seen.bridge = use(EventBridgeContext).eventBridge;
    seen.history = use(UndoableContext);
    [seen.schema, seen.style] = useBuilderStoreGetter(['schema', 'style']);

    return null;
  };
  const network = {
    mutate: mutate(name),
    query: vi.fn(),
    subscriptionManager: {
      subscribe: (event: string, listener: Listener) => heard.set(event, listener),
      unsubscribe: () => undefined
    }
  } as unknown as ComponentProps<typeof NetworkContext>['value'];
  render(
    <StoreProvider value={{ setSelected: select }}>
      <NetworkContext value={network}>
        <NetworkInternalContext value={{ schema, style: EMPTY_STYLE_SCHEMA, plugins: {} }}>
          <QueueContextProvider>
            <UndoableContextProducer>
              <EventBridgeContextProvider debugMode={false}>
                <SchemaContextProvider>
                  <StyleContextProvider>
                    <Probe />
                  </StyleContextProvider>
                </SchemaContextProvider>
              </EventBridgeContextProvider>
            </UndoableContextProducer>
          </QueueContextProvider>
        </NetworkInternalContext>
      </NetworkContext>
    </StoreProvider>
  );
  const ready = <T,>(value: T | undefined): T => {
    if (value === undefined) {
      throw new Error('The builder has not been drawn');
    }

    return value;
  };

  return {
    emit: (event, ...data) =>
      act(async () => {
        await ready(seen.bridge).emit('main', event, ...data);
        await new Promise(resolve => setTimeout(resolve, 20));
      }),
    schema: () => ready(seen.schema)(),
    style: () => ready(seen.style)(),
    history: () => ready(seen.history)
  };
};

let space = platform();

beforeEach(() => {
  space = platform();
});

describe('two builders on one space', () => {
  // Each asked the server for the folder it had just heard of: a new one every time, told to the other, without end.
  it('adds a folder once, in both', async () => {
    const [ana, luis] = [openBuilder('ana', space), openBuilder('luis', space)];

    await ana.emit('schemaAddPageFolder', { name: 'Blog', slug: 'blog' });

    expect(space.writes).toEqual([{ by: 'ana', mutation: 'SpaceAddPageFolder' }]);
    expect(luis.schema().pageFolders).toEqual([{ id: 'added-1', name: 'Blog', slug: 'blog' }]);
    expect(ana.schema().pageFolders).toEqual(luis.schema().pageFolders);
  });

  // The other builder's request was refused — a page's event carries no `name` of its own — and it never listed it.
  it('adds a page once, in both', async () => {
    const [ana, luis] = [openBuilder('ana', space), openBuilder('luis', space)];

    await ana.emit('schemaAddPage', { name: 'About', slug: 'about' });

    expect(space.writes).toEqual([{ by: 'ana', mutation: 'SpaceAddPage' }]);
    expect(luis.schema().pages).toEqual(['home', 'added-1']);
    expect(luis.schema().flat['added-1']).toEqual(ana.schema().flat['added-1']);
  });

  it('adds a page made as a copy with what it holds, in both', async () => {
    const [ana, luis] = [openBuilder('ana', space), openBuilder('luis', space)];

    await ana.emit('schemaAddPage', { name: 'About', slug: 'about', from: 'home' });

    expect(luis.schema().pages).toEqual(['home', 'added-1']);
    expect(Object.keys(luis.schema().flat)).toEqual(['home', 'added-1', 'added-1-hero']);
    expect(luis.schema().flat).toEqual(ana.schema().flat);
    expect(ana.schema().flat['added-1']).not.toHaveProperty('initialItems');
  });
});

describe('moving a page', () => {
  const at = (slug: string) => ({ ...pageOf('home'), attributes: { name: 'home', slug } });

  it('keeps its old address leading to it, in every builder, and says so', async () => {
    const [ana, luis] = [openBuilder('ana', space), openBuilder('luis', space)];

    await ana.emit('schemaUpdateElement', at('start'));

    expect(ana.schema().settings.redirects).toEqual([{ from: '/home', to: 'home' }]);
    await waitFor(() =>
      expect(space.writes.map(({ mutation }) => mutation)).toEqual(['SpaceUpdateElement', 'SpaceUpdateSettings'])
    );
    // The one who hears of it adds none of their own: theirs arrives with the change.
    await waitFor(() => expect(luis.schema().flat.home.attributes.slug).toBe('start'));
    expect(space.writes.every(({ by }) => by === 'ana')).toBe(true);
    const { props } = addToast.mock.calls.at(-1)?.[0] as { props: { from: string[]; to: string } };
    expect(props).toMatchObject({ from: ['/home'], to: '/start' });
  });

  it('takes the redirect back with the move, in one undo', async () => {
    const ana = openBuilder('ana', space);
    await ana.emit('schemaUpdateElement', at('start'));

    await act(async () => {
      ana.history().undoableUndo();
      await new Promise(resolve => setTimeout(resolve, 20));
    });

    expect(ana.schema().flat.home.attributes.slug).toBe('home');
    expect(ana.schema().settings.redirects ?? []).toEqual([]);
  });

  it('leaves none for whoever wants none, and none once the page is back', async () => {
    const ana = openBuilder('ana', space);
    await ana.emit('schemaUpdateElement', at('start'));
    const { props } = addToast.mock.calls.at(-1)?.[0] as { props: { onRemove: () => void } };
    act(props.onRemove);
    expect(ana.schema().settings.redirects).toBeUndefined();

    await ana.emit('schemaUpdateElement', at('begin'));
    expect(ana.schema().settings.redirects).toEqual([{ from: '/start', to: 'home' }]);
    await ana.emit('schemaUpdateElement', at('start'));
    expect(ana.schema().settings.redirects).toEqual([{ from: '/begin', to: 'home' }]);
  });

  it('keeps none on a branch, and says its merge will', async () => {
    working.branch = 'new-prices';
    const ana = openBuilder('ana', space);
    await ana.emit('schemaUpdateElement', at('start'));
    working.branch = '';

    expect(ana.schema().flat.home.attributes.slug).toBe('start');
    expect(ana.schema().settings.redirects).toBeUndefined();
    expect(addToast.mock.calls.at(-1)?.[0]).toMatch(/^When you merge this branch, \/home will redirect to \/start/);
  });

  it('adds none as anything else of a page changes', async () => {
    const ana = openBuilder('ana', space);
    await ana.emit('schemaUpdateElement', { ...at('home'), attributes: { name: 'Start', slug: 'home' } });

    await waitFor(() => expect(space.writes.map(({ mutation }) => mutation)).toEqual(['SpaceUpdateElement']));
    expect(ana.schema().settings.redirects).toBeUndefined();
  });
});

describe('undoing while somebody else works on the space', () => {
  const write = (name: string) => ({ ...pageOf('home'), attributes: { name, slug: 'home' } });
  const linked = (from: Element, slug: string) => ({ ...from, attributes: { ...from.attributes, slug } });

  it('takes back only what this person did, there and on the platform', async () => {
    const [ana, luis] = [openBuilder('ana', space), openBuilder('luis', space)];
    await ana.emit('schemaUpdateElement', write('Ana'));
    await waitFor(() => expect(luis.schema().flat.home.attributes.name).toBe('Ana'));
    await luis.emit('schemaUpdateElement', linked(luis.schema().flat.home, 'start'));
    await waitFor(() => expect(ana.schema().flat.home.attributes.slug).toBe('start'));

    expect(ana.history().canUndo).toBe(true);
    act(() => ana.history().undoableUndo());

    expect(ana.schema().flat.home.attributes).toEqual({ name: 'home', slug: 'start' });
    await waitFor(() => expect(space.stored().flat.home.attributes).toEqual({ name: 'home', slug: 'start' }));
    await waitFor(() => expect(luis.schema().flat.home.attributes).toEqual({ name: 'home', slug: 'start' }));

    act(() => ana.history().undoableRedo());
    expect(ana.schema().flat.home.attributes).toEqual({ name: 'Ana', slug: 'start' });
  });

  it('leaves what somebody else changed over it, and says so', async () => {
    const [ana, luis] = [openBuilder('ana', space), openBuilder('luis', space)];
    await ana.emit('schemaUpdateElement', write('Ana'));
    await waitFor(() => expect(luis.schema().flat.home.attributes.name).toBe('Ana'));
    await luis.emit('schemaUpdateElement', write('Luis'));
    await waitFor(() => expect(ana.schema().flat.home.attributes.name).toBe('Luis'));

    act(() => ana.history().undoableUndo());

    expect(ana.schema().flat.home.attributes.name).toBe('Luis');
    expect(addToast).toHaveBeenLastCalledWith(expect.stringContaining('Someone changed “home”'), expect.anything());
    expect(ana.history()).toMatchObject({ canUndo: false, canRedo: false });
  });

  // Their document had left the server before this edit reached it: the canvas lost it, though it was saved next.
  it('keeps what was just made here when a whole document arrives', async () => {
    const ana = openBuilder('ana', space);
    const theirs = { ...schema, flat: { home: linked(pageOf('home'), 'start') } };

    await act(async () => {
      void ana.emit('schemaUpdateElement', write('Ana'));
      await new Promise(resolve => setTimeout(resolve, 5));
      space.tell('luis', 'SPACE_UPDATED', { schema: schemaToWire(theirs) });
      await new Promise(resolve => setTimeout(resolve, 5));
    });

    expect(ana.schema().flat.home.attributes).toEqual({ name: 'Ana', slug: 'start' });
  });
});

describe('an edit the platform refuses', () => {
  it('goes off the canvas and out of the history, and the ones before it stay', async () => {
    const ana = openBuilder('ana', space);
    await ana.emit('schemaUpdateElement', { ...pageOf('home'), attributes: { name: 'Menu', slug: 'home' } });
    await waitFor(() => expect(space.stored().flat.home.attributes.name).toBe('Menu'));

    space.refuseNext();
    await ana.emit('schemaUpdateElement', { ...pageOf('home'), attributes: { name: 'No', slug: 'home' } });
    await waitFor(() => expect(ana.schema().flat.home.attributes.name).toBe('Menu'));

    act(() => ana.history().undoableUndo());
    expect(ana.schema().flat.home.attributes.name).toBe('home');
    expect(ana.history().canUndo).toBe(false);
  });
});

describe('a snippet with a style of its own', () => {
  const style: SnippetStyle = {
    platform: {
      desktop: {
        card: {
          name: 'card',
          type: 'class',
          attributes: { base: { default: { color: 'red' } } },
          cache: '.card{color:red;}'
        }
      },
      tablet: {},
      mobile: {}
    }
  };
  const card: Element = {
    id: 'card',
    attributes: {},
    definition: { type: 'container', label: 'Card', rootId: 'home', items: [], styleSelectors: { base: 'card' } }
  };

  // Its classes were put on as another person's change, which ended the history: neither it nor anything before it
  // could be undone.
  it('is undone whole, its elements and its classes, with what was before it kept', async () => {
    const ana = openBuilder('ana', space);
    await ana.emit('schemaAddVariable', { name: 'tone', type: 'text', value: 'warm' });

    await ana.emit('schemaAddSnippet', 'home', card, 'inside', {}, style);
    expect(ana.schema().flat).toHaveProperty('card');
    expect(ana.style().platform.desktop).toHaveProperty('card');

    act(() => ana.history().undoableUndo());
    expect(ana.schema().flat).not.toHaveProperty('card');
    expect(ana.style().platform.desktop).not.toHaveProperty('card');

    act(() => ana.history().undoableUndo());
    expect(ana.schema().variables).toEqual([]);
    expect(ana.history().canUndo).toBe(false);
  });

  it('is saved in one write, its classes with it', async () => {
    const ana = openBuilder('ana', space);

    await ana.emit('schemaAddSnippet', 'home', card, 'inside', {}, style);

    await waitFor(() => expect(space.writes).toEqual([{ by: 'ana', mutation: 'SpaceAddSnippet' }]));
  });
});

describe('duplicating an element', () => {
  it('puts the copy right after the original, named on its own with the same styles, and one undo takes it back', async () => {
    const builder = openBuilder('ana', platform());
    const add = (id: string) =>
      builder.emit('schemaAddElement', 'home', {
        id,
        attributes: {},
        definition: { type: 'text', label: id, rootId: 'home', styleSelectors: { base: 'title' } }
      });
    await act(async () => {
      await add('first');
      await add('last');
    });
    await act(() => builder.emit('schemaCloneElement', 'first'));

    expect(builder.schema().flat.home.definition.items).toEqual(['first', 'first-2', 'last']);
    expect(select).toHaveBeenLastCalledWith('first-2', undefined, true);
    expect(builder.schema().flat['first-2'].definition).toMatchObject({
      parentId: 'home',
      styleSelectors: { base: 'title' }
    });

    act(() => builder.history().undoableUndo());

    expect(builder.schema().flat.home.definition.items).toEqual(['first', 'last']);
    expect(builder.schema().flat).not.toHaveProperty('first-2');
  });
});
