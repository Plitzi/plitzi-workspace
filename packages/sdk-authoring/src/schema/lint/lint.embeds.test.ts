import { describe, expect, it } from 'vitest';

import { lintSpace } from './index';
import { addElement, withChange } from './tests/lintFixture';

describe('lintSpace — what an embed may use', () => {
  // A frame's `allow` reached the visitor's camera or location in this site's name; a player needs none of it.
  it('embed-allow-unknown', () => {
    const documents = withChange(({ schema }) => {
      addElement(schema, {
        id: 'call',
        type: 'embed',
        attributes: { src: 'https://meet.example.com', title: 'Call', allow: 'camera; microphone; fullscreen' }
      });
      addElement(schema, {
        id: 'player',
        type: 'embed',
        attributes: { src: 'https://v.example.com', title: 'Launch', allow: 'autoplay; encrypted-media' }
      });
    });
    const refused = lintSpace(documents).errors.filter(issue => issue.code === 'embed-allow-unknown');

    expect(refused.map(issue => issue.elementId)).toEqual(['call']);
    expect(refused[0].message).toContain('`camera`, `microphone`');
  });
});
