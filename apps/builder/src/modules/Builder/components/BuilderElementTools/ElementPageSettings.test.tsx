import { fireEvent, render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import ElementPageSettings from './ElementPageSettings';

import type { Element } from '@plitzi/sdk-shared';

const definition: Element['definition'] = {
  rootId: 'page1',
  label: 'Hero section',
  type: 'text',
  items: [],
  styleSelectors: { base: '' }
};

describe('ElementPageSettings / waiting for its data', () => {
  const renderDefer = (defined: Partial<Element['definition']>) => {
    const onUpdate = vi.fn();
    const view = render(
      <ElementPageSettings definition={{ ...definition, type: 'apiContainer', ...defined }} onUpdate={onUpdate} />
    );
    const field = view.queryByLabelText('Wait for its data');

    return { onUpdate, select: field instanceof HTMLSelectElement ? field : null, unmount: view.unmount };
  };

  /** Whether the choice is offered, the panel let go after: a test asks it of several definitions. */
  const offered = (defined: Partial<Element['definition']>) => {
    const { select, unmount } = renderDefer(defined);
    unmount();

    return select !== null;
  };

  it('is offered only for an element the page server resolves', () => {
    expect(offered({})).toBe(false);
    expect(offered({ runtime: 'client' })).toBe(false);
    expect(offered({ runtime: 'server' })).toBe(true);
  });

  // Space Issues refuses `defer` off the server (`element-defer`): the choice is where it is undone.
  it('is offered for one deferred while it is not resolved on the server, to undo it', () => {
    const { select } = renderDefer({ runtime: 'client', defer: true });

    expect(select?.value).toBe('true');
  });

  it('reads each of the three ways, and writes each — the default by removing the key', () => {
    const { select, onUpdate } = renderDefer({ runtime: 'server' });
    expect(select?.value).toBe('');

    fireEvent.change(select ?? document.body, { target: { value: 'true' } });
    expect(onUpdate).toHaveBeenLastCalledWith('defer', true, true);
    fireEvent.change(select ?? document.body, { target: { value: 'false' } });
    expect(onUpdate).toHaveBeenLastCalledWith('defer', false, true);
    fireEvent.change(select ?? document.body, { target: { value: '' } });
    expect(onUpdate).toHaveBeenLastCalledWith('defer', undefined, true);
  });
});

describe('ElementPageSettings / load strategy', () => {
  const container: Element['definition'] = { ...definition, type: 'modalContainer' };

  const renderStrategy = (props: { canHoldItems: boolean; definition?: Element['definition'] }) => {
    const onUpdate = vi.fn();
    const view = render(
      <ElementPageSettings
        definition={props.definition ?? container}
        canHoldItems={props.canHoldItems}
        declaredLoadStrategy="lazy"
        onUpdate={onUpdate}
      />
    );

    // By its label: the panel has other selects too (the flag gate's).
    const field = view.queryByLabelText('Load content');

    return { ...view, onUpdate, select: field instanceof HTMLSelectElement ? field : null };
  };

  it('is offered only for a type that holds children', () => {
    const { select } = renderStrategy({ canHoldItems: false, definition });

    expect(select).toBeNull();
  });

  it('is not offered for a page, which is never hidden the way a modal is', () => {
    const { select } = renderStrategy({ canHoldItems: true, definition: { ...definition, type: 'page' } });

    expect(select).toBeNull();
  });

  it('defaults to what the type declares, and says so', () => {
    const { select, getByText } = renderStrategy({ canHoldItems: true });

    expect(select?.value).toBe('');
    expect(getByText('Default — Lazy')).toBeTruthy();
  });

  it('stores a chosen strategy, and removes it when set back to the default', () => {
    const { select, onUpdate } = renderStrategy({ canHoldItems: true });
    expect(select).not.toBeNull();

    fireEvent.change(select ?? document.body, { target: { value: 'visible' } });
    expect(onUpdate).toHaveBeenLastCalledWith('loadStrategy', 'visible', true);

    fireEvent.change(select ?? document.body, { target: { value: '' } });
    expect(onUpdate).toHaveBeenLastCalledWith('loadStrategy', undefined, true);
  });

  describe('feature flag', () => {
    const renderGate = (flagNames: string[], flag?: Element['definition']['flag']) => {
      const onUpdate = vi.fn();
      const { container, queryByText } = render(
        <ElementPageSettings
          definition={{ ...definition, ...(flag ? { flag } : {}) }}
          flagNames={flagNames}
          onUpdate={onUpdate}
        />
      );
      const selects = [...container.querySelectorAll('select')];

      return { onUpdate, queryByText, gate: selects.find(select => select.querySelector('option[value="beta"]')) };
    };

    it('is not offered while the space declares no flag', () => {
      const { gate, queryByText } = renderGate([]);

      expect(gate).toBeUndefined();
      expect(queryByText('None')).toBeNull();
    });

    it('gates the element on a declared flag, and removes the gate', () => {
      const { gate, onUpdate } = renderGate(['beta']);

      fireEvent.change(gate ?? document.body, { target: { value: 'beta' } });
      expect(onUpdate).toHaveBeenLastCalledWith('flag', { name: 'beta', is: true }, true);

      fireEvent.change(gate ?? document.body, { target: { value: '' } });
      expect(onUpdate).toHaveBeenLastCalledWith('flag', undefined, true);
    });

    it('keeps showing a gate on a flag the space no longer declares, and says why it is gone', () => {
      const { queryByText } = renderGate([], { name: 'beta', is: true });

      expect(queryByText('This flag does not exist in the space, so it counts as off.')).not.toBeNull();
    });
  });
});

describe('ElementPageSettings / what it is for', () => {
  it('keeps the technical settings under a heading of their own, and out of a page with none', () => {
    const { getByRole, rerender, container } = render(<ElementPageSettings definition={definition} />);

    expect(getByRole('region', { name: 'On the page' })).toBeTruthy();

    rerender(<ElementPageSettings definition={{ ...definition, type: 'page' }} />);
    expect(container.innerHTML).toBe('');
  });
});
