import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import PictureOfPage from './PictureOfPage';
import { setThumbnail } from '../../studio/thumbnails';

import type { PagePicture } from '../../studio/pagePicture';

const page = (): PagePicture => ({
  kind: 'page',
  head: '<head></head>',
  body: '<body>Hi</body>',
  width: 1000,
  height: 800,
  scroll: { left: 0, top: 0 },
  centred: false,
  tone: 'act'
});

describe('the picture of a page', () => {
  it('is ready once its frame is drawn, and not before', () => {
    const onReady = vi.fn();
    const { container } = render(<PictureOfPage picture={page()} width={96} height={60} onReady={onReady} />);
    expect(onReady).not.toHaveBeenCalled();

    fireEvent.load(container.querySelector('iframe') ?? container);
    expect(onReady).toHaveBeenCalled();
  });

  it('is one image wherever it is small, and the page itself when whole', () => {
    const picture = page();
    setThumbnail(picture, 'data:image/webp,1');
    for (const width of [96, 116, 128]) {
      const { container } = render(<PictureOfPage picture={picture} width={width} height={60} />);
      expect(container.querySelector('img')?.getAttribute('src')).toBe('data:image/webp,1');
      expect(container.querySelector('iframe')).toBeNull();
    }

    const { container } = render(<PictureOfPage whole picture={picture} width={500} height={400} />);
    expect(container.querySelector('iframe')?.getAttribute('srcdoc')).toContain('<body>Hi</body>');
  });
});
