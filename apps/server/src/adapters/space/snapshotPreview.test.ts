import { createHmac } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import {
  isBranchAddress,
  parsePreviewLabel,
  PREVIEW_KEY_LENGTH,
  previewLabel,
  snapshotPreview
} from './snapshotPreview';

import type { BranchAddress, PreviewAddress, SnapshotAddress } from './snapshotPreview';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';

const request = (hostname: string): SSRRequest => ({ hostname, query: {}, headers: {} }) as SSRRequest;

const keyOf = (address: PreviewAddress): string =>
  createHmac('sha256', 'secret')
    .update(
      isBranchAddress(address)
        ? `${String(address.spaceId)}:branch:${address.branch}`
        : `${String(address.spaceId)}:${address.environment}:${String(address.revision)}`
    )
    .digest('hex')
    .slice(0, PREVIEW_KEY_LENGTH);

const ACME: SnapshotAddress = { spaceId: 4242, environment: 'production', revision: 12 };

const SPRING: BranchAddress = { spaceId: 4242, branch: 'spring-menu' };

const ACME_ID = (4242).toString(36);

describe('a snapshot’s preview address', () => {
  it('names the snapshot and its key after the space’s whole name, and no id', () => {
    const label = previewLabel('acme', ACME, keyOf(ACME));

    expect(label).toBe(`acme--r12-production-${keyOf(ACME)}`);
    expect(parsePreviewLabel(label)).toEqual({
      space: { name: 'acme' },
      environment: 'production',
      revision: 12,
      key: keyOf(ACME)
    });
  });

  it('cuts a name it cannot carry whole and names the space by its id, dropping one that would read as punycode', () => {
    const long = previewLabel('a'.repeat(63), ACME, keyOf(ACME));

    expect(long.length).toBeLessThanOrEqual(63);
    expect(long.endsWith(`-r12-production--${ACME_ID}-${keyOf(ACME)}`)).toBe(true);
    expect(parsePreviewLabel(long)).toMatchObject({ space: { spaceId: 4242 }, revision: 12 });

    // `xn-` is cut to `xn`, and `xn--…` opens an internationalised label.
    expect(previewLabel('xn-', ACME, keyOf(ACME))).toBe(`r12-production--${ACME_ID}-${keyOf(ACME)}`);
    // A name changed by what a label holds would name another space: the id names it.
    expect(previewLabel('Acme', ACME, keyOf(ACME))).toBe(`acme--r12-production--${ACME_ID}-${keyOf(ACME)}`);
  });

  it('names a branch the same way, its name read whole even with words that look like a snapshot', () => {
    const label = previewLabel('acme', SPRING, keyOf(SPRING));
    expect(label).toBe(`acme--b-spring-menu-${keyOf(SPRING)}`);
    expect(parsePreviewLabel(label)).toEqual({ space: { name: 'acme' }, branch: 'spring-menu', key: keyOf(SPRING) });

    const tricky: BranchAddress = { spaceId: 4242, branch: 'r12-production-x' };
    expect(parsePreviewLabel(previewLabel('my--shop', tricky, keyOf(tricky)))).toEqual({
      space: { spaceId: 4242 },
      branch: 'r12-production-x',
      key: keyOf(tricky)
    });
    const longest: BranchAddress = { spaceId: 2_000_000_000, branch: 'a'.repeat(40) };
    const cut = previewLabel('a-long-shop-name', longest, keyOf(longest));
    expect(cut.length).toBeLessThanOrEqual(63);
    expect(parsePreviewLabel(cut)).toMatchObject({ space: { spaceId: 2_000_000_000 }, branch: 'a'.repeat(40) });
  });

  it('carries a long name whole beside a short branch: 54 characters', () => {
    const name = 'a-shop-with-a-rather-long-permanent-url-x';
    const label = previewLabel(name, { spaceId: 1, branch: 'faq' }, '12345678');

    expect(label).toBe(`${name}--b-faq-12345678`);
    expect(parsePreviewLabel(label)).toMatchObject({ space: { name } });
  });

  it('is not one for a label of another shape', () => {
    expect(parsePreviewLabel('acme')).toBeUndefined();
    expect(parsePreviewLabel('acme--r12-main-abcdefab')).toBeUndefined();
    expect(parsePreviewLabel('acme--b-spring---menu-abcdefab')).toBeUndefined();
    // Nothing names the space: no name, no id.
    expect(parsePreviewLabel('b-spring-menu-abcdefab')).toBeUndefined();
  });
});

