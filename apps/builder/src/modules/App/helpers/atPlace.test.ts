import { afterEach, describe, expect, it } from 'vitest';

import atPlace from './atPlace';

describe('atPlace', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('takes the branch and the environment of the address along', () => {
    window.history.replaceState(null, '', '/spaces/7/update/home?branch=spring-menu&panel=reviews');

    expect(atPlace('/about')).toBe('/about?branch=spring-menu');
    expect(atPlace('about', '?environment=staging')).toBe('about?environment=staging');
  });

  it('keeps what the address it goes to says of its own', () => {
    expect(atPlace('/menu?dish=soup#prices', '?branch=spring-menu')).toBe('/menu?dish=soup&branch=spring-menu#prices');
    expect(atPlace('?tab=2', '?branch=spring-menu')).toBe('?tab=2&branch=spring-menu');
  });

  it('leaves it as it is on the draft, and one of another site', () => {
    expect(atPlace('/about?tab=2', '?panel=reviews')).toBe('/about?tab=2');
    expect(atPlace('https://plitzi.com/docs', '?branch=spring-menu')).toBe('https://plitzi.com/docs');
  });
});
