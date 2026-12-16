import { describe, expect, it } from 'vitest';

import { hostingChanged, recordHost } from './helpers';

import type { SpaceTarget } from '@plitzi/sdk-shared';

const target = (extra: Partial<SpaceTarget>): SpaceTarget =>
  ({
    mode: 'static',
    provider: 'cloudflare-pages',
    config: { project: 'cafe', basePath: '' },
    credential: { identifier: 'cf-1', name: 'Cloudflare' },
    bucket: null,
    ...extra
  }) as SpaceTarget;

describe('hostingChanged', () => {
  const kept = target({});
  const form = {
    mode: 'static' as const,
    provider: 'cloudflare-pages',
    values: { project: 'cafe', basePath: '' },
    fieldKeys: ['project', 'basePath'],
    credential: 'cf-1'
  };

  it('says nothing changed for the domain as it is kept', () => {
    expect(hostingChanged(kept, form)).toBe(false);
  });

  it('sees a mode, a provider, a setting or a credential that differs', () => {
    expect(hostingChanged(kept, { ...form, mode: 'ssr' })).toBe(true);
    expect(hostingChanged(kept, { ...form, provider: 'netlify' })).toBe(true);
    expect(hostingChanged(kept, { ...form, values: { ...form.values, project: 'shop' } })).toBe(true);
    expect(hostingChanged(kept, { ...form, credential: 'cf-2' })).toBe(true);
  });

  // A setting the chosen provider does not show is never saved: typing in it changes nothing.
  it('reads only the settings the form shows', () => {
    expect(hostingChanged(kept, { ...form, values: { ...form.values, other: 'x' } })).toBe(false);
  });

  it('takes Plitzi’s servers as having no provider', () => {
    const ssr = target({ mode: 'ssr', provider: 'ssr', config: null, credential: null });

    expect(hostingChanged(ssr, { mode: 'ssr', provider: 'netlify', values: {}, fieldKeys: [] })).toBe(false);
  });
});

describe('recordHost', () => {
  it('names a record as a DNS provider’s form wants it', () => {
    expect(recordHost('_plitzi.www.cafe.com', 'www.cafe.com')).toBe('_plitzi.www');
    expect(recordHost('cafe.com', 'cafe.com')).toBe('@');
    expect(recordHost('other.net', 'cafe.com')).toBe('other.net');
  });
});
