/**
 * The words of what a page's responses say beyond what the server always says: the sources each kind of content may
 * come from (Content-Security-Policy, beside the script policy) and headers of the owner's own. What reads, checks and
 * sends them is the kernel's (`@plitzi/sdk-kernel/http`, `checkContentSecurity`, `checkResponseHeaders`).
 */

/**
 * The kinds of content a page's policy may list sources for. No `script-src`: a page's scripts are trusted by the
 * render's nonce and what they load by `'strict-dynamic'`, under which a browser ignores a list of hosts.
 */
export const CONTENT_SECURITY_DIRECTIVES = [
  'connect-src',
  'img-src',
  'font-src',
  'style-src',
  'media-src',
  'frame-src',
  'worker-src',
  'manifest-src',
  'form-action'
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
  'connect-src': 'Connections — fetch, XHR and websockets',
  'img-src': 'Images',
  'font-src': 'Fonts',
  'style-src': 'Stylesheets',
  'media-src': 'Audio and video',
  'frame-src': 'Pages it shows in a frame',
  'worker-src': 'Workers',
  'manifest-src': 'Web app manifests',
  'form-action': 'Where its forms are sent'
};
