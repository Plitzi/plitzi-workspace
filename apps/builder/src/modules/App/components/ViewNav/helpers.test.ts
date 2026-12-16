import { afterEach, describe, expect, it } from 'vitest';

import { takeAskedSection } from './helpers';

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('takeAskedSection', () => {
  it('opens the view a link names at its section once, and leaves the rest of the address', () => {
    window.history.replaceState(null, '', '/spaces/7/update?panel=settings&section=security&env=main');

    expect(takeAskedSection('settings', ['overview', 'security'])).toBe('security');
    expect(window.location.search).toBe('?panel=settings&env=main');
    expect(takeAskedSection('settings', ['overview', 'security'])).toBeUndefined();
  });

  it('asks nothing of another view, nor a section the view has not', () => {
    window.history.replaceState(null, '', '/?panel=server&section=security');
    expect(takeAskedSection('settings', ['security'])).toBeUndefined();

    window.history.replaceState(null, '', '/?panel=settings&section=nowhere');
    expect(takeAskedSection('settings', ['security'])).toBeUndefined();
    expect(window.location.search).toBe('?panel=settings&section=nowhere');
  });
});
