import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import TaskTest from './TaskTest';

import type { TaskTestProps } from './TaskTest';
import type { ListedTask } from '../../../../helpers';

const onRun = vi.fn<TaskTestProps['onRun']>();
const TASK: ListedTask = {
  namespace: 'orders',
  action: 'sync',
  title: 'Sync',
  params: { days: { type: 'number', label: 'Days', defaultValue: 7 }, tags: { type: 'list', label: 'Tags' } },
  saved: true
};

const draw = (needsSave = false) => render(<TaskTest task={TASK} needsSave={needsSave} onRun={onRun} />);
const press = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
    await Promise.resolve();
  });
};
const json = () => screen.getByPlaceholderText<HTMLTextAreaElement>('{ }');

beforeEach(() => {
  vi.clearAllMocks();
  onRun.mockResolvedValue(undefined);
});

describe('a task, tried from the panel', () => {
  it('runs with its params as they start, a list as a list', async () => {
    draw();
    await press('Run');
    expect(onRun).toHaveBeenCalledWith('orders.sync', { days: 7, tags: [] });
  });

  it('says it saves first when the code moved on', () => {
    draw(true);
    expect(screen.getByRole('button', { name: 'Save & run' })).toBeTruthy();
  });

  it('carries what is written between the form and JSON, and stays in JSON that cannot be read', async () => {
    draw();
    fireEvent.change(screen.getByLabelText('Days'), { target: { value: '3' } });
    await press('Edit as JSON');
    expect(JSON.parse(json().value)).toEqual({ days: '3', tags: [] });

    fireEvent.change(json(), { target: { value: '[1]' } });
    await press('Edit as form');
    expect(screen.getByRole('alert')).toBeTruthy();
    await press('Run');
    expect(onRun).not.toHaveBeenCalled();

    fireEvent.change(json(), { target: { value: '{ "days": 1 }' } });
    await press('Edit as form');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText<HTMLInputElement>('Days').value).toBe('1');
  });

  it('says why a run could not be, and can run again', async () => {
    onRun.mockRejectedValue(new Error('The save was refused: line 3'));
    draw();
    await press('Run');
    expect(screen.getByRole('alert').textContent).toContain('line 3');

    onRun.mockResolvedValue(undefined);
    await press('Run');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
