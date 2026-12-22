import { use } from 'react';

import { sharedContext } from './sharedContext';
import { isFunctionRoutePath } from '../actions/functions';

/**
 * Where a space drawn on another host answers — `https://pizarra.plitzi.app`, in the builder — and empty on its own
 * host, where its paths need nothing in front.
 */
export const SiteOriginContext = sharedContext<string>('SiteOriginContext', '');

/** An address a page names, as it loads where the page is drawn: a file its functions serve (`/fn/…`) is on its host. */
export const siteAddressIn = (origin: string, address: string): string =>
  origin !== '' && isFunctionRoutePath(address) ? `${origin}${address}` : address;

/** The same for a stylesheet's `url(/fn/…)`. */
export const siteAddressesInCss = (origin: string, css: string): string =>
  origin === ''
    ? css
    : css.replace(/url\(\s*(["']?)(\/[^"')\s]*)/g, (_whole, quote: string, address: string) => {
        return `url(${quote}${siteAddressIn(origin, address)}`;
      });

/**
 * Where a file a page names is loaded from. The builder draws a space on its own host, which answers no space's
 * functions: a picture at `/fn/brand/mark.svg` was a 404 on the canvas and right on the site.
 */
export const useSiteAddress = (address: string): string => siteAddressIn(use(SiteOriginContext), address);
