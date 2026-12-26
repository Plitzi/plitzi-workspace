import { describe, expect, it } from 'vitest';

import { buildHtmlCacheKey, buildRscCacheKey, keepsVersion } from './keys';

const req = (path: string, search = '', hostname = 'site.example.com', cookie?: string, host = hostname) => ({
  hostname,
  path,
  search,
  headers: { cookie, host }
});

// A version tried in an environment runs its own actions there: its pages and slices are never the environment's own.
describe('a version tried over the one served', () => {
  const trying = (revision?: number) => ({
    ...req('/'),
    ctx: {
      spaceDeployment: revision === undefined ? {} : { version: { environment: 'production' as const, revision } }
    }
  });

  it('has pages and slices of its own', () => {
    const pages = [undefined, 3, 4].map(each => buildHtmlCacheKey(undefined, 1, 'staging', 3, trying(each), []));
    const slices = [undefined, 3, 4].map(each => buildRscCacheKey(1, 'staging', 3, undefined, undefined, trying(each)));

    expect(new Set(pages).size).toBe(3);
    expect(new Set(slices).size).toBe(3);
  });
});

/**
 * The rendered document wears the visitor's theme — on `<html>` and in the props the SDK hydrates with — so two
 * visitors with different choices must never be handed the same cached copy.
 */
