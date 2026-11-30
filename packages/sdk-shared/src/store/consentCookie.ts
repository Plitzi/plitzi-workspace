import { consentCookieName, encodeConsent, writeConsent } from '../consent/consent';
import { pConsole } from '../devTools/utils/PlitziConsole';

import type { CommonState } from '../types';
import type { StoreMiddleware } from '@plitzi/nexus';

/**
 * Keeps the visitor's cookie consent (`runtime.consent`) in its cookie, where the next page — and the server drawing it —
 * reads it. Only what the visitor decided on this page is written: the decision the page started with is the cookie's
 * own, and nothing is written while nothing was decided.
 */
export const consentCookie =
  <TState extends CommonState>(webId: number): StoreMiddleware<TState> =>
  api => {
    const name = consentCookieName(webId, typeof window === 'undefined' ? undefined : window.location.host);
    const initial = api.getState().runtime?.consent;
    let written = initial ? encodeConsent(initial) : undefined;

    return {
      onChange: () => {
        const decision = api.getState().runtime?.consent;
        if (!decision || typeof document === 'undefined') {
          return;
        }

        const encoded = encodeConsent(decision);
        if (encoded === written) {
          return;
        }

        written = encoded;
        if (writeConsent(name, decision) === 'unavailable') {
          pConsole.warning(
            'store',
            'The cookie consent could not be kept — this browser refuses cookies here — so the next page asks again.',
            { storeName: 'runtime', path: 'runtime.consent', prev: undefined, next: decision }
          );
        }
      }
    };
  };
