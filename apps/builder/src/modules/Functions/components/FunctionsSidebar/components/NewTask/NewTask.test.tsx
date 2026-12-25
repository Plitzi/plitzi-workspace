import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import NewTask from './NewTask';

const onCreate = vi.fn();
const onCancel = vi.fn();
const draw = () =>
  render(<NewTask namespace="orders" taken={['orders.sync']} onCreate={onCreate} onCancel={onCancel} />);
const write = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const create = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Create task' });

beforeEach(() => vi.clearAllMocks());

describe('a new task', () => {
  it('is made on Enter, titled by its action when nobody titled it', () => {
    draw();
    write('Action', 'feed-week');
    expect(screen.getByText('A step called orders.feed-week')).toBeTruthy();
    fireEvent.keyDown(screen.getByLabelText('Action'), { key: 'Enter' });

    expect(onCreate).toHaveBeenCalledExactlyOnceWith({ namespace: 'orders', action: 'feed-week', title: 'Feed week' });
  });

  // Written again, the code had two tasks of one name, and only the save said so.
  it('is never made with the name of one there is', () => {
    draw();
    write('Action', 'sync');
    expect(screen.getByText('There is already a task called orders.sync')).toBeTruthy();
    expect(create().disabled).toBe(true);
    fireEvent.keyDown(screen.getByLabelText('Action'), { key: 'Enter' });
    expect(onCreate).not.toHaveBeenCalled();
  });

  it('says what a name takes, and leaves on Escape', () => {
    draw();
    write('Action', 'Sync Week');
    expect(screen.getByText(/Lowercase words and dashes/)).toBeTruthy();
    expect(create().disabled).toBe(true);

    fireEvent.keyDown(screen.getByLabelText('Action'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
