import { fireEvent, render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { SiteOriginContext } from '@plitzi/sdk-shared/react';

import { Image } from './Image';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({
    settings: { previewMode: true }
  })
}));

describe('Image Tests', () => {
  it('Render Component', () => {
    const { baseElement } = render(
      <ElementContext value={skipHocEntry()}>
        <Image />
      </ElementContext>
    );

    expect(baseElement).toBeTruthy();
  });

  // A run's live card drew the placeholder where its cover was bound to nothing: said on the page, for a check to see.
  it('says on the page that it has nothing to show — not when a source is given', () => {
    const { container } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="" />
        <Image src="https://example.com/cover.jpg" />
      </ElementContext>
    );

    expect([...container.querySelectorAll('img')].map(image => image.hasAttribute('data-plitzi-empty'))).toEqual([
      true,
      false
    ]);
  });

  /** No picture yet — none given, or a binding still waiting on its data — is drawn by the SDK, with no request at all. */
  it('draws its placeholder from the SDK when it has no source, never from the network', () => {
    const { container } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="" />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toMatch(/^data:image\/svg\+xml;base64,/);
  });

  // A card whose record has no photo showed every visitor the builder's grey box.
  it('draws a visitor nothing where no picture was given, and its grey box where one failed', () => {
    const { container } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="" />
        <Image src="https://cdn.test/missing.png" />
      </ElementContext>
    );
    const [empty, broken] = [...container.querySelectorAll('img')];
    fireEvent.error(broken);

    const drawn = (image: HTMLImageElement) => atob(image.src.replace('data:image/svg+xml;base64,', ''));
    expect(drawn(empty)).not.toContain('<rect');
    expect(drawn(broken)).toContain('<rect');
  });

  it('asks the space’s own host for a file its functions serve, drawn on another', () => {
    const { container } = render(
      <SiteOriginContext value="https://pizarra.plitzi.app">
        <ElementContext value={skipHocEntry()}>
          <Image src="/fn/brand/mark.svg" />
        </ElementContext>
      </SiteOriginContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://pizarra.plitzi.app/fn/brand/mark.svg');
  });

  /** The fallback loads, so without the marker a broken image and a working one are the same thing on the page. */
  it('draws the fallback for a source that failed, and says which one', () => {
    const { container, rerender } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/missing.png" />
      </ElementContext>
    );
    const image = container.querySelector('img');
    if (!image) {
      throw new Error('no img rendered');
    }

    expect(image.getAttribute('data-plitzi-failed')).toBeNull();

    fireEvent.error(image);

    expect(image.getAttribute('data-plitzi-failed')).toBe('https://cdn.test/missing.png');
    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml;base64,/);

    rerender(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/found.png" />
      </ElementContext>
    );

    expect(image.getAttribute('data-plitzi-failed')).toBeNull();
    expect(image.getAttribute('src')).toBe('https://cdn.test/found.png');
  });

  it('draws its fallback for a source that is empty or failed, and its own placeholder once that fails too', () => {
    const { container, rerender } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/missing.png" fallbackSrc="https://cdn.test/no-photo.png" />
      </ElementContext>
    );
    const image = container.querySelector('img');
    if (!image) {
      throw new Error('no img rendered');
    }

    fireEvent.error(image);

    expect(image.getAttribute('src')).toBe('https://cdn.test/no-photo.png');
    expect(image.getAttribute('data-plitzi-failed')).toBe('https://cdn.test/missing.png');

    fireEvent.error(image);

    expect(image.getAttribute('src')).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(image.getAttribute('data-plitzi-failed')).toBe('https://cdn.test/missing.png');

    rerender(
      <ElementContext value={skipHocEntry()}>
        <Image src="" fallbackSrc="https://cdn.test/portrait.png" />
      </ElementContext>
    );

    expect(image.getAttribute('src')).toBe('https://cdn.test/portrait.png');
  });

  it('sees a picture that failed before the page hydrated, whose error nobody heard', () => {
    // As the browser has it: loaded as far as it will, and nothing to draw.
    const complete = vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    const { container } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/gone.png" fallbackSrc="https://cdn.test/no-photo.png" />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('data-plitzi-failed')).toBe('https://cdn.test/gone.png');
    complete.mockRestore();
    width.mockRestore();
  });

  it('draws its picture from its own src, keeping the room its width and height say', () => {
    const { container } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/fox.jpg" alt="A fox" width={1200} height={800} />
      </ElementContext>
    );
    const image = container.querySelector('img');

    expect(image?.getAttribute('src')).toBe('https://cdn.test/fox.jpg');
    expect(image?.hasAttribute('srcset')).toBe(false);
    expect(image?.getAttribute('width')).toBe('1200');
    expect(image?.getAttribute('height')).toBe('800');
  });
});
