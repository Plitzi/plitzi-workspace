import { ModalProvider } from '@plitzi/plitzi-ui/Modal';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import useConfirm from './useConfirm';

const answered = vi.fn();

const Ask = () => {
  const confirm = useConfirm();
  const handleClick = () =>
    void confirm({ title: 'Remove “hero”?', body: 'It is not used.', action: 'Remove' }).then(answered);

  return <button onClick={handleClick}>Ask</button>;
};

const ask = () => {
  answered.mockClear();
  render(
    <ModalProvider>
      <Ask />
    </ModalProvider>
  );
  fireEvent.click(screen.getByText('Ask'));
};

describe('useConfirm', () => {
  it('names what is asked about, and is confirmed by its verb', async () => {
    ask();
    expect(screen.getByRole('dialog', { name: 'Remove “hero”?' })).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(answered).toHaveBeenCalledWith(true));
  });

  it('answers no when it is cancelled', async () => {
    ask();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(answered).toHaveBeenCalledWith(false));
  });
});
