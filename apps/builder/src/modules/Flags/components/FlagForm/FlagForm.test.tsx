import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import FlagForm from './FlagForm';

const drawn = (takenNames: string[] = []) => {
  const onSubmit = vi.fn();
  render(<FlagForm isNewRecord takenNames={takenNames} fields={{}} onSubmit={onSubmit} onClose={vi.fn()} />);

  return onSubmit;
};

const named = (name: string) => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
};

describe('a new feature flag', () => {
  it('is named in a person’s words, and says how it will be written', async () => {
    const onSubmit = drawn();
    named('Rebajas de enero');

    expect(screen.getByText('rebajasDeEnero')).toBeTruthy();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('rebajasDeEnero', { value: false, rules: [] }));
  });

  it('refuses words that make the name of another', async () => {
    const onSubmit = drawn(['rebajasDeEnero']);
    named('Rebajas de enero');

    await screen.findByText('A flag with this name already exists');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