describe('buildHtmlCacheKey', () => {
  const html = (cookie?: string) =>
    buildHtmlCacheKey(undefined, 1, 'production', 3, req('/', '', 'site.example.com', cookie), []);

  it('separates a visitor who chose dark from one who chose light', () => {
    expect(html('theme=dark')).not.toBe(html('theme=light'));
  });

  it('separates a visitor with a choice from one with none', () => {
    expect(html('theme=dark')).not.toBe(html());
  });

  it('is not split by cookies that do not change the document', () => {
    expect(html('theme=dark; _ga=GA1.2.3; consent=yes')).toBe(html('_ga=other; theme=dark'));
    expect(html('_ga=GA1.2.3')).toBe(html());
  });

  it('ignores a theme cookie holding something that is not a theme', () => {
    expect(html('theme=purple')).toBe(html());
  });

  // A `system` page is drawn as the machine asks (`theme.resolved`); a chosen theme is drawn the same whatever it says.
  it('separates the machine’s schemes only where the theme defers to the machine', () => {
    expect(html('theme-scheme=dark')).not.toBe(html('theme-scheme=light'));
    expect(html('theme=system; theme-scheme=dark')).not.toBe(html('theme=system'));
    expect(html('theme=dark; theme-scheme=dark')).toBe(html('theme=dark; theme-scheme=light'));
  });

  /** On a page that authorizes dev tools, the visitor who hid them is rendered without the panel. */
  // A page an iframe asked for is drawn embedded; a tab's — however the browser says it, or says nothing — is the page.
  it('separates a page drawn for an iframe, and splits nothing else by how the page was asked for', () => {
    const asked = (dest?: string) =>
      buildHtmlCacheKey(
        undefined,
        1,
        'production',
        3,
        { ...req('/'), headers: { ...req('/').headers, ...(dest ? { 'sec-fetch-dest': dest } : {}) } },
        []
      );

    expect(asked('iframe')).not.toBe(asked());
    expect(asked('document')).toBe(asked());
  });

  it('separates a visitor who hid the dev tools from one who did not', () => {
    expect(html('plitzi_debug=false')).not.toBe(html());
  });

  it('reads the dev tools cookie named for the port the page is served on', () => {
    const onPort = (cookie: string) =>
      buildHtmlCacheKey(undefined, 1, 'production', 3, req('/', '', 'site.test', cookie, 'site.test:4013'), []);

    expect(onPort('plitzi_debug_4013=false')).not.toBe(onPort('plitzi_debug=false'));
  });

  // HTTP/2 sends no Host header: the port is in `:authority`, and the cookie named for it must still be read.
  it('reads the dev tools cookie named for the port of a request made over HTTP/2', () => {
    const overHttp2 = (cookie: string) =>
      buildHtmlCacheKey(
        undefined,
        1,
        'production',
        3,
        {
          hostname: 'site.test',
          path: '/',
          search: '',
          headers: { cookie, ':authority': 'site.test:4013' }
        },
        []
      );

    expect(overHttp2('plitzi_debug_4013=false')).not.toBe(overHttp2('plitzi_debug_4013=true'));
  });

  it('is not split by a dev tools cookie that does not hide anything', () => {
    expect(html('plitzi_debug=true')).toBe(html());
  });

  /**
   * The banner is drawn only for a visitor who decided nothing, and a video waiting for its category draws a placeholder:
   * a page is the cookie consent's answer — and only that, never when it was given.
   */
  it('separates visitors by what they allowed of the cookies, never by when they decided', () => {
    const consent = (value: string) => `plitzi_0_consent=${value}`;

    expect(html(consent('1.a.1795999587.sm'))).toBe(html(consent('1.a.1796000000.sm')));
    expect(html(consent('1.a.1795999587.sm'))).not.toBe(html(consent('1.c.1795999587.s')));
    expect(html(consent('1.n.1795999587.'))).not.toBe(html());
    // Not a decision this format wrote: no answer, the page of a visitor who decided nothing.
    expect(html(consent('yes'))).toBe(html());
  });

  /** A page drawn with one visitor's kept state (`settings.paintedState`) must not be served to the next. */
  it('separates visitors whose painted state differs', () => {
    const painted = (values: Record<string, unknown>) =>
      `plitzi_0_painted=${encodeURIComponent(JSON.stringify({ owner: '', values }))}`;

    expect(html(painted({ toolPick: 'star' }))).not.toBe(html(painted({ toolPick: 'hexagon' })));
    expect(html(painted({ toolPick: 'star' }))).not.toBe(html());
  });

  /** The page draws only the variant of each A/B test the visitor keeps: visitors shown the same ones share a page. */
  it('separates visitors who keep different variants, and shares one page between those who keep the same', () => {
    expect(html('plitzi_ab=heroTest%3Ab')).not.toBe(html('plitzi_ab=heroTest%3Aa'));
    expect(html('plitzi_ab=heroTest%3Ab')).not.toBe(html());
    expect(html('plitzi_ab=heroTest%3Ab; _ga=1')).toBe(html('_ga=2; plitzi_ab=heroTest%3Ab'));
  });

  /** What the space's audiences read of the visitor (`ctx.audienceKey`) is drawn into the page. */
  it('separates visitors by what the space’s audiences read of them', () => {
    const keyed = (audienceKey?: string) =>
      buildHtmlCacheKey(undefined, 1, 'production', 3, { ...req('/'), ctx: { audienceKey } }, []);

    expect(keyed('device=mobile')).not.toBe(keyed('device=desktop'));
    expect(keyed('')).toBe(keyed());
  });

  /** A rolled-out flag is drawn into the page: visitors in different places do not share one. */
  it('separates visitors by their places in the gradual rollouts', () => {
    expect(html('plitzi_rollout=newCheckout%3A12')).not.toBe(html('plitzi_rollout=newCheckout%3A70'));
  });

  /** A tester's forced variants are theirs: never served a page drawn without them, nor the others a page with them. */
  it('separates a tester who forced a variant', () => {
    expect(html('plitzi_ab_qa=heroTest%3Ab')).not.toBe(html());
  });

  /** A flag turned in production changes the page while the revision stays — the deployment says what they are at. */
  it('separates two versions of the flags at one revision', () => {
    const at = (flagsVersion?: string) =>
      buildHtmlCacheKey(
        undefined,
        1,
        'production',
        3,
        {
          ...req('/'),
          ...(flagsVersion ? { ctx: { spaceDeployment: { flagsVersion } } } : {})
        },
        []
      );

    expect(at('aaa')).not.toBe(at('bbb'));
    expect(at('aaa')).toBe(at('aaa'));
  });

  /** A tester's forced flags change what is drawn, and a tester must never be handed a page drawn without them. */
  it('separates a visitor who forced flags from one who did not', () => {
    expect(html('plitzi_flags=newCheckout%3A1')).not.toBe(html());
    expect(html('plitzi_flags=newCheckout%3A1')).not.toBe(html('plitzi_flags=newCheckout%3A0'));
  });

  it('reads the painted state cookie named for the port the page is served on', () => {
    const onPort = (cookie: string) =>
      buildHtmlCacheKey(undefined, 1, 'production', 3, req('/', '', 'site.test', cookie, 'site.test:4016'), []);

    expect(onPort('plitzi_0_painted_4016=x')).not.toBe(onPort('plitzi_0_painted=x'));
  });
});

