import { describe, expect, it } from 'vitest';

import { handWrittenKeyframes, keyframesNamesIn, withoutHandWrittenKeyframes } from './keyframes';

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

  // A custom property was refused as a property, and the website's spotlight stayed out of the editor.
  it('read a custom property in its own case, and any other in lower case', () => {
    const [spot] = handWrittenKeyframes('@keyframes lp-spot { 0% { --lpSpotX: 18%; OPACITY: 0 } }');

    expect(spot.frames).toEqual({ '0%': { '--lpSpotX': '18%', opacity: '0' } });
  });

  // One commented out was offered to play, and one with an apostrophe in a comment was never found.
  it('are read past the comments, a commented-out one being none', () => {
    const commented = [
      "/* don't */",
      '/* @keyframes old { to { left: 0 } } */',
      "@keyframes spin { /* it's a turn */ to { transform: rotate(360deg) } /* } */ }",
      `.x { background: url(//cdn.example.com/*.png); content: "/*" }`,
      '@keyframes fade { to { opacity: 0 } }',
      '/* never closed @keyframes lost { to { left: 0 } }'
    ].join('\n');

    expect(keyframesNamesIn(commented)).toEqual(['spin', 'fade']);
    expect(handWrittenKeyframes(commented).map(({ name, frames }) => [name, frames])).toEqual([
      ['spin', { to: { transform: 'rotate(360deg)' } }],
      ['fade', { to: { opacity: '0' } }]
    ]);
    const [spin] = handWrittenKeyframes(commented);
    expect(commented.slice(spin.start, spin.end)).toMatch(/^@keyframes spin \{[^]*\/\* \} \*\/ \}$/);
    expect(withoutHandWrittenKeyframes(commented, 'spin')).toContain('/* @keyframes old { to { left: 0 } } */');
  });

  it('are taken out of it by name, what is around them kept', () => {
    expect(withoutHandWrittenKeyframes(css, 'rl-bloom')).not.toContain('rl-bloom');
    expect(withoutHandWrittenKeyframes(css, 'aurelle-marquee').startsWith('.x { color: red }')).toBe(true);
  });
});
