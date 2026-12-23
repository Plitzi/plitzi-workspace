import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import PageForm from './PageForm';

describe('PageForm', () => {
  afterEach(cleanup);

  it('asks a name and an address, the second made from the first, and says what its button does', async () => {
    const onSubmit = vi.fn();
    render(<PageForm pageFolders={[]} onSubmit={onSubmit} />);

    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'About us' } });
    await waitFor(() => expect(screen.getByLabelText<HTMLInputElement>('Address').value).toBe('about-us'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create page' }));
      await Promise.resolve();
    });

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(undefined, expect.objectContaining({ name: 'About us', slug: 'about-us' }))
    );
  });

  it('starts blank, or as a copy of a page the space has', async () => {
    const onSubmit = vi.fn();
    render(<PageForm pages={[{ id: 'home', name: 'Home' }]} onSubmit={onSubmit} />);

    const startFrom = screen.getByLabelText<HTMLSelectElement>('Start from');
    expect(startFrom.value).toBe('');
    fireEvent.change(startFrom, { target: { value: 'home' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Create page' }));
      await Promise.resolve();
    });

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(undefined, expect.objectContaining({ from: 'home' })));
  });
});
