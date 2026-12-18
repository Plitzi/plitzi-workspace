import { act, render } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import { NOT_FOUND_SAID_AFTER_MS, NotFound } from './NotFound';
import ElementContext from '../../../Element/ElementContext';
import { elementEntry } from '../../../tests/elementTestUtils';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: true }
  })
}));

describe('NotFound Tests', () => {
  it('Render Component', () => {
    // Whether the page still hydrates is read from the render settings, in the store.
    const { baseElement } = render(
      <StoreProvider value={{ render: { isHydrating: false } }}>
        <ElementContext value={elementEntry('not-found')}>
          <NotFound />
        </ElementContext>
      </StoreProvider>
    );

    expect(baseElement).toBeTruthy();
  });
});

describe('NotFound — what it says', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Drawing nothing on a live page, it said nothing either: an element was simply gone (Meridian's globe in preview).
  it('says which element no component or plugin draws, once for its type', () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const entry = { ...elementEntry('globe-1'), definition: { ...elementEntry('globe-1').definition, type: 'globe' } };
    const draw = () =>
      render(
        <StoreProvider value={{ render: { isHydrating: false } }}>
          <ElementContext value={entry}>
            <NotFound />
          </ElementContext>
        </StoreProvider>
      );

    draw();
    draw();
    act(() => {
      vi.advanceTimersByTime(NOT_FOUND_SAID_AFTER_MS);
    });

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('the element "globe-1" is a "globe"');
    expect(warn.mock.calls[0][0]).toContain('Install the plugin that declares "globe"');
    vi.useRealTimers();
  });

  // A published page draws it for a moment where a plugin of its CDN will be; the plugin then takes its place.
  it('says nothing of an element a plugin comes to draw', () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const entry = { ...elementEntry('soon-1'), definition: { ...elementEntry('soon-1').definition, type: 'soon' } };
    const view = render(
      <StoreProvider value={{ render: { isHydrating: false } }}>
        <ElementContext value={entry}>
          <NotFound />
        </ElementContext>
      </StoreProvider>
    );

    view.unmount();
    act(() => {
      vi.advanceTimersByTime(NOT_FOUND_SAID_AFTER_MS);
    });

    expect(warn).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
