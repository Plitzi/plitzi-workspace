import { describe, expect, it } from 'vitest';

import { CHANGE_REASON_MAX, encodeReason, readReason, reasonFromHeader } from './types';

describe('a change’s reason', () => {
  it('keeps one line, trimmed, none when empty', () => {
    expect(readReason('  The client asked\n for it ')).toEqual({ ok: true, reason: 'The client asked for it' });
    expect(readReason('   ')).toEqual({ ok: true });
    expect(readReason(undefined)).toEqual({ ok: true });
  });

  it('refuses what is no line of text, saying why', () => {
    expect(readReason('x'.repeat(CHANGE_REASON_MAX + 1))).toMatchObject({ ok: false });
    expect(readReason(3)).toMatchObject({ ok: false });
  });

  it('travels a header URI-encoded, accents included', () => {
    const said = 'Campaña de primavera: lo pidió el cliente';
    expect(reasonFromHeader(encodeReason(said))).toEqual({ ok: true, reason: said });
    expect(reasonFromHeader('%E0%A4%A')).toMatchObject({ ok: false });
    expect(reasonFromHeader(['a', 'b'])).toMatchObject({ ok: false });
  });
});
