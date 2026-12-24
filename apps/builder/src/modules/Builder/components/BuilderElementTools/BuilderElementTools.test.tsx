import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStoreSync } from '@plitzi/sdk-shared/store';

import BuilderElementTools from './BuilderElementTools';

import type { ElementDefinitionSettingsProps } from './ElementDefinitionSettings';
import type { ElementSettingsProps } from './ElementSettings';
import type { Element } from '@plitzi/sdk-shared';
import type { BuilderContextValue } from '@plitzi/sdk-shared/builder/contexts';
import type * as ActiveView from '@pmodules/App/helpers/activeView';
import type { ChangeEvent, ComponentProps } from 'react';

vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({
  useSpaceAccess: () => ({ may: () => true, holding: undefined })
}));
const inSketch = vi.hoisted(() => vi.fn(() => false));
vi.mock('@pmodules/App/helpers/activeView', async original => ({
  ...(await original<typeof ActiveView>()),
  useInSketch: inSketch
}));
vi.mock('@pmodules/Space/components/ElementIssues', () => ({ default: () => null }));
vi.mock('../BuilderBreadcrumb', () => ({ default: () => null }));
vi.mock('./ElementDefinitionSettings', () => ({
  default: ({ definition, onUpdate, onRename }: ElementDefinitionSettingsProps) => (
    <>
      <input
        aria-label="Label"
        value={definition.label}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onUpdate?.('label', e.target.value, true)}
      />
      <button onClick={() => onRename('headline')}>Rename</button>
    </>
  )
}));
vi.mock('./ElementSettings', () => ({
  default: ({ attributes = {}, handleChange }: ElementSettingsProps) => (
    <input
      aria-label="Content"
      value={typeof attributes.content === 'string' ? attributes.content : ''}
      onChange={(e: ChangeEvent<HTMLInputElement>) => handleChange?.('content', e.target.value || undefined)}
    />
  )
}));

const element = (id: string, type: string, attributes: Record<string, unknown>, items: string[] = []): Element => ({
  id,
  attributes,
  definition: { type, label: id, rootId: 'home', items, styleSelectors: { base: '' } }
});

const title = element('title', 'heading', { content: 'Hello', level: 1 }, ['icon']);
const price = element('price', 'text', { content: '$ 25' });

/** Done, and what the store tells its readers after it. */
const settle = (change: () => void) =>
  act(async () => {
    change();
    await Promise.resolve();
  });

type SpaceState = { selected: string; flat: Record<string, Element> };

/** The tools on `title`, the store they read, and every write they made; a write lands in the store, as it does. */
const openTools = (opened = 'title') => {
  let setSpace: (next: (space: SpaceState) => SpaceState) => void = () => undefined;
  const Space = () => {
    const [{ selected, flat }, set] = useState<SpaceState>({ selected: opened, flat: { title, price } });
    setSpace = set;
    useBuilderStoreSync('elementSelected', selected);
    useBuilderStoreSync('schema.flat', flat);

    return null;
  };
  const put = (id: string, value?: Element) =>
    setSpace(({ selected, flat: { [id]: _, ...others } }) => ({
      selected,
      flat: value ? { ...others, [id]: value } : others
    }));
  const builderHandler = vi.fn((event: string, saved: Element) => {
    if (event === 'schemaUpdateElement') {
      put(saved.id, saved);
    }
  });
  const registry = { componentDefinitions: { current: {} } } as unknown as ComponentProps<
    typeof ComponentContext
  >['value'];
  const store = {
    elementSelected: opened,
    displayMode: 'desktop',
    style: { platform: { desktop: {}, tablet: {}, mobile: {} } },
    schema: { flat: { title, price } }
  };
  const tools = render(
    <StoreProvider value={store}>
      <Space />
      <ComponentContext value={registry}>
        <BuilderContext value={{ builderHandler } as unknown as BuilderContextValue}>
          <BuilderElementTools initialTab="settings" />
        </BuilderContext>
      </ComponentContext>
    </StoreProvider>
  );

  return {
    ...tools,
    builderHandler,
    select: (id: string) => settle(() => setSpace(space => ({ ...space, selected: id }))),
    change: (id: string, value?: Element) => settle(() => put(id, value))
  };
};

