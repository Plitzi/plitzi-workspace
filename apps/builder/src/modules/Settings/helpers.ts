import type { SpaceIdentity } from '@plitzi/sdk-shared/schema';

/**
 * A file this page can draw: an address. A file of the site (`/assets/favicon.svg`) is the site's, on another host —
 * the preview leaves it out rather than draw a broken picture.
 */
export const drawable = (source: string | undefined): string | undefined =>
  source !== undefined && /^https?:\/\//.test(source) ? source : undefined;

/** The theme colour as the two fields edit it — one for both schemes, or one each. */
export const themeColourOf = (themeColor: SpaceIdentity['themeColor']): { light: string; dark: string } => {
  if (typeof themeColor === 'object') {
    return { light: themeColor.light ?? '', dark: themeColor.dark ?? '' };
  }

  return { light: themeColor ?? '', dark: '' };
};
