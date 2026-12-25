/**
 * The words of what a page's responses say beyond what the server always says: its Content-Security-Policy kind by kind
 * and headers of the owner's own. What reads, checks and
 * sends them is the kernel's (`@plitzi/sdk-kernel/http`, `checkContentSecurity`, `checkResponseHeaders`).
 */

/**
 * The kinds of content a page's policy may list sources for, each granular. `script-src` listed turns the page's scripts
 * from `'strict-dynamic'` — everything the page's own scripts load — into a list: the render's nonce, the address
 * itself, the origins the server's own scripts come from, and the sources listed; `'wasm-unsafe-eval'` or `'unsafe-eval'`
 * alone name no source, and are added to `'strict-dynamic'` instead. `object-src` and `base-uri` are
 * `'none'` until listed.
 */
export const CONTENT_SECURITY_DIRECTIVES = [
  'script-src',
  'default-src',
  'connect-src',
  'img-src',
  'font-src',
  'style-src',
  'media-src',
  'frame-src',
  'worker-src',
  'manifest-src',
  'form-action',
  'object-src',
  'base-uri'
] as const;

export type ContentSecurityDirective = (typeof CONTENT_SECURITY_DIRECTIVES)[number];

/**
 * The sources each kind of content may come from, beside the address itself (`'self'`, always), and whether a page's
 * `http:` requests are made over https. A kind left out keeps to no list: anything may be loaded.
 */
export type ContentSecurity = Partial<Record<ContentSecurityDirective, string[]>> & {
  upgradeInsecureRequests?: boolean;
};

/** Headers of the owner's own, by name: what every response of the address carries. */
export type ResponseHeaders = Record<string, string>;

/** What each kind of content is, in words a person reads before choosing its sources. */
export const CONTENT_SECURITY_WORDS: Record<ContentSecurityDirective, string> = {
  'script-src': 'Scripts, beside the site’s own',
  'default-src': 'Anything not listed here',
  'connect-src': 'Connections — fetch, XHR and websockets',
  'img-src': 'Images',
  'font-src': 'Fonts',
  'style-src': 'Stylesheets',
  'media-src': 'Audio and video',
  'frame-src': 'Pages it shows in a frame',
  'worker-src': 'Workers',
  'manifest-src': 'Web app manifests',
  'form-action': 'Where its forms are sent',
  'object-src': 'Plugins and embeds (<object>, <embed>)',
  'base-uri': 'The page’s base address (<base>)'
};
