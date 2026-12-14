import { describe, expect, it } from 'vitest';

import { sketchPageDifferences } from './compare';
import { object, page } from './tests/fixtures';

describe('two pages of a sketch told apart', () => {
  it('pairs what both hold, by id, name or words, and says what differs', () => {
    const here = page(
      [
        object('title', { kind: 'heading', text: 'Simple pricing', look: { color: 'ink' } }),
        object('cta', { kind: 'button', text: 'Start', name: 'cta' }),
        object('note', { text: 'Only here' })
      ],
      { tries: { primary: '#0f766e' } }
    );
    const there = page(
      [
        object('title', { kind: 'heading', text: 'Pricing that scales', look: { color: 'primary' } }),
        object('button-2', { kind: 'button', text: 'Start free', name: 'cta' }),
        object('badge', { text: 'Only there' })
      ],
      { id: 'b' }
    );

    expect(sketchPageDifferences(here, there)).toEqual({
      onlyHere: ['text “Only here”'],
      onlyThere: ['text “Only there”'],
      changed: [
        'heading “Simple pricing”: words “Simple pricing” here, “Pricing that scales” there; color "ink" here, "primary" there',
        'cta: words “Start” here, “Start free” there'
      ],
      tries: ['primary: #0f766e here, the space’s there']
    });
  });
});
