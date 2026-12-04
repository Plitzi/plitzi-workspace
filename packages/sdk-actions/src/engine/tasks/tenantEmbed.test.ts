import { describe, expect, it } from 'vitest';

import { tenantEmbedTasks } from './tenantEmbed';
import { context, ON_ACME, user } from './tests/tenantFakes';

import type { ActionTaskContext } from '../types';

const setEmbedSites = (sites: unknown, ctx: ActionTaskContext) => {
  const task = tenantEmbedTasks.find(entry => entry.action === 'setEmbedSites');
  if (!task) {
    throw new Error('tenant.setEmbedSites is not registered');
  }

  return task.run({ sites }, ctx);
};

describe('tenant.setEmbedSites', () => {
  it('keeps the sites that may frame the tenant’s pages, each as its origin, and answers the tenant', async () => {
    const { ctx, calls, logs } = context({ ...ON_ACME, user: user(['tenantManage']) });
    const answer = await setEmbedSites('https://AcmeNails.example/book, https://www.acmenails.example', ctx);

    expect(calls.embedded).toEqual([
      { tenantId: '1', sites: ['https://acmenails.example', 'https://www.acmenails.example'] }
    ]);
    expect(answer).toMatchObject({
      tenant: { embedSites: ['https://acmenails.example', 'https://www.acmenails.example'] }
    });
    expect(logs).toEqual([
      'The tenant "acme" may now be framed by https://acmenails.example, https://www.acmenails.example'
    ]);
  });

  it('takes a list as one too, drops what is said twice, and an empty one frames it nowhere', async () => {
    const { ctx, calls, logs } = context({ ...ON_ACME, user: user(['tenantManage']) });
    await setEmbedSites(['https://a.example', 'https://a.example/'], ctx);
    await setEmbedSites([], ctx);

    expect(calls.embedded).toEqual([
      { tenantId: '1', sites: ['https://a.example'] },
      { tenantId: '1', sites: [] }
    ]);
    expect(logs.at(-1)).toBe('The tenant "acme" may be framed by no site of its own');
  });

  it('takes http only for a site on this machine, while it is being made', async () => {
    const { ctx, calls } = context({ ...ON_ACME, user: user(['tenantManage']) });
    await setEmbedSites('http://localhost:8096, http://127.0.0.1:8096', ctx);

    expect(calls.embedded).toEqual([{ tenantId: '1', sites: ['http://localhost:8096', 'http://127.0.0.1:8096'] }]);
  });

  it('refuses what is not a site’s origin — saving none of them — and says what to write', async () => {
    const ctx = context({ ...ON_ACME, user: user(['tenantManage']) }).ctx;
    for (const sites of [
      'acmenails.example',
      'http://acmenails.example',
      'https://*.acmenails.example',
      '*',
      'ftp://x.example'
    ]) {
      await expect(setEmbedSites(sites, ctx)).rejects.toThrow(/is not a site's address: write it as https:\/\//);
    }

    const many = Array.from({ length: 11 }, (_, index) => `https://site${String(index)}.example`);
    await expect(setEmbedSites(many, ctx)).rejects.toThrow('10 sites at most');
  });

  it('refuses whoever does not hold tenantManage, and a page that is no tenant’s', async () => {
    await expect(setEmbedSites([], context({ ...ON_ACME, user: user(['tenantBrand']) }).ctx)).rejects.toThrow(
      'Missing permissions: tenantManage'
    );
    await expect(setEmbedSites([], context({ user: user(['tenantManage']) }).ctx)).rejects.toThrow(/tenant/);
  });
});
