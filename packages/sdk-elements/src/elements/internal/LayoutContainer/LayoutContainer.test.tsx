import { render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';

import { LayoutContainer } from './LayoutContainer';
import { MASK_ATTRIBUTE, MASK_PROPERTIES } from './mask';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

import type { RefObject } from 'react';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

const plitzi = vi.hoisted(() => ({ previewMode: true }));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: plitzi.previewMode }
  })
}));

describe('LayoutContainer Tests', () => {
  it('Render Component', () => {
    const { baseElement } = render(
      <ElementContext value={skipHocEntry()}>
        <LayoutContainer />
      </ElementContext>
    );

    expect(baseElement).toBeTruthy();
  });

  // The mask is drawn once measured, as bands around the page's hole: a clip-path with a hole kept the size the shell was
  // first drawn at, and what the page added below it stayed dimmed — but for the band a hover repainted.
  describe('the mask over the shell, in the builder', () => {
    afterEach(() => {
      plitzi.previewMode = true;
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('is marked to be drawn only with its hole already set, and unmarked when it goes', () => {
      plitzi.previewMode = false;
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        }
      );
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        return this.id === 'header'
          ? new DOMRect(0, 0, 800, 70)
          : this.id === 'body'
            ? new DOMRect(0, 70, 800, 500)
            : new DOMRect(0, 0, 800, 600);
      });
      // Where the hole's top was as the shell was marked: the moment the builder starts drawing the mask.
      const topWhenMarked: string[] = [];
      const setAttribute = vi.spyOn(HTMLElement.prototype, 'setAttribute');
      setAttribute.mockImplementation(function (this: HTMLElement, name: string, value: string) {
        if (name === MASK_ATTRIBUTE) {
          topWhenMarked.push(this.style.getPropertyValue(MASK_PROPERTIES.top));
        }

        Element.prototype.setAttribute.call(this, name, value);
      });

      const ref = createRef<HTMLElement>();
      const { container, unmount } = render(
        <ElementContext
          value={{ ...skipHocEntry('shell'), plitziElementLayout: { slots: [], rootId: 'shell', type: 'layout' } }}
        >
          <LayoutContainer ref={ref as RefObject<HTMLElement>}>
            <header id="header" data-plitzi-el="header" />
            <div id="body" className="plitzi-component--layout-body" />
          </LayoutContainer>
        </ElementContext>
      );
      const layout = container.querySelector<HTMLElement>('.plitzi-component__layout-container');

      expect(layout?.hasAttribute(MASK_ATTRIBUTE)).toBe(true);
      expect(topWhenMarked.length).toBeGreaterThan(0);
      expect(topWhenMarked.every(top => top === '70px')).toBe(true);

      unmount();
      expect(layout?.hasAttribute(MASK_ATTRIBUTE)).toBe(false);
    });

    it('is not marked where the page is drawn as it is, outside the builder', () => {
      const ref = createRef<HTMLElement>();
      const { container } = render(
        <ElementContext
          value={{ ...skipHocEntry('shell'), plitziElementLayout: { slots: [], rootId: 'shell', type: 'layout' } }}
        >
          <LayoutContainer ref={ref as RefObject<HTMLElement>}>
            <div className="plitzi-component--layout-body" />
          </LayoutContainer>
        </ElementContext>
      );

      expect(container.querySelector(`[${MASK_ATTRIBUTE}]`)).toBeNull();
    });
  });
});
