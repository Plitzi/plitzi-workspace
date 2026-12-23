import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import DataSourceBinding from './DataSourceBinding';

import type * as DataSource from '@plitzi/sdk-elements/dataSource';
import type { Element, ElementBinding } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-elements/dataSource', async original => ({
  ...(await original<typeof DataSource>()),
  getSourcesByElementId: () => ({
    variables: {
      meta: {
        source: 'variables',
        name: 'Variables',
        fields: [
          { path: 'price', name: 'Price' },
          { path: 'name', name: 'Name' }
        ]
      }
    }
  })
}));

const element: Element = {
  id: 'price',
  attributes: { content: '', title: '' },
  definition: { type: 'text', label: 'Price', rootId: 'home', items: [], styleSelectors: { base: '' } }
};

const priceOff: ElementBinding = {
  id: 'attributes-1',
  source: 'variables.price',
  to: 'content',
  transformers: [],
  enabled: false
};
const name: ElementBinding = { id: 'attributes-2', source: 'variables.name', to: 'title', transformers: [] };

const openEditor = (attributes: ElementBinding[]) => {
  const onChange = vi.fn<(bindings: Element['definition']['bindings']) => void>();
  render(
    <StoreProvider value={{ schema: { flat: { price: element } }, sources: {} }}>
      <DataSourceBinding id="price" element={element} bindings={{ attributes }} onChange={onChange} />
    </StoreProvider>
  );

  return onChange;
};

const settle = () => act(() => new Promise(resolve => setTimeout(resolve, 30)));

const edit = async (index: number) => {
  fireEvent.click(screen.getAllByRole('button', { name: /^Edit / })[index]);
  await settle();
};

/** Through the form's steps, each left as it opened, to the last, which sums the binding up. */
const toPreview = async () => {
  for (const step of ['Next', 'Next', 'Skip', 'Next']) {
    fireEvent.click(screen.getByRole('button', { name: step }));
    await settle();
  }
};

const saveIt = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await settle();
};

describe('DataSourceBinding', () => {
  it('keeps a binding turned off as it is edited', async () => {
    const onChange = openEditor([priceOff]);

    await edit(0);
    await toPreview();
    await saveIt();

    expect(onChange.mock.calls).toEqual([[{ attributes: [priceOff] }]]);
  });

  // The form kept the first one's values under the second one's name on the list, and saved the first.
  it('edits the binding pressed last when another one was open', async () => {
    const onChange = openEditor([priceOff, name]);

    await edit(0);
    await edit(0);
    await toPreview();
    expect(screen.getByText('variables.name')).toBeTruthy();
    await saveIt();

    expect(onChange.mock.calls).toEqual([[{ attributes: [priceOff, name] }]]);
  });
});
