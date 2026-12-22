import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import UsageStart from './UsageStart';

import type { UsageCategory } from '../../helpers/usageIndex';

const openPanel = vi.fn();
const renderStart = (category: UsageCategory) =>
  render(
    <SidebarPanelContext value={{ openPanel }}>
      <UsageStart category={category} />
    </SidebarPanelContext>
  );

const kept = (): unknown => JSON.parse(localStorage.getItem('builder-state') ?? '{}');

describe('UsageStart', () => {
  beforeEach(() => {
    localStorage.clear();
    openPanel.mockClear();
  });

  it('opens the panel that makes the first one, on the part of it that does', async () => {
    renderStart('components');
    fireEvent.click(screen.getByRole('button', { name: 'Go to components' }));

    expect(openPanel).toHaveBeenCalledWith('elements');
    await waitFor(() => expect(kept()).toMatchObject({ elements: { category: 'components' } }));
  });

  it('opens the style variables, where a token is', async () => {
    renderStart('variables');
    fireEvent.click(screen.getByRole('button', { name: 'Go to variables' }));

    expect(openPanel).toHaveBeenCalledWith('variables');
    await waitFor(() => expect(kept()).toMatchObject({ variables: { tab: 'style' } }));
  });

  it('offers nothing for a class: styling an element makes it, whichever it is', () => {
    renderStart('classes');

    expect(screen.queryByRole('button')).toBeNull();
  });
});
