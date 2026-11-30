import { afterEach, describe, expect, it } from 'vitest';

import { createStore } from '@plitzi/nexus';

import { consentCookie } from './consentCookie';
import { consentCookieName, decideConsent, readConsent } from '../consent/consent';

import type { CommonState } from '../types';

// Named for this document's host, port included — the test runner's.
const NAME = consentCookieName(3, window.location.host);
const NOW = Date.UTC(2026, 10, 30, 12);

afterEach(() => {
  document.cookie = `${NAME}=;path=/;max-age=0`;
});

const storeWith = (consent?: ReturnType<typeof decideConsent>) =>
  createStore<CommonState>(
    { runtime: { sources: {}, ...(consent ? { consent } : {}) } },
    {
      middlewares: [consentCookie<CommonState>(3)]
    }
  );

describe('consentCookie', () => {
  it('keeps what the visitor decided on the page, for the next page and the server drawing it', () => {
    const store = storeWith();
    const decision = decideConsent('all', ['analytics'], [], NOW);

    store.setState('runtime.consent', decision);

    expect(readConsent(NAME)).toEqual(decision);
  });

  it('writes nothing while nothing was decided, nor the decision the page started with', () => {
    const store = storeWith(decideConsent('necessary', ['analytics'], [], NOW));

    store.setState('runtime.state', { unrelated: true });

    expect(readConsent(NAME)).toBeUndefined();
  });
});
