import { describe, expect, it } from 'vitest';

import { markedRules } from './hoverStyles';

/** Rules as a stylesheet gives them: jsdom's parser knows neither a layer nor nesting, so what a browser says is written. */
const rule = (cssText: string): CSSRule =>
  ({ cssText, selectorText: cssText.slice(0, cssText.indexOf('{')).trim() }) as unknown as CSSRule;
const group = (prelude: string, cssRules: CSSRule[]): CSSRule =>
  ({ cssText: `${prelude} { ${cssRules.map(each => each.cssText).join(' ')} }`, cssRules }) as unknown as CSSRule;

describe('the rules drawn for a pointer that is no browser’s', () => {
  it('are those that read :hover alone, reading the mark in its place', () => {
    expect(markedRules([rule('.a { color: red; }'), rule('.menu:hover .panel:hover { display: block; }')])).toBe(
      '.menu[data-plitzi-hovered] .panel[data-plitzi-hovered] { display: block; }'
    );
  });

  it('say nothing again of what an element is at rest', () => {
    const nested = {
      cssText: '.button { background: white; &:hover { background: grey; } }',
      selectorText: '.button',
      cssRules: [rule('&:hover { background: grey; }')]
    } as unknown as CSSRule;

    expect(markedRules([nested])).toBe('.button {&[data-plitzi-hovered] { background: grey; }}');
    expect(markedRules([rule('.a, .b:is(:hover, :focus), .c:hover { color: red; }')])).toBe(
      '.b:is([data-plitzi-hovered], :focus), .c[data-plitzi-hovered] { color: red; }'
    );
  });

  it('stay inside what they stand in', () => {
    const inside = group('@media (hover: hover)', [rule('.a { color: red; }'), rule('.a:hover { color: blue; }')]);

    expect(markedRules([inside, group('@layer base', [rule('p { margin: 0; }')])])).toBe(
      '@media (hover: hover) {.a[data-plitzi-hovered] { color: blue; }}'
    );
  });
});
