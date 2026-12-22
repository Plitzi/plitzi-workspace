import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ComponentContext } from '@plitzi/sdk-shared/elements';

import Elements from './Elements';

import type { ComponentProps } from 'react';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: () => [{ card: {} }] }));
// What a category holds is what is checked here, not how a tile or a component is drawn.
vi.mock('./Element', () => ({
  default: ({ component }: { component: { definition: { label: string } } }) => <div>{component.definition.label}</div>
}));
vi.mock('@pmodules/Components', () => ({ default: () => <div>The components</div> }));
vi.mock('@pmodules/DesignSystem', () => ({ LockNotice: () => null }));

const definition = (type: string, category: string) => ({
  definition: { type, label: type, styleSelectors: { base: '' } },
  market: { category }
});

const context = {
  componentDefinitions: {
    current: {
      Heading: definition('Heading', 'basic'),
      Grid: definition('Grid', 'structure'),
      Ticket: definition('Ticket', 'Tickets')
    }
  }
} as unknown as ComponentProps<typeof ComponentContext>['value'];

const renderPanel = () =>
  render(
    <ComponentContext value={context}>
      <Elements />
    </ComponentContext>
  );

const menu = () => screen.getByRole<HTMLSelectElement>('combobox', { name: 'Category' });

describe('Elements', () => {
  beforeEach(() => localStorage.clear());

  it('starts with everything there is, each category under its name, and the space’s components', () => {
    renderPanel();

    expect(screen.getAllByRole('region').map(each => each.getAttribute('aria-label'))).toEqual([
      'Basic',
      'Structure',
      'Tickets'
    ]);
    expect(screen.getByText('The components')).toBeTruthy();
    expect([...menu().options].map(option => option.text)).toEqual([
      'All elements · 3',
      'Basic · 1',
      'Structure · 1',
      'Tickets · 1',
      'Components · 1'
    ]);
  });

  it('shows the one category chosen in its menu, a plugin’s too', async () => {
    renderPanel();
    fireEvent.change(menu(), { target: { value: 'Tickets' } });

    await waitFor(() => expect(screen.queryByText('Heading')).toBeNull());
    expect(screen.getByText('Ticket')).toBeTruthy();
    expect(screen.queryByText('The components')).toBeNull();
  });

  it('goes back to everything when the category kept is gone with its plugin', () => {
    localStorage.setItem('builder-state', JSON.stringify({ elements: { category: 'Gone' } }));
    renderPanel();

    expect(menu().value).toBe('all');
    expect(screen.getByText('Heading')).toBeTruthy();
  });
});
