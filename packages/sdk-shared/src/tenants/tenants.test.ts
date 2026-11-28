import { describe, expect, it } from 'vitest';

import {
  brandOf,
  checkTenantBrand,
  checkTenantSlug,
  checkTenantsContract,
  headFieldOf,
  tenantCss,
  tenantIdentity,
  tenantTokens
} from '.';

import type { TenantsContract } from '.';

const contract: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Business name', default: 'Your business', head: 'title' },
    logo: { type: 'image', label: 'Logo', default: '/assets/logo.svg', head: 'icon' },
    primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true },
    font: { type: 'font', label: 'Typeface', options: ['Inter', 'DM Sans'], default: 'Inter', token: 'font-sans' },
    phone: { type: 'phone', label: 'Phone', pii: true }
  },
  roles: { owner: ['tenantManage', 'tenantBrand'], staff: ['ordersManage'] }
};

describe('the contract', () => {
  it('takes a contract written right', () => {
    expect(checkTenantsContract(contract)).toEqual({ ok: true, contract: contract });
  });

  it('takes a sign-up that waits to be reviewed, and refuses any other word for it', () => {
    expect(checkTenantsContract({ ...contract, signup: 'review' })).toMatchObject({ ok: true });
    expect(checkTenantsContract({ ...contract, signup: 'open' })).toMatchObject({
      ok: false,
      problem: expect.stringContaining("true, false or 'review'") as unknown
    });
  });

  it('says what is wrong, field by field, so it can be fixed from the message', () => {
    const problem = (value: unknown) => {
      const checked = checkTenantsContract(value);

      return checked.ok ? undefined : checked.problem;
    };

    expect(problem({ brand: { primary: { type: 'color', label: 'Main' } } })).toContain('needs a `default` colour');
    expect(problem({ brand: { Primary: { type: 'color', label: 'x', default: '#000' } } })).toContain('"Primary"');
    expect(problem({ brand: { font: { type: 'font', label: 'Type', options: [] } } })).toContain('offers no typefaces');
    expect(problem({ brand: { name: { type: 'text', label: 'Name', head: 'icon' } } })).toContain('`title`');
    expect(
      problem({
        brand: {
          a: { type: 'color', label: 'A', default: '#000', token: 'primary' },
          b: { type: 'color', label: 'B', default: '#000', token: 'primary' }
        }
      })
    ).toContain('both drive the token "primary"');
    expect(problem({ brand: {}, roles: { owner: [] } })).toContain('settings.tenants.roles.owner');
  });
});

describe('a slug', () => {
  it('is one DNS label without the platform separator', () => {
    expect(checkTenantSlug('acme-west').ok).toBe(true);
    expect(checkTenantSlug('a').ok).toBe(true);
    expect(checkTenantSlug('acme--west').ok).toBe(false);
    expect(checkTenantSlug('-acme').ok).toBe(false);
    expect(checkTenantSlug('Acme').ok).toBe(false);
    expect(checkTenantSlug('x'.repeat(41)).ok).toBe(false);
  });
});

describe("a tenant's brand", () => {
  it('takes a change whose every value passes its field, and null to go back to the default', () => {
    expect(checkTenantBrand(contract, { primary: '#0f766e', font: 'DM Sans', logo: null })).toEqual({
      ok: true,
      values: { primary: '#0f766e', font: 'DM Sans', logo: null }
    });
  });

  it('refuses the whole change, naming every problem, when one value is wrong', () => {
    const checked = checkTenantBrand(contract, { primary: '#7a7a7a', font: 'Comic Sans', slogan: 'x' });

    expect(checked.ok).toBe(false);
    expect(checked.ok ? [] : checked.problems).toEqual([
      expect.stringContaining('no text reads on #7a7a7a'),
      expect.stringContaining('"Comic Sans" is not offered'),
      expect.stringContaining('"slogan" is not something this site lets a business brand')
    ]);
  });

  it('refuses a picture that leaves the site or is not https', () => {
    expect(checkTenantBrand(contract, { logo: '//evil.example/x.png' }).ok).toBe(false);
    expect(checkTenantBrand(contract, { logo: 'http://example.com/x.png' }).ok).toBe(false);
    expect(checkTenantBrand(contract, { logo: 'https://cdn.example.com/x.png' }).ok).toBe(true);
  });

  /** A product's next version must never break a business: new fields default, dropped ones are left behind. */
  it('reads every declared field, a default where the tenant has none or an old value no longer passes', () => {
    const brand = brandOf(contract, { primary: '#0f766e', font: 'Papyrus', retired: 'x' });

    expect(brand).toEqual({
      name: 'Your business',
      logo: '/assets/logo.svg',
      primary: '#0f766e',
      font: 'Inter'
    });
  });

  it('drives the tokens it names, with a scale and the text that reads on it', () => {
    const tokens = tenantTokens(contract, brandOf(contract, { primary: '#0f766e' }));

    expect(tokens.color).toMatchObject({
      primary: '#0f766e',
      'primary-500': '#0f766e',
      'primary-foreground': '#ffffff'
    });
    expect(Object.keys(tokens.color ?? {})).toHaveLength(13);
    expect(tokens.custom).toEqual({ 'font-sans': '"Inter", sans-serif' });
  });

  it('writes its tokens over the space’s, and nothing can close the style it is written into', () => {
    const css = tenantCss(contract, brandOf(contract, { primary: '#0f766e' }));

    expect(css).toContain(':root {');
    expect(css).toContain('--primary: #0f766e;');
    expect(
      tenantCss(
        { brand: { font: { type: 'font', label: 'F', options: ['</style><b>'], token: 'f' } } },
        { font: '</style><b>' }
      )
    ).not.toContain('</style>');
    expect(tenantCss({ brand: {} }, {})).toBe('');
  });

  it('names the field the head takes', () => {
    expect(headFieldOf(contract, 'title')).toBe('name');
    expect(headFieldOf(contract, 'image')).toBeUndefined();
  });
});

describe("a tenant's head", () => {
  it("puts the tenant's brand over the space's identity, as the contract says", () => {
    const identity = { siteName: 'The product', favicon: '/favicon.svg', shareImage: '/share.png', language: 'en' };

    expect(
      tenantIdentity(identity, contract, { name: 'Acme', brand: { name: 'Acme Store', logo: '/t/acme.png' } })
    ).toEqual({
      siteName: 'Acme Store',
      favicon: '/t/acme.png',
      shareImage: '/share.png',
      language: 'en'
    });
    expect(tenantIdentity(identity, contract, undefined)).toBe(identity);
    expect(tenantIdentity(identity, { brand: {} }, { name: 'Acme', brand: {} }).siteName).toBe('Acme');
  });
});
