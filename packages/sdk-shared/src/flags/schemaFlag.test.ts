import { describe, expect, it } from 'vitest';

import { flagNameFrom, isFlagName } from './schemaFlag';

describe('flagNameFrom', () => {
  it('makes a name a template can read out of a person’s words', () => {
    expect(flagNameFrom('Rebajas de enero')).toBe('rebajasDeEnero');
    expect(flagNameFrom('menú 2')).toBe('menu2');
    expect(isFlagName(flagNameFrom('2x1 en cafés'))).toBe(true);
  });

  it('keeps a name that is one already', () => {
    expect(flagNameFrom('newCheckout')).toBe('newCheckout');
    expect(flagNameFrom(' new_checkout ')).toBe('new_checkout');
  });

  it('is empty when the words hold no name', () => {
    expect(flagNameFrom('')).toBe('');
    expect(flagNameFrom('123')).toBe('');
    expect(flagNameFrom('constructor')).toBe('');
  });
});
