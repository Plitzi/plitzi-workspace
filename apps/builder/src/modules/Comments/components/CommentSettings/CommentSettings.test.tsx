import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CommentSettings from './CommentSettings';
import WithComments from '../../tests/WithComments';

import type { CommentsContextValue } from '../../CommentsContext';

const draw = (value: Partial<CommentsContextValue>) =>
  render(
    <WithComments value={value}>
      <CommentSettings />
    </WithComments>
  );
const pick = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('how the comments show and are kept', () => {
  it('changes the reader’s own pins, and how long the space keeps what is done', () => {
    const [setPinsMode, setPinsQuiet, setDeleteAfter] = [vi.fn(), vi.fn(), vi.fn()];
    draw({ setPinsMode, setPinsQuiet, setDeleteAfter });
    pick('Pins on the canvas', 'off');
    pick('Hide when untouched for', 'never');
    pick('Delete done threads after', '7');

    expect(setPinsMode).toHaveBeenCalledWith('off');
    expect(setPinsQuiet).toHaveBeenCalledWith('never');
    expect(setDeleteAfter).toHaveBeenCalledWith(7);
  });

  it('leaves the space’s own to who moderates it, on a plan that writes', () => {
    draw({ canModerate: false, pinsMode: 'off' });
    expect(screen.queryByLabelText('Delete done threads after')).toBeNull();
    // With no pins there is nothing to hide.
    expect(screen.getByLabelText<HTMLSelectElement>('Hide when untouched for').disabled).toBe(true);
  });
});
