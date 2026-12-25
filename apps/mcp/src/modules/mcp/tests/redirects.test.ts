import { describe, expect, it } from 'vitest';

import { buildSpace } from './helpers';
import { apply } from '../tools/apply';

import type { Space } from '../helpers';
import type { Operation } from '../tools/operations';
import type { Env } from '../types';
import type { SpaceRedirect } from '@plitzi/sdk-shared';

const env = { environment: 'main' } as const;

/** A batch saved to a space, and what the agent was told. */
const saved = async (space: Space, operations: Operation[], at: Env = env) => {
  let schema = space.schema;
  const answer = await apply(
    { operations },
    space,
    {
      schema: next => {
        schema = next;

        return Promise.resolve();
      }
    },
    at
  );

  return { answer, next: { ...space, schema }, redirects: schema.settings.redirects ?? [] };
};

const withPlans = async (redirects?: SpaceRedirect[]): Promise<Space> => {
  const { next } = await saved(buildSpace(), [
    { type: 'upsertFolder', ref: 'shop', name: 'Shop', slug: 'shop' },
    { type: 'upsertPage', ref: 'plans', label: 'Plans', slug: 'plans', folder: 'shop' },
    { type: 'upsertPage', ref: 'offers', label: 'Offers', slug: 'offers' }
  ]);
  if (redirects) {
    next.schema.settings.redirects = redirects;
  }

  return next;
};

describe('a page moved', () => {
  it('leaves its old address leading to it, and says so', async () => {
    const { answer, redirects } = await saved(await withPlans(), [
      { type: 'upsertPage', ref: 'offers', slug: 'deals' }
    ]);

    expect(answer.errors).toBeUndefined();
    expect(redirects).toEqual([{ from: '/offers', to: 'offers' }]);
    expect(answer.warnings).toContainEqual(expect.stringContaining('Redirect added: /offers → /deals (302)'));
    expect(answer.changed.map(({ uri }) => uri)).toContain('plitzi://settings/main');
  });

  it('leaves none on a branch, whose merge does, and takes none written there', async () => {
    const branch = { environment: 'main', branch: 'new-prices' } as const;
    const moved = await saved(await withPlans(), [{ type: 'upsertPage', ref: 'offers', slug: 'deals' }], branch);
    const written = await saved(await withPlans(), [{ type: 'upsertRedirect', from: '/old', to: 'offers' }], branch);

    expect(moved.redirects).toEqual([]);
    expect(moved.answer.warnings).toContainEqual(
      expect.stringContaining('As the branch new-prices is merged, the draft redirects /offers → /deals')
    );
    expect(JSON.stringify(written.answer.errors)).toContain('not-on-a-branch');
  });

  it('does as it is told: for good, or none', async () => {
    const good = await saved(await withPlans(), [{ type: 'upsertPage', ref: 'offers', slug: 'deals', redirect: 301 }]);
    const none = await saved(await withPlans(), [
      { type: 'upsertPage', ref: 'offers', slug: 'deals', redirect: false }
    ]);

    expect(good.redirects).toEqual([{ from: '/offers', to: 'offers', status: 301 }]);
    expect(none.redirects).toEqual([]);
  });

  it('is every page of a folder that moves, by the folder’s word', async () => {
    const { redirects } = await saved(await withPlans(), [
      { type: 'upsertFolder', ref: 'shop', slug: 'store', redirect: 301 }
    ]);

    expect(redirects).toEqual([{ from: '/shop/plans', to: 'plans', status: 301 }]);
  });

  it('leaves none where two pages trade addresses, or the batch says where the old one leads', async () => {
    const traded = await saved(await withPlans(), [
      { type: 'upsertPage', ref: 'plans', slug: 'offers', folder: '' },
      { type: 'upsertPage', ref: 'offers', slug: 'plans', folder: 'shop' }
    ]);
    const written = await saved(await withPlans(), [
      { type: 'upsertPage', ref: 'offers', slug: 'deals' },
      { type: 'upsertRedirect', from: '/offers', to: 'plans' }
    ]);

    expect(traded.redirects).toEqual([]);
    expect(written.redirects).toEqual([{ from: '/offers', to: 'plans' }]);
  });

  // Told of a redirect and, link by link, that a click on it lands on the 404 page, an agent set out to mend links that work.
  it('says the links to the old address once, as ones that work', async () => {
    const linked = await saved(await withPlans(), [
      ...['one', 'two'].map((ref): Operation => ({
        type: 'upsertElement',
        pageRef: 'plans',
        element: { ref, type: 'link', props: { mode: 'page', href: `/offers?from=${ref}`, content: ref } }
      }))
    ]);
    const { answer } = await saved(linked.next, [{ type: 'upsertPage', ref: 'offers', slug: 'deals' }]);
    const alone = await saved(linked.next, [{ type: 'upsertPage', ref: 'offers', slug: 'deals', redirect: false }]);
    const about = (lines: string[] = []) => lines.filter(line => line.includes('link-to-moved-address'));

    expect(linked.answer.errors).toBeUndefined();
    expect(JSON.stringify(answer.warnings)).not.toContain('page-path-unknown');
    expect(about(answer.suggestions)).toEqual([expect.stringContaining('/offers → /deals ("one", "two")')]);
    expect(JSON.stringify(alone.answer.warnings)).toContain('page-path-unknown');
    expect(about(alone.answer.suggestions)).toEqual([]);
  });

  it('takes the redirect away when it goes back', async () => {
    const moved = await saved(await withPlans(), [{ type: 'upsertPage', ref: 'offers', slug: 'deals' }]);
    const { answer, redirects } = await saved(moved.next, [{ type: 'upsertPage', ref: 'offers', slug: 'offers' }]);

    expect(redirects).toEqual([{ from: '/deals', to: 'offers' }]);
    expect(answer.warnings).toContainEqual("Redirect removed: /offers is a page's address again");
  });
});

describe('upsertRedirect and deleteRedirect', () => {
  it('names the page by its id, and replaces the one from that address', async () => {
    const space = await withPlans([{ from: '/pricing', to: 'offers' }]);
    const { answer, redirects } = await saved(space, [
      { type: 'upsertRedirect', from: '/Pricing', to: '/shop/plans', status: 301 }
    ]);

    expect(redirects).toEqual([{ from: '/Pricing', to: 'plans', status: 301 }]);
    expect(answer.summary).toEqual({ created: 0, updated: 1, deleted: 0 });
  });

  it('refuses one that goes nowhere, and says one a page covers', async () => {
    const space = await withPlans();
    const lost = await saved(space, [{ type: 'upsertRedirect', from: '/pricing', to: 'prices' }]);
    const covered = await saved(space, [{ type: 'upsertRedirect', from: '/offers', to: 'plans' }]);

    expect(lost.answer.errors).toMatchObject([{ code: 'missing', path: 'operations[0].to' }]);
    expect(covered.answer.warnings).toContainEqual(expect.stringContaining('the redirect is never used'));
  });

  it('removes one', async () => {
    const { redirects } = await saved(await withPlans([{ from: '/pricing', to: 'plans' }]), [
      { type: 'deleteRedirect', from: '/pricing' }
    ]);

    expect(redirects).toEqual([]);
  });
});
