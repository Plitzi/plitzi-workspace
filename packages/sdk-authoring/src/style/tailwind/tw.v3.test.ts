import { describe, expect, it } from 'vitest';

import { createTw, tw } from './tw';

const tw3 = createTw({ version: 3 });

describe('tw: Tailwind v3', () => {
  it('names the v4 class for a v3 name v4 gave up, and the way to read a v3 page', () => {
    expect(() => tw('bg-gradient-to-r from-orange-500 to-pink-500')).toThrow(
      /"bg-gradient-to-r" is not a Tailwind v4 class\. It is Tailwind v3's name: v4 writes `bg-linear-to-r`\. A page written in v3 reads as written with `createTw\(\{ version: 3 \}\)`/
    );
    expect(() => tw('flex-grow')).toThrow(/v4 writes `grow`/);
    expect(() => tw('bg-black bg-opacity-50')).toThrow(/v4 writes the opacity on the colour: `bg-black\/50`/);
  });

  it('reads a v3 page as written: renamed classes as their v4 names', () => {
    expect(tw3('bg-gradient-to-r from-orange-500 to-pink-500')).toEqual(
      tw('bg-linear-to-r from-orange-500 to-pink-500')
    );
    expect(tw3('flex-grow flex-shrink-0 overflow-ellipsis')).toEqual(tw('grow shrink-0 text-ellipsis'));
    expect(tw3('md:bg-gradient-to-b hover:flex-grow')).toEqual(tw('md:bg-linear-to-b hover:grow'));
  });

  it('reads the names v4 moved a step down a scale as v3 meant them', () => {
    expect(tw3('shadow-sm')).toEqual(tw('shadow-xs'));
    expect(tw3('rounded-sm rounded-t-sm')).toEqual(tw('rounded-xs rounded-t-xs'));
    expect(tw3('blur-sm backdrop-blur-sm drop-shadow-sm')).toEqual(tw('blur-xs backdrop-blur-xs drop-shadow-xs'));
    expect(tw3('ring')).toEqual(tw('ring-3'));
    expect(tw3('outline-none')).toEqual(tw('outline-hidden'));
    // The same names on a v4 page are v4's.
    expect(tw('shadow-sm')).not.toEqual(tw('shadow-xs'));
  });

  it('refuses v3’s separate opacity classes, saying how v4 writes them', () => {
    expect(() => tw3('text-white text-opacity-75')).toThrow(
      /"text-opacity-75": v4 writes the opacity on the colour: `text-black\/75`/
    );
  });

  it('draws a v3 border gray-200 where no colour is given, and the colour given where one is', () => {
    expect(tw3('border').css).toMatchObject({ 'border-top-color': '#e5e7eb', 'border-left-color': '#e5e7eb' });
    expect(tw3('border-b').css).toMatchObject({ 'border-bottom-color': '#e5e7eb' });
    expect(tw3('border-b').css).not.toHaveProperty('border-top-color');
    expect(tw3('border-0')).toEqual(tw('border-0'));
    expect(tw3('border border-red-500')).toEqual(tw('border border-red-500'));
    // A colour at one width is the border's at every width: no gray under it.
    expect(tw3('md:border border-red-500')).toEqual(tw('md:border border-red-500'));
    expect(tw('border').css).not.toHaveProperty('border-top-color');
  });

  // Drawn over every breakpoint at once, a colour at one width left the others the text's; drawn in each layer alone, a
  // wider border on hover went gray over the element's own colour.
  it('draws it at the widths with no colour, and in a state only where the element has none either', () => {
    expect(tw3('border-2 md:border-red-500').css).toMatchObject({
      desktop: tw('border-red-500').css,
      mobile: { 'border-top-color': '#e5e7eb' }
    });
    expect(tw3('border border-indigo-500 hover:border-2')).toEqual(tw('border border-indigo-500 hover:border-2'));
    expect(tw3('border border-indigo-500 group-hover/card:border-2')).toEqual(
      tw('border border-indigo-500 group-hover/card:border-2')
    );
    expect(tw3('hover:border').states?.hover).toMatchObject({ 'border-top-color': '#e5e7eb' });
    // Coloured from `md:` up alone, a border drawn on hover has the reset's colour below it.
    expect(tw3('md:border-indigo-500 hover:border').states?.hover).toMatchObject({
      mobile: { 'border-top-color': '#e5e7eb' }
    });
  });

  it('keeps every v4 name it does not rename', () => {
    expect(tw3('flex items-center gap-2 px-5 py-2 rounded-full bg-slate-950/90 hover:scale-105')).toEqual(
      tw('flex items-center gap-2 px-5 py-2 rounded-full bg-slate-950/90 hover:scale-105')
    );
  });
});
