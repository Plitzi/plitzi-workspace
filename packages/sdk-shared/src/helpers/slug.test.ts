import { describe, expect, it } from 'vitest';

import { slugOf } from './slug';

describe('slugOf', () => {
  it('keeps every letter of a name, whatever language it is in', () => {
    expect(slugOf('Menú del día')).toBe('menu-del-dia');
    expect(slugOf('Año Nuevo: ¡ofertas!')).toBe('ano-nuevo-ofertas');
    expect(slugOf('Straße & Smørrebrød')).toBe('strasse-smorrebrod');
    expect(slugOf(' What’s   new? ')).toBe('whats-new');
  });

  it('is empty when nothing can be in an address', () => {
    expect(slugOf('¿?')).toBe('');
  });
});
