import { describe, expect, it, vi } from 'vitest';

import { maintainedSpace, projectMaintenance } from './maintenance';

import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Element } from '@plitzi/sdk-shared';

const page = (id: string, attributes: Record<string, unknown>): Element => ({
  id,
  attributes: { name: id, ...attributes },
  definition: { type: 'page', label: id, rootId: id, items: [], styleSelectors: { base: '' } }
});

const space = (...pages: Element[]) => ({
  schema: { flat: Object.fromEntries(pages.map(each => [each.id, each])), pages: pages.map(each => each.id) }
});

describe('a project’s space under maintenance (serverOptions.spaceMaintenance)', () => {
  it('is none where the project asks none, or says it is off', () => {
    const plain = space(page('home', { slug: '' }));

    expect(projectMaintenance(undefined, plain)).toBeUndefined();
    expect(projectMaintenance(false, plain)).toBeUndefined();
    // Off, said as the environment says it: nothing else is read, nor refused.
    expect(projectMaintenance({ enabled: false, until: 'soon' }, plain)).toBeUndefined();
  });

  it('is on with `true` alone, and reads a value the environment left empty as unsaid', () => {
    const withPage = space(page('closed', { pageType: 'maintenance' }));

    expect(projectMaintenance(true, withPage)).toEqual({ since: expect.any(String) as string });
    expect(projectMaintenance({ enabled: true, message: ' ', until: '' }, withPage)).toEqual({
      since: expect.any(String) as string
    });
  });

  it('begins as the server starts, saying what visitors read and when it is expected back', () => {
    const maintenance = projectMaintenance(
      { enabled: true, message: 'Moving the oven', until: '2026-12-06T18:00:00Z' },
      space(page('home', { slug: '' }), page('closed', { pageType: 'maintenance' }))
    );

    expect(maintenance).toMatchObject({ message: 'Moving the oven', until: '2026-12-06T18:00:00.000Z' });
  });

  it('refuses to start without the space’s maintenance page, on a space read from Plitzi, and on an end that is no date', () => {
    expect(() => projectMaintenance(true, space(page('home', { slug: '' })))).toThrow(
      /the space has no maintenance page/
    );
    expect(() => projectMaintenance(true, 'cloud')).toThrow(/plitzi space maintenance on/);
    expect(() =>
      projectMaintenance({ enabled: true, until: 'soon' }, space(page('closed', { pageType: 'maintenance' })))
    ).toThrow(/is a date and time/);
  });

  it('is said by every resolution and to every run, the resolution keeping what it carries besides', async () => {
    const withTenants = vi.fn();
    const resolve = Object.assign(
      (req: SSRRequest) =>
        Promise.resolve({ spaceId: req.hostname === 'bakery.example' ? 1 : 2, environment: 'main' as const }),
      { withTenants }
    );
    const maintenance = { since: '2026-12-05T10:00:00.000Z', message: 'Moving the oven' };
    // Only what the resolution reads of a request.
    const request = { hostname: 'bakery.example' } as SSRRequest;
    const maintained = maintainedSpace({ resolve, document: () => Promise.resolve(undefined) }, maintenance);

    expect(await maintained.resolve(request)).toEqual({ spaceId: 1, environment: 'main', maintenance });
    expect(await maintained.maintenance?.(1, 'main')).toBe(maintenance);
    expect(maintained.resolve.withTenants).toBe(withTenants); // the property kept
    expect(maintainedSpace({ resolve }, undefined).resolve).toBe(resolve);
  });
});
