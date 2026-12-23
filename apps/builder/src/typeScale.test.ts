import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const filesOf = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
    .map(file => join(folder, file));

/** Counts on a badge, an avatar's initials, a button that holds an icon alone: no words, in a disc of their size. */
const BADGES = ['WriterMark.tsx', 'RailButton.tsx', 'PreviewPanel.tsx', 'InboxButton.tsx', 'AddStep.tsx'];

/** An icon's own tag may be any size: what is held is words. */
const wordsOf = (source: string) => source.replace(/<i\b[^>]*>/g, '').replace(/^.*\bfa-[\w-]+.*$/gm, '');

describe("the builder's type", () => {
  it('draws no words under 11 px', () => {
    const small = filesOf(join(import.meta.dirname, 'modules'))
      .filter(file => !BADGES.some(badge => file.endsWith(badge)))
      .filter(file => /text-\[(?:[1-9]|10)px\]/.test(wordsOf(readFileSync(file, 'utf8'))))
      .map(file => file.split('/modules/')[1]);

    expect(small).toEqual([]);
  });

  it('writes words in colours that read on light and on dark', () => {
    const faint = filesOf(join(import.meta.dirname, 'modules'))
      .filter(file =>
        /(?<![:\w-])text-(?:(?:emerald|amber)-[3-6]00|red-[3-5]00)\b/.test(wordsOf(readFileSync(file, 'utf8')))
      )
      .map(file => file.split('/modules/')[1]);

    expect(faint).toEqual([]);
  });

  it('moves nothing for whoever asked for less motion', () => {
    const moving = filesOf(join(import.meta.dirname, 'modules'))
      .filter(file => /(?<![:\w-])animate-(?:pulse|spin|ping|bounce)\b/.test(readFileSync(file, 'utf8')))
      .map(file => file.split('/modules/')[1]);

    expect(moving).toEqual([]);
  });
});
