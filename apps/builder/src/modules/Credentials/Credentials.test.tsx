import Provider from '@plitzi/plitzi-ui/Provider';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import Credentials from './Credentials';
import uiTheme from '../../uiTheme';

import type { SpaceCredential } from '@plitzi/sdk-shared';

const { write, reread, confirm } = vi.hoisted(() => ({ write: vi.fn(), reread: vi.fn(), confirm: vi.fn() }));

vi.mock('@pmodules/Network/hooks/useGraphQL', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({ default: () => ({ mutate: write }) }));
vi.mock('@plitzi/sdk-style/builder', () => ({ useConfirm: () => confirm }));

const credential = (identifier: string, extra: Partial<SpaceCredential> = {}): SpaceCredential => ({
  identifier,
  name: identifier,
  provider: 'custom',
  inUse: false,
  usedIn: [],
  createdAt: 1,
  updatedAt: 1,
  ...extra
});

const renderWith = (data: SpaceCredential[] | undefined, error?: Error) => {
  vi.mocked(useGraphQL).mockReturnValue({ data, error, isLoading: false, mutate: reread });

  return render(
    <Provider components={uiTheme}>
      <Credentials />
    </Provider>
  );
};

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  vi.clearAllMocks();
  write.mockResolvedValue({ success: true });
  confirm.mockResolvedValue(true);
});

describe('Credentials', () => {
  // It said there were none: whoever read it made again, under another name, a secret the space already had.
  it('says the credentials could not be read, never that there are none', () => {
    renderWith(undefined, new Error('The database did not answer.'));

    expect(screen.getByText(/could not be read: The database did not answer\./)).toBeTruthy();
    expect(screen.queryByText('No credentials yet')).toBeNull();
    expect(screen.queryByRole('button', { name: /New credential/ })).toBeNull();
  });

  it('keeps a new one by its kind and its values, and goes back to the list', async () => {
    renderWith([]);
    fireEvent.click(screen.getByRole('button', { name: /New credential/ }));
    fireEvent.click(screen.getByRole('button', { name: /API, CMS or secret/ }));
    type('Name', 'Strapi token');
    type('Value of token', 's3cret');
    fireEvent.click(screen.getByRole('button', { name: 'Add credential' }));

    await waitFor(() =>
      expect(write).toHaveBeenCalledWith('SpaceAddCredential', {
        name: 'Strapi token',
        provider: 'custom',
        data: { token: 's3cret' }
      })
    );
    await waitFor(() => expect(screen.getByText('No credentials yet')).toBeTruthy());
    expect(reread).toHaveBeenCalled();
  });

  it('keeps the form open, with what was typed, when the server refuses it', async () => {
    write.mockResolvedValue({ success: false, error: 'The plan includes 3 credentials.' });
    renderWith([credential('strapi', { name: 'Strapi', provider: 'custom' })]);
    fireEvent.click(screen.getByTitle('Replace its values'));
    type('Name', 'Strapi, new token');
    type('Value of token', 's3cret');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(write).toHaveBeenCalled());
    expect(screen.getByLabelText<HTMLInputElement>('Name').value).toBe('Strapi, new token');
    expect(reread).not.toHaveBeenCalled();
  });

  // Two values of one name are one, and one with no name is none: kept, a secret typed here was gone without a word.
  it('refuses two values of one name, and one with none, saying which', async () => {
    renderWith([]);
    fireEvent.click(screen.getByRole('button', { name: /New credential/ }));
    fireEvent.click(screen.getByRole('button', { name: /API, CMS or secret/ }));
    type('Name', 'Strapi');
    type('Value of token', 'one');
    fireEvent.click(screen.getByRole('button', { name: /Add another value/ }));
    type('Value', 'two');
    fireEvent.click(screen.getByRole('button', { name: 'Add credential' }));
    expect(await screen.findByText('One of its values has no name')).toBeTruthy();

    fireEvent.change(screen.getAllByLabelText('Name of the value')[1], { target: { value: 'token' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add credential' }));
    expect(await screen.findByText('Another value is named token')).toBeTruthy();
    expect(write).not.toHaveBeenCalled();

    fireEvent.change(screen.getAllByLabelText('Name of the value')[1], { target: { value: 'space' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add credential' }));
    await waitFor(() =>
      expect(write).toHaveBeenCalledWith(
        'SpaceAddCredential',
        expect.objectContaining({ data: { token: 'one', space: 'two' } })
      )
    );
  });

  it('deletes one only once it is confirmed, and offers no deletion of one in use', async () => {
    confirm.mockResolvedValueOnce(false);
    renderWith([
      credential('old'),
      credential('cdn', { inUse: true, usedIn: [{ usedFrom: 'connector', name: 'blog' }] })
    ]);
    const bins = screen.getAllByTitle('Delete');
    expect(bins).toHaveLength(1);
    expect(screen.getByTitle(/Remove it from connector:blog first/)).toBeTruthy();

    fireEvent.click(bins[0]);
    await waitFor(() => expect(confirm).toHaveBeenCalledTimes(1));
    expect(write).not.toHaveBeenCalled();

    fireEvent.click(bins[0]);
    await waitFor(() => expect(write).toHaveBeenCalledWith('SpaceRemoveCredential', { identifier: 'old' }));
  });
});
