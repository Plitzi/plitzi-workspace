import type { AuthoringCodeEntry } from './entry';

/** Cookie consent (`cookieConsent`, and an `embed` or a `video` that waits for it), and what an `embed` may use. */
export const CONSENT_CODES = {
  'consent-not-asked': {
    kind: 'warned',
    means:
      'an `embed` or a `video` that waits for a kind of cookie (`consent`) no `cookieConsent` of the space asks about — "Accept all" never loads it, and only its own placeholder does',
    fix: "the category in the banner’s `categories` — `cookieConsent({ categories: ['analytics', 'marketing'] })` — placed once in a layout"
  },
  'embed-allow-unknown': {
    kind: 'refused',
    means:
      'an `embed` whose `allow` names a feature a frame is never given — the camera, the microphone, the location: another site would ask for them in this site’s name',
    fix: 'only `autoplay`, `encrypted-media`, `fullscreen`, `picture-in-picture`, `clipboard-write`, `web-share` — a video player: `autoplay; encrypted-media; fullscreen`'
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
