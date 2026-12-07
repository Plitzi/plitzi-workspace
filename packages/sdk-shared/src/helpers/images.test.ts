import { describe, expect, it } from 'vitest';

import {
  IMAGE_PATH,
  imageSrcSet,
  imageUrl,
  isAllowedImageHost,
  isImageWidth,
  isRemoteImage,
  isResizableImage
} from './images';

describe('images', () => {
  it('addresses a remote picture at one of the widths the server makes', () => {
    expect(imageUrl(IMAGE_PATH, 'https://cdn.example.com/a b.jpg', 640)).toBe(
      '/_plitzi/img?url=https%3A%2F%2Fcdn.example.com%2Fa%20b.jpg&w=640'
    );
    expect(imageSrcSet(IMAGE_PATH, 'https://x.test/p.png').split(', ')).toHaveLength(8);
    expect(isImageWidth(640)).toBe(true);
    expect(isImageWidth(641)).toBe(false);
  });

  it('resizes only what another site serves', () => {
    expect(isRemoteImage('https://x.test/p.png')).toBe(true);
    expect(isRemoteImage('/hero.jpg')).toBe(false);
    expect(isRemoteImage('data:image/png;base64,AA')).toBe(false);
  });

  it('takes pictures only from the hosts it is given', () => {
    expect(isAllowedImageHost(['images.example.com'], 'images.example.com')).toBe(true);
    expect(isAllowedImageHost(['images.example.com'], 'IMAGES.example.com.')).toBe(true);
    expect(isAllowedImageHost(['*.example.com'], 'a.b.example.com')).toBe(true);
    expect(isAllowedImageHost(['*.example.com'], 'example.com')).toBe(false);
    expect(isAllowedImageHost(['*.example.com'], 'badexample.com')).toBe(false);
    expect(isAllowedImageHost(['images.example.com'], 'images.example.com.evil.test')).toBe(false);
  });

  it('sends to the endpoint only another site’s picture from a host it takes, never a vector', () => {
    const domains = ['images.example.com'];

    expect(isResizableImage('https://images.example.com/a.jpg?w=1600', domains)).toBe(true);
    expect(isResizableImage('https://avatars.example.org/a.jpg', domains)).toBe(false);
    expect(isResizableImage('https://images.example.com/logo.svg', domains)).toBe(false);
    expect(isResizableImage('/hero.jpg', domains)).toBe(false);
    expect(isResizableImage('https://images.example.com/a.jpg', [])).toBe(false);
  });
});
