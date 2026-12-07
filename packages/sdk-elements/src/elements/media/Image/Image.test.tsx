import { fireEvent, render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';

import { Image } from './Image';
import ElementContext from '../../../Element/ElementContext';
import { skipHocEntry } from '../../../tests/elementTestUtils';

vi.mock('../../../Element/hocs/withElement', () => ({
  default: (element: unknown) => element
}));

// What the page server published: a test sets it, and `undefined` is a render with no page server.
const published = vi.hoisted((): { endpoint?: string; domains?: readonly string[] } => ({ domains: ['cdn.test'] }));

vi.mock('@plitzi/sdk-shared/store', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/store')>()),
  useCommonStore: (path: string) => [
    path === 'images.endpoint' ? published.endpoint : path === 'images.domains' ? published.domains : undefined
  ]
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

  it('offers another site’s picture at the sizes the page server makes, when it makes them', () => {
    published.endpoint = '/_plitzi/img';
    const { container } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/fox.jpg" alt="A fox" sizes="360px" width={1200} height={800} />
      </ElementContext>
    );
    const image = container.querySelector('img');

    expect(image?.getAttribute('src')).toBe('/_plitzi/img?url=https%3A%2F%2Fcdn.test%2Ffox.jpg&w=1280');
    expect(image?.getAttribute('srcset')).toContain('&w=320 320w');
    expect(image?.getAttribute('sizes')).toBe('360px');
    expect(image?.getAttribute('width')).toBe('1200');
    published.endpoint = undefined;
  });

  /** A vector is the same at any width, and a picture marked `resize: false` is kept as its author sized it. */
  it('keeps a vector and a picture marked not to be resized as they are, with a page server that resizes', () => {
    published.endpoint = '/_plitzi/img';
    const { container, rerender } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/logo.svg" />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/logo.svg');

    rerender(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/fox.jpg" resize={false} />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/fox.jpg');
    expect(container.querySelector('img')?.hasAttribute('srcset')).toBe(false);
    published.endpoint = undefined;
  });

  it('keeps its own src for a picture from a host the endpoint does not take, as another service’s', () => {
    published.endpoint = 'https://img.test/img.webp';
    const { container, rerender } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://uploads.example.org/fox.jpg" />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://uploads.example.org/fox.jpg');
    expect(container.querySelector('img')?.hasAttribute('srcset')).toBe(false);

    rerender(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/fox.jpg" />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      'https://img.test/img.webp?url=https%3A%2F%2Fcdn.test%2Ffox.jpg&w=1280'
    );
    published.endpoint = undefined;
  });

  it('keeps its own src with no page server, and for a picture of the site itself', () => {
    const { container, rerender } = render(
      <ElementContext value={skipHocEntry()}>
        <Image src="https://cdn.test/fox.jpg" />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/fox.jpg');
    expect(container.querySelector('img')?.hasAttribute('srcset')).toBe(false);

    published.endpoint = '/_plitzi/img';
    rerender(
      <ElementContext value={skipHocEntry()}>
        <Image src="/hero.jpg" />
      </ElementContext>
    );

    expect(container.querySelector('img')?.getAttribute('src')).toBe('/hero.jpg');
    published.endpoint = undefined;
  });
});
