import type { StyleCategory, StyleObject } from '@plitzi/sdk-shared';

export const weights: Record<number, string> = {
  100: 'Thin',
  200: 'Extra Light',
  300: 'Light',
  400: 'Normal',
  500: 'Medium',
  600: 'Semi Bold',
  700: 'Bold',
  800: 'Extra Bold',
  900: 'Black'
};

/** The two properties a smoothing writes: one per engine, each read only on macOS and ignored everywhere else. */
export const smoothingKeys: StyleCategory[] = ['-webkit-font-smoothing', '-moz-osx-font-smoothing'];

/**
 * What each smoothing writes, keyed by Safari's and Chromium's value: Firefox on macOS takes its own property, so the
 * pair travels together — as Tailwind's `antialiased` and `subpixel-antialiased` write it.
 */
export const smoothings: Record<string, StyleObject> = {
  antialiased: { '-webkit-font-smoothing': 'antialiased', '-moz-osx-font-smoothing': 'grayscale' },
  'subpixel-antialiased': { '-webkit-font-smoothing': 'subpixel-antialiased', '-moz-osx-font-smoothing': 'auto' }
};
