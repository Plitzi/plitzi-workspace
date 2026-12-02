import { describe, expect, it } from 'vitest';

import { checkTakenTenants } from './taken';

const lola = {
  slug: 'lola',
  name: 'Lola Nails',
  status: 'active',
  brand: { tagline: 'Nails, done well' },
  plan: 'pro',
  suspension: null
};

describe('checkTakenTenants', () => {
  it('reads the tenants a space was taken out with, as they were written', () => {
    const suspended = {
      ...lola,
      slug: 'tess',
      status: 'suspended',
      suspension: { reason: 'unpaid', at: 1_700_000_000 }
    };

    expect(checkTakenTenants([lola, suspended])).toEqual({ ok: true, tenants: [lola, suspended] });
    expect(checkTakenTenants([])).toEqual({ ok: true, tenants: [] });
  });

  it('keeps a suspension’s note, and drops what a tenant does not carry', () => {
    const read = checkTakenTenants([
      { ...lola, members: [{ accountId: '9', role: 'owner' }], suspension: { reason: 'manual', at: 1, note: 'Asked' } }
    ]);

    expect(read).toEqual({ ok: true, tenants: [{ ...lola, suspension: { reason: 'manual', at: 1, note: 'Asked' } }] });
  });

  it('refuses what is not a list, naming what it must be', () => {
    expect(checkTakenTenants({ lola })).toEqual({ ok: false, problem: 'it is not a list of tenants' });
  });

  it('says which tenant is wrong, and everything wrong with it', () => {
    const read = checkTakenTenants([lola, { ...lola, slug: 'tess', name: ' ', status: 'gone', plan: 3 }]);

    expect(read).toEqual({
      ok: false,
      problem:
        'tenant 2 (tess): its name is not a text; its status is none of pending, active, suspended, rejected; its plan is neither a name nor null'
    });
  });

  it('refuses a slug no address carries, and one written twice', () => {
    expect(checkTakenTenants([{ ...lola, slug: 'Lola Nails' }])).toMatchObject({
      ok: false,
      problem: expect.stringContaining(
        'tenant 1: The tenant name "Lola Nails" is not one an address can carry'
      ) as string
    });
    expect(checkTakenTenants([lola, lola])).toEqual({
      ok: false,
      problem: '"lola" is written twice: a slug names one tenant'
    });
  });

  it('refuses a suspension it cannot read, and a brand that is not an object', () => {
    expect(checkTakenTenants([{ ...lola, brand: 'violet', suspension: { reason: 'boredom', at: 1 } }])).toEqual({
      ok: false,
      problem: 'tenant 1 (lola): its brand is not an object; its suspension is neither null nor { reason, at, note? }'
    });
  });
});
