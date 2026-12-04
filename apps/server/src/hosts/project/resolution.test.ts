import { describe, expect, it } from 'vitest';

import { projectResolution } from './resolution';

const domains: Record<string, string> = { 'book.lolanails.example': 'lola' };
const resolve = (hostname: string, publicUrl?: string) =>
  projectResolution({
    hostname,
    publicUrl,
    pluginNames: [],
    environment: 'production',
    findByDomain: host => Promise.resolve(domains[host])
  });

/**
 * A project serving tenants answered `lola.localhost` alone: deployed at `salons.example`, `lola.salons.example` was the
 * space's own front page, and a salon's own domain was nobody's.
 */
describe('which tenant a project’s host names', () => {
  it('is a sub-domain of this machine, or of the address the project is reached at', async () => {
    expect((await resolve('lola.localhost')).tenantHint).toEqual({ slug: 'lola', addressedBy: 'subdomain' });
    expect((await resolve('lola.salons.example', 'https://salons.example')).tenantHint).toEqual({
      slug: 'lola',
      addressedBy: 'subdomain'
    });
  });

  it('is a tenant’s own domain, as its store keeps it', async () => {
    expect((await resolve('book.lolanails.example', 'https://salons.example')).tenantHint).toEqual({
      slug: 'lola',
      addressedBy: 'domain'
    });
  });

  it('is none at the project’s own address, nor at a host nobody keeps', async () => {
    expect((await resolve('salons.example', 'https://salons.example')).tenantHint).toBeUndefined();
    expect((await resolve('localhost')).tenantHint).toBeUndefined();
    expect((await resolve('stranger.example', 'https://salons.example')).tenantHint).toBeUndefined();
    expect((await resolve('a.b.salons.example', 'https://salons.example')).tenantHint).toBeUndefined();
  });
});
