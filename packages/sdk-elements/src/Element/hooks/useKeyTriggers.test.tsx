import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import useKeyTriggers from './useKeyTriggers';

import type { ElementInteraction, InteractionsManagerApi } from '@plitzi/sdk-shared';

let drawnIn: Window | null = window;

vi.mock('@plitzi/sdk-shared/hooks', () => ({ usePlitzi: () => ({ utils: { getWindow: () => drawnIn } }) }));

const onKey = (keys: string): Record<string, ElementInteraction> => ({
  key: {
    id: 'key',
    title: 'On Key',
    type: 'trigger',
    action: 'onKey',
    params: { keys },
    preview: {},
    elementId: 'el1',
    beforeNode: '',
    afterNode: '',
    flowId: 'key',
    enabled: true
  }
});

const fired = vi.fn<(id: string, action: string, payload: unknown) => Promise<void>>();
// The hook calls one method of the manager.
const manager = { interactionTrigger: fired } as unknown as InteractionsManagerApi;

const mount = (keys: string) => {
  const interactions = onKey(keys);

  return renderHook(() => useKeyTriggers({ id: 'el1', interactions, previewMode: true, interactionsManager: manager }));
};

const press = (target: EventTarget, key: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('useKeyTriggers', () => {
  beforeEach(() => {
    drawnIn = window;
    fired.mockReset();
    fired.mockResolvedValue(undefined);
  });

  afterEach(() => document.body.replaceChildren());

  it('hears its shortcut once on the page it is drawn in, until it is gone', () => {
    const { unmount } = mount('x');
    press(document.body, 'x');
    expect(fired).toHaveBeenCalledTimes(1);
    expect(fired).toHaveBeenCalledWith('el1', 'onKey', { key: 'x', shortcuts: ['x'] });

    unmount();
    press(document.body, 'x');
    expect(fired).toHaveBeenCalledTimes(1);
  });

  // On the builder's canvas a press on the page went to the frame's window, and no shortcut was heard.
  it('hears it in the frame the page is drawn in, and leaves a field there its typing', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    drawnIn = frame.contentWindow;
    const page = frame.contentDocument;
    const field = page?.createElement('input');
    if (!page || !field) {
      throw new Error('The frame has no document.');
    }

    page.body.append(field);
    const { unmount } = mount('x');
    press(page.body, 'x');
    expect(fired).toHaveBeenCalledTimes(1);

    press(field, 'x');
    expect(fired).toHaveBeenCalledTimes(1);

    unmount();
    press(page.body, 'x');
    expect(fired).toHaveBeenCalledTimes(1);
  });
});
