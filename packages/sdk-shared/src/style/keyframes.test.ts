import { describe, expect, it } from 'vitest';

import { handWrittenKeyframes, withoutHandWrittenKeyframes } from './keyframes';

// A space whose keyframes were written as CSS — the demo's twenty-one — had none of them in the editor nor in a class's
// animations to pick.
describe('keyframes written by hand in a space’s CSS', () => {
  const css = [
    '@keyframes aurelle-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }',
    '.x { color: red }',
    "@keyframes rl-bloom {\n  0%,100% { opacity: 0; transform: scale(.9) }\n  50% { opacity: 1; background: url('a;b.png') }\n}",
    '@keyframes odd { from { @media (x) {} } }'
  ].join('\n\n');

  it('are read as their frames where they can be, and left as written where they cannot', () => {
    const [marquee, bloom, odd] = handWrittenKeyframes(css);

    expect(marquee).toMatchObject({
      name: 'aurelle-marquee',
      frames: { from: { transform: 'translateX(0)' }, to: { transform: 'translateX(-50%)' } }
    });
    expect(bloom.frames).toEqual({
      '0%, 100%': { opacity: '0', transform: 'scale(.9)' },
      '50%': { opacity: '1', background: "url('a;b.png')" }
    });
    expect(odd).toMatchObject({ name: 'odd', frames: undefined });
  });

  it('are taken out of it by name, what is around them kept', () => {
    expect(withoutHandWrittenKeyframes(css, 'rl-bloom')).not.toContain('rl-bloom');
    expect(withoutHandWrittenKeyframes(css, 'aurelle-marquee').startsWith('.x { color: red }')).toBe(true);
  });
});
