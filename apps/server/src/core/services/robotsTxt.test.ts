import { afterEach, describe, expect, it, vi } from 'vitest';

import { unusedPort } from '@plitzi/sdk-kernel/http';
import { AI_CRAWLERS } from '@plitzi/sdk-shared/schema';

import { DEFAULT_ROBOTS_TXT, NOINDEX_ROBOTS_TXT } from './robotsTxt';
import { createJsonAdapters } from '../../adapters/jsonAdapters';
import { pageServerWith } from '../tests/pageServer';
import { withSpace } from '../tests/withSpace';

import type { SSRServer } from '../../types';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

/**
 * A space's /robots.txt: its own, or one that lets crawlers read everything — never its page for an unknown address — and
 * its sitemap's address; the AI crawlers kept out when the space says so.
 */

let server: SSRServer | undefined;

afterEach(async () => {
  await server?.close();
  server = undefined;
});

const serve = async (
  settings: Record<string, unknown>,
  schema: Record<string, unknown> = {},
  deployment: { noindex?: boolean } = {}
): Promise<string> => {
  const port = await unusedPort();
  // Only what these files read: the settings, and for the sitemap its pages.
  const offlineData = {
    schema: { elements: {}, flat: {}, pages: [], pageFolders: [], ...schema, settings },
    style: {}
  } as unknown as OfflineDataRaw;
  server = pageServerWith({
    port,
    devMode: true,
    adapters: deployment.noindex
      ? withSpace(createJsonAdapters({ offlineData }), {
          resolve: () => Promise.resolve({ spaceId: 1, noindex: true })
        })
      : createJsonAdapters({ offlineData })
  });
  await server.listen(port, '127.0.0.1');
  const base = `http://127.0.0.1:${String(port)}`;
  await vi.waitFor(async () => {
    expect((await fetch(`${base}/robots.txt`)).status).toBeLessThan(500);
  });

  return base;
};

describe('a space’s /robots.txt', () => {
  it('is the space’s own, as plain text', async () => {
    const base = await serve({ customCss: '', robotsTxt: 'User-agent: *\nDisallow: /overlay' });
    const answer = await fetch(`${base}/robots.txt`);

    expect(answer.status).toBe(200);
    expect(answer.headers.get('content-type')).toContain('text/plain');
    expect(await answer.text()).toBe(`User-agent: *\nDisallow: /overlay\n\nSitemap: ${base}/sitemap.xml\n`);
  });

  it('keeps every crawler out of an address that is never for search, whatever the space says', async () => {
    const base = await serve({ customCss: '', robotsTxt: 'User-agent: *\nAllow: /' }, {}, { noindex: true });

    expect(await (await fetch(`${base}/robots.txt`)).text()).toBe(NOINDEX_ROBOTS_TXT);
  });

  it('names no sitemap of its own when the space’s text already names one', async () => {
    const own = 'User-agent: *\nAllow: /\nSitemap: https://cdn.example.com/map.xml';
    const base = await serve({ customCss: '', robotsTxt: own });

    expect(await (await fetch(`${base}/robots.txt`)).text()).toBe(`${own}\n`);
  });

  it('keeps out every AI crawler of the kinds the space names, and search engines in', async () => {
    const base = await serve({ customCss: '', blockAiCrawlers: ['training', 'assistants', 'search'] });
    const text = await (await fetch(`${base}/robots.txt`)).text();

    expect(text.startsWith(DEFAULT_ROBOTS_TXT)).toBe(true);
    for (const agent of Object.values(AI_CRAWLERS).flat()) {
      expect(text).toContain(`User-agent: ${agent}\nDisallow: /`);
    }

    expect(text).not.toContain('Googlebot');
  });

  // One switch for all of them kept assistants out of a site whose owner only meant not to train a model.
  it('keeps out only the kind it names: a site that refuses training is still read for a person who asked', async () => {
    const base = await serve({ customCss: '', blockAiCrawlers: ['training'] });
    const text = await (await fetch(`${base}/robots.txt`)).text();

    expect(text).toContain('User-agent: GPTBot\nDisallow: /');
    expect(text).toContain('User-agent: ClaudeBot\nDisallow: /');
    for (const agent of [...AI_CRAWLERS.assistants, ...AI_CRAWLERS.search]) {
      expect(text).not.toContain(`User-agent: ${agent}`);
    }
  });

  it('lets crawlers read everything when the space says nothing', async () => {
    const base = await serve({ customCss: '' });

    expect(await (await fetch(`${base}/robots.txt`)).text()).toBe(
      `${DEFAULT_ROBOTS_TXT}\nSitemap: ${base}/sitemap.xml\n`
    );
  });
});

