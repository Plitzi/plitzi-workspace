import { ModalProvider, useModal } from '@plitzi/plitzi-ui/Modal';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import confirmFooter from './confirmFooter';

const answered = vi.fn();

const Ask = () => {
  const { showDialog } = useModal();
  const handleClick = () =>
    void showDialog('Remove hero?', 'It is not used.', confirmFooter('Remove', 'hero')).then(answered);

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

describe('confirmFooter', () => {
  it('confirms by its verb, with the value asked about', async () => {
    ask();
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(answered).toHaveBeenCalledWith('hero'));
  });

  it('answers nothing when it is cancelled', async () => {
    ask();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(answered).toHaveBeenCalledWith(undefined));
  });
});
