import { stripVTControlCharacters } from 'node:util';

import { describe, expect, it } from 'vitest';

import { heldLine } from './maintenance';

const plain = (text: string) => stripVTControlCharacters(text);

describe('plitzi space maintenance', () => {
  it('says an environment under maintenance in a line — since, until, who, what visitors read — and one open', () => {
    expect(
      plain(
        heldLine({
          environment: 'production',
          maintenance: {
            since: '2026-12-05T10:00:00.000Z',
            until: '2026-12-05T11:00:00.000Z',
            by: 'ana',
            message: 'Moving the oven'
          }
        })
      )
    ).toBe(
      'production is under maintenance since 2026-12-05T10:00:00.000Z, until 2026-12-05T11:00:00.000Z (by ana) — "Moving the oven"'
    );
    expect(plain(heldLine({ environment: 'staging' }))).toBe('staging is open');
  });
});
