// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import MaintenancePanel from './MaintenancePanel';

import type { TSpaceMaintenanceEntry } from '@plitzi/sdk-shared/network';

const OPEN = { since: null, until: null, message: null, by: null };
let entries: TSpaceMaintenanceEntry[] = [];
const refresh = vi.fn(() => Promise.resolve(undefined));
const mutate =
  vi.fn<
    (name: string, variables: Record<string, unknown>, raw: boolean) => Promise<{ result?: unknown; error?: unknown }>
  >();

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate }) }));
vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({
  default: () => ({ data: entries, isLoading: false, mutate: refresh })
}));

afterEach(cleanup);

beforeEach(() => {
  mutate.mockReset();
  refresh.mockClear();
  entries = [
    { environment: 'main', ...OPEN },
    {
      environment: 'production',
      since: '2026-12-05T10:00:00.000Z',
      until: null,
      message: 'Moving the oven',
      by: 'ana'
    }
  ];
});

describe('the publish sheet’s maintenance', () => {
  it('lists each environment: one under maintenance with what it says and who began it, one open', () => {
    render(<MaintenancePanel />);

    const production = screen.getByRole('region', { name: 'Production maintenance' });
    expect(within(production).getByText(/Under maintenance since .* · by ana/)).toBeTruthy();
    expect(within(production).getByText('“Moving the oven”')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Draft maintenance' })).getByText('Open')).toBeTruthy();
  });

  it('puts one under maintenance with what visitors are told, and shows its link this once', async () => {
    mutate.mockResolvedValue({
      result: { environment: 'main', link: 'https://bakery.plitzi.app/?plitzi-maintenance=t0ken', token: 't0ken' }
    });
    render(<MaintenancePanel />);
    const draft = screen.getByRole('region', { name: 'Draft maintenance' });

    fireEvent.change(within(draft).getByLabelText('What visitors are told'), { target: { value: ' Back at noon ' } });
    fireEvent.click(within(draft).getByRole('button', { name: 'Put under maintenance' }));

    await waitFor(() => {
      expect(screen.getByText('https://bakery.plitzi.app/?plitzi-maintenance=t0ken')).toBeTruthy();
    });
    expect(mutate).toHaveBeenCalledWith(
      'SpaceMaintenanceBegin',
      { environment: 'main', message: 'Back at noon' },
      true
    );
    expect(refresh).toHaveBeenCalled();
  });

  it('says the platform’s refusal in its own words', async () => {
    mutate.mockResolvedValue({
      error: new Error('the draft has no maintenance page, so main’s visitors would see none of the space’s own.')
    });
    render(<MaintenancePanel />);

    fireEvent.click(
      within(screen.getByRole('region', { name: 'Draft maintenance' })).getByRole('button', {
        name: 'Put under maintenance'
      })
    );

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('the draft has no maintenance page');
    });
  });

  it('opens one again', async () => {
    mutate.mockResolvedValue({ result: { environment: 'production' } });
    render(<MaintenancePanel />);

    fireEvent.click(
      within(screen.getByRole('region', { name: 'Production maintenance' })).getByRole('button', { name: 'Open again' })
    );

    await waitFor(() => {
      expect(mutate).toHaveBeenCalledWith('SpaceMaintenanceEnd', { environment: 'production' }, true);
    });
  });
});
