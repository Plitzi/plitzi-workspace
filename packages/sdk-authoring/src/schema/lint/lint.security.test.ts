import { describe, expect, it } from 'vitest';

import { lintSpace } from './index';
import { addElement, withChange } from './tests/lintFixture';

describe('lintSpace — what a page loads, and how', () => {
  // An https page fetching a file over http: the browser blocks it or upgrades it, and warns in the console either way.
  it('insecure-url', () => {
    const documents = withChange(({ schema, style }) => {
      addElement(schema, { id: 'photo', type: 'image', attributes: { src: 'http://cdn.example.com/photo.webp' } });
      addElement(schema, {
        id: 'sizes',
        type: 'image',
        attributes: { src: '/photo.webp', srcset: '/photo-1x.webp 1x, http://cdn.example.com/photo-2x.webp 2x' }
      });
      // A plugin fetches what its attributes hold, by whatever name it gives them.
      addElement(schema, { id: 'scene', type: 'sunrise', attributes: { mapUrl: 'http://localhost:9000/map.webp' } });
      // Where a link leads, and an address spelled out in words, are not loaded by the page.
      addElement(schema, { id: 'away', type: 'link', attributes: { href: 'http://example.com', content: 'Away' } });
      addElement(schema, { id: 'said', type: 'text', attributes: { content: 'http://example.com' } });
      addElement(schema, { id: 'safe', type: 'image', attributes: { src: 'https://cdn.example.com/photo.webp' } });
      style.platform.desktop.hero = {
        name: 'hero',
        type: 'class',
        cache: '',
        attributes: { base: { default: { 'background-image': 'url("http://cdn.example.com/sky.webp")' } } }
      };
      style.platform.tablet.hero = style.platform.desktop.hero;
      schema.settings.customCss = '.band { background: url(http://cdn.example.com/band.png) no-repeat; }';
      style.fonts = [
        {
          source: 'remote',
          family: 'Brand',
          fallback: 'sans-serif',
          weights: [400],
          styles: ['normal'],
          stylesheet: 'http://fonts.example.com/brand.css'
        }
      ];
    });
    const warned = lintSpace(documents).warnings.filter(issue => issue.code === 'insecure-url');

    expect(warned.map(issue => issue.elementId).filter(Boolean)).toEqual(['photo', 'sizes', 'scene']);
    expect(warned.find(issue => issue.elementId === 'sizes')?.details).toEqual({
      attribute: 'srcset',
      urls: ['http://cdn.example.com/photo-2x.webp']
    });
    const sheet = warned.filter(issue => issue.elementId === undefined).map(issue => issue.message);
    expect(sheet).toHaveLength(3);
    expect(sheet[0]).toContain('The class "hero" loads `http://cdn.example.com/sky.webp`');
    expect(sheet[1]).toContain('`customCss` loads `http://cdn.example.com/band.png`');
    expect(sheet[2]).toContain('The font "Brand" loads `http://fonts.example.com/brand.css`');
  });
});
