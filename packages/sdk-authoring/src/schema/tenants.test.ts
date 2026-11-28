import { describe, expect, it } from 'vitest';

import { authorSpace } from './index';

import type { SpaceSpec } from './index';

const space = (tenants: unknown): SpaceSpec => ({
  name: 'Multi-tenant app',
  permanentUrl: 'multi-tenant-app',
  // The point is what authoring does with a contract written wrong, so the shape is not the type's to enforce here.
  settings: { tenants } as SpaceSpec['settings'],
  pages: [{ id: 'home', name: 'Home', slug: '', body: [] }]
});

describe('authorSpace / tenants', () => {
  it('writes the contract a space declares for the businesses it serves', () => {
    const tenants = {
      brand: { primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true } },
      roles: { owner: ['tenantManage'] },
      signup: true
    };

    expect(authorSpace(space(tenants)).schema.settings.tenants).toEqual(tenants);
  });

  // Written wrong, a business's colour reads as the default for ever, and nothing says why.
  it('refuses a contract the runtime would misread, naming the field', () => {
    expect(() => authorSpace(space({ brand: { primary: { type: 'color', label: 'Main colour' } } }))).toThrow(
      /`settings.tenants.brand.primary` needs a `default` colour/u
    );
    expect(() => authorSpace(space({ brand: {}, roles: { owner: 'tenantManage' } }))).toThrow(
      /`settings.tenants.roles.owner`/u
    );
  });
});
