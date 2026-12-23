import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider, useStoreById } from '@plitzi/nexus/react';
import { ComponentContext } from '@plitzi/sdk-shared/elements';

import useInternalItems, { useItemsSources } from './useInternalItems';

import type { StoreApi } from '@plitzi/nexus';
import type { CommonState, ComponentContextValue, Element } from '@plitzi/sdk-shared';

vi.mock('../helpers/pluginSelector', async importOriginal => ({
  ...(await importOriginal<typeof import('../helpers/pluginSelector')>()),
  default: ({ key, type }: { key?: string; type: string }) => <div key={key} data-plugin={type} />
}));

const text: Element = {
  id: 'a',
  attributes: {},
  definition: { rootId: 'root', label: 'a', type: 'text', styleSelectors: { base: 'a' } }
};
const host: Element['definition'] = { ...text.definition, type: 'container', items: ['a'] };
const registries = { components: { current: {} }, componentDefinitions: { current: {} } } as ComponentContextValue;

const drawnInTheBuilder = () => {
  let store: StoreApi<CommonState> | undefined;
  const Host = () => {
    store = useStoreById<CommonState>();

    return (
      <>
        {useInternalItems({
          ...useItemsSources(),
          id: 'host',
          definition: host,
          previewMode: false,
          children: undefined
        })}
      </>
    );
  };
  const { container } = render(
    <StoreProvider value={{ schema: { flat: { a: text } }, runtime: { sources: { flags: { sale: false } } } }}>
      <ComponentContext value={registries}>
        <Host />
      </ComponentContext>
    </StoreProvider>
  );
  const gate = (flag: Element['definition']['flag']) =>
    act(() => store?.setState('schema.flat.a', { ...text, definition: { ...text.definition, flag } }));

  return { gate, count: () => container.querySelectorAll('[data-plugin]').length };
};

describe('an item put under a flag while the space is edited', () => {
  // The panel said it was "not shown, not even on the canvas", and it stayed there until the builder was opened again.
  it('leaves the canvas as the flag is off, and is back as it is taken out', () => {
    const { gate, count } = drawnInTheBuilder();
    expect(count()).toBe(1);

    gate({ name: 'sale', is: true });
    expect(count()).toBe(0);

    gate({ name: 'sale', is: false });
    expect(count()).toBe(1);

    gate({ name: 'sale', is: true });
    gate(undefined);
    expect(count()).toBe(1);
  });
});
