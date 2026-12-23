import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';

import BuilderContextMenu from './BuilderContextMenu';

import type { ComponentProps } from 'react';

vi.mock('@plitzi/plitzi-ui/Popup', () => ({ usePopup: () => ({ popupManager: {} }) }));
vi.mock('@plitzi/plitzi-ui/Toast', () => ({ useToast: () => ({ addToast: vi.fn() }) }));
const select = vi.hoisted(() => vi.fn());
vi.mock('@plitzi/sdk-shared/store', async () => {
  const { useState } = await import('react');
  const hero = { id: 'hero', definition: { type: 'container', label: 'Hero', rootId: 'home', items: [] } };

  return {
    useBuilderStore: (path: unknown) => {
      const [selected, setSelected] = useState<string>();
      if (Array.isArray(path)) {
        const choose = (id: string) => {
          select(id);
          setSelected(id);
        };

        return [[selected, choose]];
      }

      return [path === 'schema.components' ? {} : path === 'schema.pages' ? [] : hero];
    },
    useBuilderStoreGetter: () => [(id: string) => (id === 'hero' ? hero : undefined)]
  };
});
vi.mock('@pmodules/Components/useSaveAsComponent', () => ({ default: () => vi.fn() }));
vi.mock('@pmodules/Sketches/hooks/useExploreInSketch', () => ({ default: () => ({}) }));
vi.mock('../../hooks/useDuplicate', () => ({ default: () => ({ canDuplicate: () => true, duplicate: vi.fn() }) }));
vi.mock('../../hooks/useSaveAsSnippet', () => ({ default: () => vi.fn() }));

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

/** An element drawn in a document of the canvas. */
const drawnIn = (page: Document) => {
  page.body.innerHTML = '<div class="plitzi-component" data-id="hero"></div>';

  return page.querySelector('[data-id="hero"]') ?? page.body;
};

const menu = () => screen.queryByRole('menu', { name: 'Element' });

describe('BuilderContextMenu', () => {
  // On an element not selected it said to select one: the press itself says which.
  it('opens on what is pressed, selecting it, and closes on a click in the canvas', () => {
    const { page } = mount();
    fireEvent.contextMenu(page.body);
    expect(menu()).toBeNull();

    fireEvent.contextMenu(drawnIn(page));
    expect(select).toHaveBeenCalledWith('hero');
    expect(menu()).not.toBeNull();

    fireEvent.click(page.body);
    expect(menu()).toBeNull();
  });

  it('closes when something else takes the focus, as a dialog does', () => {
    const { page } = mount();
    fireEvent.contextMenu(drawnIn(page));
    const field = document.body.appendChild(document.createElement('input'));
    act(() => field.focus());

    expect(menu()).toBeNull();
  });

  it('opens in the document the canvas loads later', () => {
    const { canvas } = mount();
    const loaded = document.body.appendChild(document.createElement('iframe')).contentDocument;
    if (!loaded) {
      throw new Error('The frame has no document');
    }

    Object.defineProperty(canvas, 'contentDocument', { value: loaded, configurable: true });
    fireEvent.load(canvas);

    fireEvent.contextMenu(drawnIn(loaded));
    expect(menu()).not.toBeNull();
  });
});
