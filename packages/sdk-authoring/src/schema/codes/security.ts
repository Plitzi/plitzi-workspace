import type { AuthoringCodeEntry } from './entry';

/** What a page loads from elsewhere, and how: the browser holds an https page to files reached over https. */
export const SECURITY_CODES = {
  'insecure-url': {
    kind: 'warned',
    means:
      'a file the page loads — an image, a video, a frame, a plugin’s file, a `url()` in CSS, a font — written as an `http://` address: on an https page that is mixed content, which the browser blocks (a script, a frame, a stylesheet) or upgrades to https and loses when that host has none (an image, a video), and warns of in the console either way',
    fix: 'the file’s `https://` address, or a path on the space’s own host (`/…`); a link may still lead to an `http://` page — only what the page loads is held to this'
  }
} as const satisfies Record<string, AuthoringCodeEntry>;
