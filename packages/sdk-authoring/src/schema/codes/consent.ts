import type { AuthoringCodeEntry } from './entry';

/** Cookie consent (`cookieConsent`, and an `embed` or a `video` that waits for it). */
export const CONSENT_CODES = {
  'consent-not-asked': {
    kind: 'warned',
    means:
      'an `embed` or a `video` that waits for a kind of cookie (`consent`) no `cookieConsent` of the space asks about — "Accept all" never loads it, and only its own placeholder does',
    fix: "the category in the banner’s `categories` — `cookieConsent({ categories: ['analytics', 'marketing'] })` — placed once in a layout"
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
