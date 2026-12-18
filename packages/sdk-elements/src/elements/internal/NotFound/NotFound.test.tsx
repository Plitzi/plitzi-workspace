import { render } from '@testing-library/react';
import { afterEach, describe, it, expect, vi } from 'vitest';

import { StoreProvider } from '@plitzi/nexus/react';

import { NotFound } from './NotFound';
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

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('the element "globe-1" is a "globe"');
    expect(warn.mock.calls[0][0]).toContain('Install the plugin that declares "globe"');
  });
});
