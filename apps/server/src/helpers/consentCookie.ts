import { requestAuthority } from '@plitzi/sdk-kernel/http';
import { consentCookieName, consentFromCookies } from '@plitzi/sdk-shared/consent';
import { getKeyDecoded } from '@plitzi/sdk-shared/helpers';

import type { ConsentDecision } from '@plitzi/sdk-shared/consent';

/**
 * The name the visitor's cookie consent is kept under, for this request's host: the web id an empty key decodes to, as
 * the page this server sends carries no `webKey` (see `ssrPaintedCookieName`). One helper for the render and the HTML
 * cache key, so they cannot come to disagree about which cookie the page was drawn from.
 */
export const ssrConsentCookieName = (host: string | undefined): string =>
  consentCookieName(getKeyDecoded('', true), host);

/** What the visitor decided of the site's cookies, as their cookie says — none where it says nothing readable. */
export const requestConsent = (
  req: Parameters<typeof requestAuthority>[0] & { headers: { cookie?: string } }
): ConsentDecision | undefined => consentFromCookies(req.headers.cookie, ssrConsentCookieName(requestAuthority(req)));

/**
 * What of a decision changes the page drawn — whether there was one, how, and what it granted — never when it was made:
 * keyed by the moment, every visitor's page would be a page of its own.
 */
export const consentCacheKey = (decision: ConsentDecision | undefined): string =>
  decision ? `${decision.choice}:${decision.granted.join(',')}` : '';
