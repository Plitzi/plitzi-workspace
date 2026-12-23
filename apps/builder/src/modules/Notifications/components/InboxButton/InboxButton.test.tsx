import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import InboxButton from './InboxButton';

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => {
    const answer = () => Promise.resolve({ success: true });

    return { webId: 1, mutate: answer, query: answer, place: { environment: 'main' } };
  }
}));

describe('the inbox', () => {
  it.each<[string, () => void]>([
    ['Escape', () => fireEvent.keyDown(document.body, { key: 'Escape' })],
    ['a press outside it', () => fireEvent.pointerDown(document.body)],
    ['a press in the canvas', () => fireEvent.blur(window)]
  ])('closes on %s', (_what, leave) => {
    render(<InboxButton />);
    const bell = screen.getByRole('button', { name: 'Inbox' });
    fireEvent.click(bell);
    expect(screen.getByRole('region', { name: 'Inbox' })).toBeTruthy();
    fireEvent.pointerDown(screen.getByText('For you'));
    expect(bell.getAttribute('aria-expanded')).toBe('true');

    leave();

    expect(screen.queryByRole('region', { name: 'Inbox' })).toBeNull();
  });
});
