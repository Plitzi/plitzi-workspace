import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import DataKeyExport from './DataKeyExport';

const mutate = vi.hoisted(() => vi.fn());

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate }) }));

describe('DataKeyExport — the space’s data key, for its owner', () => {
  it('shows the key only once asked for, with what it opens, and hides it again', async () => {
    mutate.mockResolvedValueOnce({
      success: true,
      result: {
        key: 'c2VjcmV0LWtleQ==',
        algorithm: 'AES-256-GCM',
        opensWith: 'personalSealing(key).open(value)',
        sealedIn: ["its tenants' personal fields (shop-db)"]
      }
    });
    render(<DataKeyExport />);

    expect(screen.queryByText('c2VjcmV0LWtleQ==')).toBeNull();
    fireEvent.click(screen.getByText('Export the data key'));

    await waitFor(() => expect(screen.getByText('c2VjcmV0LWtleQ==')).toBeTruthy());
    expect(mutate).toHaveBeenCalledWith('SpaceExportDataKey', {});
    expect(screen.getByText(/It opens its tenants' personal fields \(shop-db\)/)).toBeTruthy();
    fireEvent.click(screen.getByText('Hide'));
    expect(screen.queryByText('c2VjcmV0LWtleQ==')).toBeNull();
  });

  it('says why the key was not given', async () => {
    mutate.mockResolvedValueOnce({ success: false, error: 'kept by the platform: its key opens nothing' });
    render(<DataKeyExport />);
    fireEvent.click(screen.getByText('Export the data key'));

    await waitFor(() => expect(screen.getByText(/its key opens nothing/)).toBeTruthy());
  });
});
