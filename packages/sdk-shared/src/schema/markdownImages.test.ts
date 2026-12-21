import { describe, expect, it } from 'vitest';

import { markdownImages } from './markdownImages';

describe('markdownImages', () => {
  it('reads every picture with its words, a title and angle brackets aside', () => {
    expect(
      markdownImages(
        [
          '# Café Lumen',
          '![The counter in the morning](https://images.example.com/counter.jpg)',
          'Two in a line: ![](/a.png) and ![ Beans ](</b.png> "Roasted")',
          '![Logo](/logo.svg "The café")'
        ].join('\n')
      )
    ).toEqual([
      { alt: 'The counter in the morning', src: 'https://images.example.com/counter.jpg' },
      { alt: '', src: '/a.png' },
      { alt: 'Beans', src: '/b.png' },
      { alt: 'Logo', src: '/logo.svg' }
    ]);
  });

  it('reads none in code, fenced or inline, where a picture is text', () => {
    expect(
      markdownImages(['```md', '![](/in-a-fence.png)', '```', 'Write `![](/inline.png)` for one.'].join('\n'))
    ).toEqual([]);
  });
});
