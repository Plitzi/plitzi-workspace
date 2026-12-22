import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';

import BuilderContextMenu from './BuilderContextMenu';

import type { ComponentProps } from 'react';

vi.mock('@plitzi/plitzi-ui/Popup', () => ({ usePopup: () => ({ popupManager: {} }) }));
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast: vi.fn() }) }));
vi.mock('@plitzi/sdk-shared/store', () => ({
  useBuilderStore: (path: unknown) => [Array.isArray(path) ? [undefined, vi.fn()] : undefined],
  useBuilderStoreGetter: () => [vi.fn()]
}));
vi.mock('@pmodules/Components/useSaveAsComponent', () => ({ default: () => vi.fn() }));
vi.mock('@pmodules/Sketches/hooks/useExploreInSketch', () => ({ default: () => ({}) }));
vi.mock('../../hooks/useDuplicate', () => ({ default: () => ({}) }));
vi.mock('../../hooks/useSaveAsSnippet', () => ({ default: () => vi.fn() }));

const NOTHING_SELECTED = 'Select an element to see what you can do with it.';

const mount = () => {
  const frame = createRef<HTMLIFrameElement>();
  render(
    <BuilderContext
      value={
        { builderElementPermissions: () => ({}), builderHandler: vi.fn() } as unknown as ComponentProps<
          typeof BuilderContext
        >['value']
      }
    >
      <iframe ref={frame} title="canvas" />
      <BuilderContextMenu frame={frame} />
    </BuilderContext>
  );
  const canvas = frame.current;
  if (!canvas?.contentDocument) {
    throw new Error('The frame has no document');
  }

  return { canvas, page: canvas.contentDocument };
};

describe('BuilderContextMenu', () => {
  it('opens on a right click in the canvas, and closes on a click there', () => {
    const { page } = mount();
    expect(screen.queryByText(NOTHING_SELECTED)).toBeNull();

    fireEvent.contextMenu(page.body);
    expect(screen.getByText(NOTHING_SELECTED)).toBeTruthy();

    fireEvent.click(page.body);
    expect(screen.queryByText(NOTHING_SELECTED)).toBeNull();
  });

  it('opens in the document the canvas loads later', () => {
    const { canvas } = mount();
    const loaded = document.body.appendChild(document.createElement('iframe')).contentDocument;
    if (!loaded) {
      throw new Error('The frame has no document');
    }

    Object.defineProperty(canvas, 'contentDocument', { value: loaded, configurable: true });
    fireEvent.load(canvas);

    fireEvent.contextMenu(loaded.body);
    expect(screen.getByText(NOTHING_SELECTED)).toBeTruthy();
  });
});