describe('snapshotPreview', () => {
  const find = vi.fn((spaceId: number) => Promise.resolve(spaceId === 4242 ? { spaceId } : undefined));
  const spaceIdOf = vi.fn((name: string) => Promise.resolve(name === 'acme' ? 4242 : name === 'gone' ? 7 : undefined));
  const resolver = snapshotPreview({ suffix: 'plitzi.app', keyOf, spaceIdOf, find });

  it('serves the snapshot its address names, its space found by name, never for search', async () => {
    const host = `${previewLabel('acme', ACME, keyOf(ACME))}.plitzi.app`;

    expect(await resolver(request(host))).toEqual({ ...ACME, noindex: true });
    expect(spaceIdOf).toHaveBeenLastCalledWith('acme');
  });

  it('serves a branch over the draft — its documents, the draft’s code and data — never for search', async () => {
    const host = `${previewLabel('acme', SPRING, keyOf(SPRING))}.plitzi.app`;

    expect(await resolver(request(host))).toEqual({
      spaceId: 4242,
      environment: 'main',
      revision: 0,
      documents: 'branch:spring-menu',
      noindex: true
    });
  });

  it('serves one named by its id without asking its name', async () => {
    spaceIdOf.mockClear();
    const host = `${previewLabel('a'.repeat(60), ACME, keyOf(ACME))}.plitzi.app`;

    expect(await resolver(request(host))).toEqual({ ...ACME, noindex: true });
    expect(spaceIdOf).not.toHaveBeenCalled();
  });

  it('answers a wrong key — or another space’s name with this key — as a space that does not exist', async () => {
    find.mockClear();
    const wrong = `${previewLabel('acme', ACME, 'a'.repeat(PREVIEW_KEY_LENGTH))}.plitzi.app`;
    const elsewhere = `${previewLabel('gone', ACME, keyOf(ACME))}.plitzi.app`;
    const nobody = `${previewLabel('nobody', ACME, keyOf(ACME))}.plitzi.app`;

    for (const host of [wrong, elsewhere, nobody]) {
      expect(await resolver(request(host))).toEqual({ refuse: { code: 404, message: 'Space not found' } });
    }

    expect(find).not.toHaveBeenCalled();
  });

  it('answers 404 for a space the deployment does not serve', async () => {
    const gone = { ...ACME, spaceId: 7 };
    const host = `${previewLabel('gone', gone, keyOf(gone))}.plitzi.app`;

    expect(await resolver(request(host))).toEqual({ refuse: { code: 404, message: 'Space not found' } });
  });

  it('is behind every Site password its space’s addresses ask for', async () => {
    const credentials = [
      { provider: 'ssr', data: { user: 'ana', pass: 'secret' } },
      { provider: 'ssr', data: { user: 'bea', pass: 'other' } }
    ];
    const guarded = snapshotPreview({
      suffix: 'plitzi.app',
      keyOf,
      spaceIdOf,
      find: spaceId => Promise.resolve({ spaceId, credentials })
    });
    const host = `${previewLabel('acme', ACME, keyOf(ACME))}.plitzi.app`;

    expect(await guarded(request(host))).toEqual({ ...ACME, noindex: true, credentials });
  });

  it('leaves every other sub-domain to the resolvers after it', async () => {
    expect(await resolver(request('acme.plitzi.app'))).toBeUndefined();
    expect(await resolver(request(`deep.${previewLabel('acme', ACME, keyOf(ACME))}.plitzi.app`))).toBeUndefined();
    expect(await resolver(request('example.com'))).toBeUndefined();
  });
});