/** A researcher who found a flaw reads where to write: the space's own words, or a 404 — never words it did not give. */
describe('a space’s /.well-known/security.txt', () => {
  it('answers the space’s own text, as plain text', async () => {
    const own = 'Contact: mailto:security@example.com\nExpires: 2027-11-10T00:00:00.000Z';
    const base = await serve({ customCss: '', securityTxt: own });
    const res = await fetch(`${base}/.well-known/security.txt`);

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    expect(await res.text()).toBe(`${own}\n`);
  });

  it('answers 404 for a space that says nothing, never its page', async () => {
    const base = await serve({ customCss: '' });
    const res = await fetch(`${base}/.well-known/security.txt`);

    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('text/plain');
  });
});

describe('a space’s /sitemap.xml', () => {
  const page = (id: string, attributes: Record<string, unknown>) => ({
    id,
    attributes: { default: false, folder: '', ...attributes },
    definition: { rootId: id, label: id, type: 'page', items: [], styleSelectors: { base: '' } }
  });

  it('lists the pages a search engine may read, at the address it was asked on, and none of the rest', async () => {
    const pages = [
      page('home', { slug: '', default: true }),
      page('pricing', { slug: 'pricing' }),
      page('account', { slug: 'account', accessLevel: 'authenticated' }),
      page('post', { slug: ':slug' })
    ];
    const base = await serve(
      { customCss: '' },
      { pages: pages.map(each => each.id), flat: Object.fromEntries(pages.map(each => [each.id, each])) }
    );
    const answer = await fetch(`${base}/sitemap.xml`);
    const xml = await answer.text();

    expect(answer.status).toBe(200);
    expect(answer.headers.get('content-type')).toContain('application/xml');
    expect(xml).toContain(`<loc>${base}/</loc>`);
    expect(xml).toContain(`<loc>${base}/pricing</loc>`);
    expect(xml).not.toContain('account');
    expect(xml).not.toContain(':slug');
  });
});

/** An assistant finds its way around by `/llms.txt`: the space's own, or one its pages make — and none for one kept out. */
describe('a space’s /llms.txt', () => {
  const page = (id: string, attributes: Record<string, unknown>) => ({
    id,
    attributes: { default: false, folder: '', ...attributes },
    definition: { rootId: id, label: id, type: 'page', items: [], styleSelectors: { base: '' } }
  });
  const pages = [
    page('home', {
      slug: '',
      default: true,
      seoEnabled: true,
      seoPageTitle: 'Café Lumen',
      seoPageDescription: 'Coffee and a table by the window.'
    }),
    page('menu', { slug: 'menu', seoEnabled: true, seoPageTitle: 'The menu', seoPageDescription: 'What we pour.' }),
    page('account', { slug: 'account', accessLevel: 'authenticated' })
  ];
  const site = { pages: pages.map(each => each.id), flat: Object.fromEntries(pages.map(each => [each.id, each])) };

  it('is made from the pages the sitemap lists, each with its title and description', async () => {
    const base = await serve({ customCss: '', siteName: 'Lumen' }, site);
    const answer = await fetch(`${base}/llms.txt`);

    expect(answer.status).toBe(200);
    expect(answer.headers.get('content-type')).toContain('text/plain');
    expect(await answer.text()).toBe(
      `# Lumen\n\n> Coffee and a table by the window.\n\n## Pages\n\n- [Café Lumen](${base}/): Coffee and a table by the window.\n- [The menu](${base}/menu): What we pour.\n`
    );
  });

  it('is the space’s own when it writes one', async () => {
    const base = await serve({ customCss: '', llmsTxt: '# Lumen\n\n> Ours.' }, site);

    expect(await (await fetch(`${base}/llms.txt`)).text()).toBe('# Lumen\n\n> Ours.\n');
  });

  it('answers 404 for a space that keeps assistants out, never its page', async () => {
    const base = await serve({ customCss: '', blockAiCrawlers: ['assistants'] }, site);
    const answer = await fetch(`${base}/llms.txt`);

    expect(answer.status).toBe(404);
    expect(answer.headers.get('content-type')).toContain('text/plain');
  });
});
