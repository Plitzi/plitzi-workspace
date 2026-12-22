import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ViewPage from '@pmodules/App/components/ViewPage';

import ViewNav from './ViewNav';

const onBack = vi.fn();
const groups = [
  {
    sections: [
      { id: 'skills', label: 'Skills', icon: '', content: <ViewPage title="One skill" onBack={onBack} /> },
      { id: 'actions', label: 'Actions', icon: '', content: <ViewPage title="Every action" /> }
    ]
  }
];

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('ViewNav', () => {
  beforeEach(() => {
    window.localStorage.clear();
    onBack.mockClear();
  });

  it('goes back from a form when the entry of the open section is pressed again', () => {
    render(<ViewNav name="test" title="Test" groups={groups} />);
    press('Skills');
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('opens another section without going back, and a list has nowhere to go back to', () => {
    render(<ViewNav name="test" title="Test" groups={groups} />);
    press('Actions');
    expect(screen.getByRole('heading', { name: 'Every action' })).toBeTruthy();
    press('Actions');
    expect(onBack).not.toHaveBeenCalled();
  });
});