describe('buildRscCacheKey', () => {
  it('separates two routes of the same space, environment and revision', () => {
    const a = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/blog/a'));
    const b = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/blog/b'));

    expect(a).not.toBe(b);
  });

  it('separates two query strings of the same path', () => {
    const a = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/search', '?q=shoes'));
    const b = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/search', '?q=hats'));

    expect(a).not.toBe(b);
  });

  it('separates visitors by their places in the gradual rollouts: a flag they answer decides what is resolved', () => {
    const at = (cookie?: string) =>
      buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/', '', 'site.example.com', cookie));

    expect(at('plitzi_rollout=newCheckout%3A12')).not.toBe(at('plitzi_rollout=newCheckout%3A70'));
    expect(at('_ga=1')).toBe(at());
  });

  it('separates the same path served on two domains', () => {
    const a = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/', '', 'one.example.com'));
    const b = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/', '', 'two.example.com'));

    expect(a).not.toBe(b);
  });

  it('separates an authenticated slice from an anonymous one', () => {
    const anon = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/account'));
    const user = buildRscCacheKey(1, 'production', 3, 42, undefined, req('/account'));

    expect(anon).not.toBe(user);
  });

  it('separates a partial refresh from a full one', () => {
    const full = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/'));
    const partial = buildRscCacheKey(1, 'production', 3, undefined, 'el1,el2', req('/'));

    expect(full).not.toBe(partial);
  });

  it('is stable for the same request', () => {
    const a = buildRscCacheKey(1, 'production', 3, 42, 'el1', req('/blog/a', '?page=2'));
    const b = buildRscCacheKey(1, 'production', 3, 42, 'el1', req('/blog/a', '?page=2'));

    expect(a).toBe(b);
  });

  it('does not let a field boundary be forged from adjacent values', () => {
    const a = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/a', '', 'x'));
    const b = buildRscCacheKey(1, 'production', 3, undefined, undefined, req('/a', '', 'x'));
    const shifted = buildRscCacheKey(1, 'production', 3, undefined, 'x', req('/a', '', ''));

    expect(a).toBe(b);
    expect(a).not.toBe(shifted);
  });
});

/**
 * A published revision never changes under its name and is always kept; the draft (`main`) is being edited right then,
 * and is kept only under the version every edit changes — a new version is a new key, so an edit is never answered
 * with the space read before it.
 */
describe('what a space is kept under', () => {
  it('keeps a revision, and the draft only with its version', () => {
    expect(keepsVersion({ environment: 'production', revision: 3 })).toBe(true);
    expect(keepsVersion({ environment: 'main', revision: 0 })).toBe(false);
    expect(keepsVersion(undefined)).toBe(false);
    expect(keepsVersion({ environment: 'main', revision: 0, draftVersion: 'v1' })).toBe(true);
  });

  it('keys the draft’s page by its version', () => {
    const page = (draftVersion: string) =>
      buildHtmlCacheKey(undefined, 4, 'main', 0, { ...req('/'), ctx: { spaceDeployment: { draftVersion } } }, []);

    expect(page('v1')).not.toBe(page('v2'));
  });
});
