import { describe, expect, it } from 'vitest';

import { buildSpace, capturing, checkBatch } from './helpers';
import { readResource } from '../resources';
import { apply } from '../tools';

import type { Space } from '../helpers';
import type { AIPageSkeleton } from '../types';

const DRAFT = { environment: 'main' } as const;

describe('what an MCP page says in its head', () => {
  const read = (space: Space) => readResource(space, DRAFT, 'plitzi://schema/main/pages/home')?.data as AIPageSkeleton;

  it('is written, read back, kept when left out, and taken away with null', async () => {
    const cap = capturing(buildSpace());
    const home = { type: 'upsertPage' as const, ref: 'home' };
    expect(read(buildSpace()).seoTitle).toBeUndefined();

    const head = {
      seoTitle: 'Coffee in Porto',
      seoDescription: 'Three farms, one cup.',
      seoImage: '/og/home.png',
      seoImageAlt: 'A cup of coffee'
    };
    await apply({ operations: [{ ...home, ...head }] }, buildSpace(), cap.persisters);
    expect(read(cap.saved())).toMatchObject(head);
    expect(cap.saved().schema.flat.home.attributes).toMatchObject({ seoEnabled: true, seoPageTitle: head.seoTitle });

    await apply({ operations: [{ ...home, label: 'Start', seoImage: null }] }, cap.saved(), cap.persisters);
    expect(read(cap.saved())).toMatchObject({ label: 'Start', seoTitle: head.seoTitle });
    expect(read(cap.saved()).seoImage).toBeUndefined();
    expect(read(cap.saved()).seoImageAlt).toBeUndefined();

    await apply({ operations: [{ ...home, seoTitle: null, seoDescription: null }] }, cap.saved(), cap.persisters);
    expect(cap.saved().schema.flat.home.attributes.seoEnabled).toBe(false);
  });

  it('never publishes the builder’s placeholders, and leaves a page that says nothing alone', async () => {
    const space = buildSpace();
    Object.assign(space.schema.flat.home.attributes, {
      seoEnabled: false,
      seoPageTitle: 'Title',
      seoPageDescription: 'Description'
    });
    const cap = capturing(space);
    await apply({ operations: [{ type: 'upsertPage', ref: 'home', label: 'Start' }] }, space, cap.persisters);
    expect(cap.saved().schema.flat.home.attributes.seoEnabled).toBe(false);

    await apply({ operations: [{ type: 'upsertPage', ref: 'home', seoTitle: 'Hi' }] }, cap.saved(), cap.persisters);
    expect(read(cap.saved())).toMatchObject({ seoTitle: 'Hi' });
    expect(cap.saved().schema.flat.home.attributes).not.toHaveProperty('seoPageDescription');
  });

  it('is written on a new page too, and refused in the authoring’s words', async () => {
    const cap = capturing(buildSpace());
    await apply(
      { operations: [{ type: 'upsertPage', ref: 'menu', seoTitle: 'Menu', robots: 'noindex' }] },
      buildSpace(),
      cap.persisters
    );
    expect(cap.saved().schema.flat.menu.attributes).toMatchObject({ seoPageTitle: 'Menu', seoRobots: 'noindex' });

    const wrong = checkBatch({ operations: [{ type: 'upsertPage', ref: 'home', seoImage: 'og.png' }] }, buildSpace());
    expect(wrong.valid).toBe(false);
    expect(wrong.errors[0]).toMatchObject({ code: 'bad-value', path: expect.stringContaining('seoImage') as string });
  });
});
