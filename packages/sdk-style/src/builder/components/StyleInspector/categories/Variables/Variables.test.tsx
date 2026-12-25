import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';

import Variables from './Variables';
import StyleInspectorContext from '../../StyleInspectorContext';

import type { StyleInspectorContextValue } from '../../StyleInspectorContext';
import type { BuilderContextValue } from '@plitzi/sdk-shared/builder/contexts';

const { addToast } = vi.hoisted(() => ({ addToast: vi.fn() }));

vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast }) }));
vi.mock('../../../useConfirm', () => ({ default: () => vi.fn() }));

const builderHandler = vi.fn();

const draw = () =>
  render(
    // Each context reduced to what the category reads of it.
    <BuilderContext value={{ builderHandler } as unknown as BuilderContextValue}>
      <StyleInspectorContext
        value={
          {
            displayMode: 'desktop',
            getValues: () => [],
            selector: { name: 'card', variables: { spacing: { gutter: '8px' } } }
          } as unknown as StyleInspectorContextValue
        }
      >
        <Variables isCollapsed={false} />
      </StyleInspectorContext>
    </BuilderContext>
  );

const add = (name: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'New variable' }));
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'spacing' } });
  fireEvent.change(screen.getByPlaceholderText('Name'), { target: { value: name } });
  fireEvent.change(screen.getByPlaceholderText('Value'), { target: { value: '16px' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('a class’s own variables', () => {
  // The list was told how to add one and nothing offered it: a class had no variable but those written in code.
  it('takes a new one', async () => {
    draw();
    add('gap');

    await waitFor(() =>
      expect(builderHandler).toHaveBeenCalledWith(
        'styleAddSelectorVariable',
        'desktop',
        'card',
        'spacing',
        'gap',
        '16px'
      )
    );
    await waitFor(() => expect(screen.queryByPlaceholderText('Name')).toBeNull());
  });

  it('keeps the form of one whose name the class has', async () => {
    draw();
    add('gutter');

    await waitFor(() => expect(addToast).toHaveBeenCalled());
    expect(screen.getByPlaceholderText<HTMLInputElement>('Name').value).toBe('gutter');
    expect(builderHandler).not.toHaveBeenCalled();
  });
});
