import { describe, expect, it } from 'vitest';

import { changesOf, consequenceOf, draftOf, modeOf, providerOf } from './helpers';

import type { SignInDraft } from './helpers';

const saved: SignInDraft = {
  mode: 'plitzi',
  tokenStorage: 'localStorage',
  api: {
    loginUrl: '',
    userUrl: '',
    refreshUrl: '',
    logoutUrl: '',
    revokeUrl: '',
    detailsPath: '',
    tokenPath: '',
    refreshTokenPath: '',
    expirationTimePath: '',
    refreshExpirationTimePath: '',
    sessionHintCookie: '',
    sessionExchangeUrl: '',
    mfaUrl: ''
  },
  sessionGate: 'optimistic',
  sessionRevalidateSeconds: '',
  mailCredential: '',
  store: { store: 'platform', credential: null }
};

// Two settings make one choice: the schema's provider and the space's own accounts, which only the page server reads.
describe('sign-in modes', () => {
  it('reads the mode off the provider and the accounts, and writes the provider back', () => {
    expect(modeOf(undefined, false)).toBe('none');
    expect(modeOf('server', false)).toBe('plitzi');
    expect(modeOf('basic', false)).toBe('api');
    // Its own accounts answer on its own /auth, which the page asks as an API: the accounts say which it is.
    expect(modeOf('basic', true)).toBe('site');
    expect(providerOf('none')).toBeUndefined();
    expect(providerOf('plitzi')).toBe('server');
    expect(providerOf('site')).toBe('basic');
    expect(providerOf('api')).toBe('basic');
  });

  it('tells the schema’s changes from the accounts’, and nothing from nothing', () => {
    expect(changesOf(saved, draftOf(saved, {})).any).toBe(false);

    const toSite = changesOf(saved, draftOf(saved, { mode: 'site' }));
    expect(toSite).toMatchObject({ schema: true, accounts: true });

    const mail = changesOf({ ...saved, mode: 'site' }, draftOf({ ...saved, mode: 'site' }, { mailCredential: 'smtp' }));
    expect(mail).toMatchObject({ schema: false, accounts: true });

    const api = changesOf({ ...saved, mode: 'api' }, draftOf({ ...saved, mode: 'api' }, { api: { loginUrl: '/in' } }));
    expect(api).toMatchObject({ schema: true, accounts: false, api: ['loginUrl'] });
  });

  it('says before saving what a new mode does to who is signed in', () => {
    expect(consequenceOf(saved, saved, 0)).toBeUndefined();
    expect(consequenceOf(saved, { ...saved, mode: 'none' }, 2)).toBe(
      'Nobody can sign in, so the 2 pages that need it can’t be reached.'
    );
    expect(consequenceOf({ ...saved, mode: 'site' }, { ...saved, mode: 'plitzi' }, 0)).toMatch(/accounts are kept/u);
    expect(consequenceOf(saved, { ...saved, mode: 'site' }, 0)).toMatch(/its own accounts, on its own \/auth/u);
  });
});