const type = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const valueOf = (name: string) => screen.getByLabelText<HTMLInputElement>(name).value;
const rest = (ms = 600) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe('BuilderElementTools', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
  });

  afterEach(() => {
    inSketch.mockReturnValue(false);
    vi.useRealTimers();
  });

  it('saves what was typed once, when the typing rests: one step of the history', async () => {
    const { builderHandler } = openTools();

    type('Content', 'Hello w');
    await rest(300);
    type('Content', 'Hello world');
    expect(valueOf('Content')).toBe('Hello world');
    expect(builderHandler).not.toHaveBeenCalled();
    await rest();

    expect(builderHandler.mock.calls).toEqual([
      ['schemaUpdateElement', { ...title, attributes: { content: 'Hello world', level: 1 } }]
    ]);
    expect(valueOf('Content')).toBe('Hello world');
  });

  // Another element selected before the typing rested took the first one's attributes, or its whole definition.
  it('saves an edit to the element it was made on when another is selected at once', async () => {
    const { builderHandler, select } = openTools();

    type('Content', 'Hello world');
    type('Label', 'Headline');
    await select('price');
    expect(valueOf('Content')).toBe('$ 25');
    await rest();

    expect(builderHandler.mock.calls).toEqual([
      [
        'schemaUpdateElement',
        {
          ...title,
          attributes: { content: 'Hello world', level: 1 },
          definition: { ...title.definition, label: 'Headline' }
        }
      ]
    ]);
  });

  it('saves what waits when the tools close', async () => {
    const { builderHandler, unmount } = openTools();

    type('Content', 'Bye');
    unmount();
    await rest();

    expect(builderHandler).toHaveBeenCalledTimes(1);
    expect(builderHandler.mock.calls[0][1].attributes).toEqual({ content: 'Bye', level: 1 });
  });

  it('writes only the keys it changed over what somebody else changed meanwhile, and shows both', async () => {
    const { builderHandler, change } = openTools();

    type('Content', 'Mine');
    await change('title', {
      ...title,
      attributes: { content: 'Hello', level: 3 },
      definition: { ...title.definition, label: 'Theirs' }
    });
    expect(valueOf('Content')).toBe('Mine');
    expect(valueOf('Label')).toBe('Theirs');
    await rest();

    expect(builderHandler.mock.calls[0][1].attributes).toEqual({ content: 'Mine', level: 3 });
    expect(builderHandler.mock.calls[0][1].definition.label).toBe('Theirs');
  });

  it('takes a key out when it is cleared', async () => {
    const { builderHandler } = openTools();

    type('Content', '');
    await rest();

    expect(builderHandler.mock.calls[0][1].attributes).toEqual({ level: 1 });
  });

  it('shows what an undo put back after a save', async () => {
    const { change } = openTools();

    type('Content', 'Hello world');
    await rest();
    await change('title', title);

    expect(valueOf('Content')).toBe('Hello');
  });

  it('saves what waits before a rename, under the name it was typed under', async () => {
    const { builderHandler } = openTools();

    type('Content', 'Hello world');
    fireEvent.click(screen.getByText('Rename'));
    await rest();

    expect(builderHandler.mock.calls.map(([event]) => event)).toEqual(['schemaUpdateElement', 'schemaRenameElement']);
    expect(builderHandler.mock.calls[1]).toEqual(['schemaRenameElement', 'title', 'headline']);
  });

  it('saves nothing of an element removed meanwhile', async () => {
    const { builderHandler, change } = openTools();

    type('Content', 'Hello world');
    await change('title');
    await rest();

    expect(builderHandler).not.toHaveBeenCalled();
  });

  // It said "Nothing selected" beside the sketch's own inspector, open on the layer just picked.
  it('says where a sketch’s own things are changed while one is open', () => {
    inSketch.mockReturnValue(true);
    openTools('nothing');

    expect(screen.getByText('You are in a sketch')).toBeTruthy();
    expect(screen.queryByText('Nothing selected')).toBeNull();
  });
});
