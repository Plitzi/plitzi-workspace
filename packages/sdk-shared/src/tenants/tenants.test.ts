import { describe, expect, it } from 'vitest';

import {
  brandOf,
  checkTenantBrand,
  featureIncluded,
  checkTenantSlug,
  checkTenantsContract,
  headFieldOf,
  tenantCss,
  extraSeatsProblem,
  pricedWithSeats,
  tenantBillingOf,
  tenantBillingStatusAt,
  tenantFeaturesOf,
  tenantIdentity,
  tenantPlanOf,
  tenantSeatsOf,
  tenantSuspensionOf,
  tenantTokens
} from '.';

import type { TenantsContract } from '.';

const contract: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Name', default: 'Untitled', head: 'title' },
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
      expect.stringContaining('"slogan" is not something this site lets a tenant brand')
    ]);
  });

  it('refuses a picture that leaves the site or is not https', () => {
    expect(checkTenantBrand(contract, { logo: '//evil.example/x.png' }).ok).toBe(false);
    expect(checkTenantBrand(contract, { logo: 'http://example.com/x.png' }).ok).toBe(false);
    expect(checkTenantBrand(contract, { logo: 'https://cdn.example.com/x.png' }).ok).toBe(true);
  });

  /** A product's next version must never break a tenant: new fields default, dropped ones are left behind. */
  it('reads every declared field, a default where the tenant has none or an old value no longer passes', () => {
    const brand = brandOf(contract, { primary: '#0f766e', font: 'Papyrus', retired: 'x' });

    expect(brand).toEqual({
      name: 'Untitled',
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

/** A space that sells its tenants plans: payments come with Standard, and the look offers choices. */
const sold: TenantsContract = {
  brand: {
    name: { type: 'text', label: 'Name', default: 'Untitled' },
    background: { type: 'color', label: 'Page background', default: '#fafaf9', token: 'page' },
    pattern: { type: 'image', label: 'Background picture', token: 'page-image' },
    corners: {
      type: 'choice',
      label: 'Corners',
      default: 'round',
      token: 'radius',
      options: [
        { value: 'square', label: 'Square', css: '0px' },
        { value: 'round', label: 'Rounded', css: '12px' },
        { value: 'pill', label: 'Pill', css: '999px' }
      ]
    },
    layout: {
      type: 'choice',
      label: 'Booking layout',
      default: 'split',
      options: [
        { value: 'split', label: 'Side by side' },
        { value: 'stacked', label: 'One under the other' }
      ]
    },
    payLink: { type: 'url', label: 'Payment link', feature: 'payments' }
  },
  plans: {
    free: { label: 'Free', features: [], default: true },
    standard: { label: 'Standard', features: ['payments'] },
    pro: { label: 'Pro', features: ['payments', 'customDomain'] }
  },
  secrets: { stripeKey: { label: 'Stripe secret key', feature: 'payments' } }
};

/**
 * Plans a tenant pays for itself: each priced, the default free, and the space's payment account named — refused
 * otherwise, since a priced plan with nothing to charge it through could only be given away.
 */
describe('priced plans', () => {
  const priced: TenantsContract = {
    ...sold,
    plans: {
      free: { label: 'Free', features: [], default: true },
      standard: {
        label: 'Standard',
        features: ['payments'],
        price: { amount: 12, currency: 'EUR', interval: 'month' }
      },
      pro: {
        label: 'Pro',
        features: ['payments', 'customDomain'],
        price: { amount: 240, currency: 'EUR', interval: 'year' }
      }
    },
    billing: { provider: 'stripe', credential: 'billing' }
  };
  const problemOf = (contract: unknown): string => {
    const checked = checkTenantsContract(contract);

    return checked.ok ? '' : checked.problem;
  };

  it('takes plans with a price and the payment account they are charged through', () => {
    expect(checkTenantsContract(priced)).toEqual({ ok: true, contract: priced });
  });

  it('refuses a price with nothing to charge it through, and a provider it does not know', () => {
    expect(problemOf({ ...priced, billing: undefined })).toContain('names no payment account');
    // Chosen before any plan is priced: unused, never refused — the builder sets one, then the other.
    expect(checkTenantsContract({ ...sold, billing: { provider: 'stripe', credential: 'billing' } }).ok).toBe(true);
    expect(problemOf({ ...priced, billing: { provider: 'square', credential: 'billing' } })).toContain(
      "'stripe', 'paypal', 'paddle'"
    );
    expect(problemOf({ ...priced, billing: { provider: 'stripe', credential: ' ' } })).toContain(
      '`settings.tenants.billing`'
    );
  });

  it('takes any amount of two decimals — 4.10 and 9.10 too, which a float writes 409.99999…', () => {
    const plans = {
      ...priced.plans,
      standard: {
        label: 'Standard',
        features: ['payments'],
        price: { amount: 4.1, currency: 'EUR', interval: 'month' }
      },
      pro: { label: 'Pro', features: ['payments'], price: { amount: 9.1, currency: 'EUR', interval: 'month' } }
    };
    expect(problemOf({ ...priced, plans })).toBe('');
  });

  it('refuses a priced default: where a tenant starts costs nothing', () => {
    const plans = {
      ...priced.plans,
      free: { label: 'Free', features: [], default: true, price: { amount: 1, currency: 'EUR', interval: 'month' } }
    };
    expect(problemOf({ ...priced, plans })).toContain('is the default and has a `price`');
  });

  it.each([
    [{ amount: 0, currency: 'EUR', interval: 'month' }, 'more than 0'],
    [{ amount: 9.999, currency: 'EUR', interval: 'month' }, 'two decimals'],
    [{ amount: 4.123, currency: 'EUR', interval: 'month' }, 'two decimals'],
    [{ amount: '12', currency: 'EUR', interval: 'month' }, 'more than 0'],
    [{ amount: 12, currency: 'eur', interval: 'month' }, 'ISO 4217'],
    [{ amount: 12, currency: 'EUR', interval: 'week' }, "'month' or 'year'"],
    ['12 EUR', '`{ amount: 12']
  ])('refuses the price %j', (price, said) => {
    const plans = { ...priced.plans, standard: { label: 'Standard', features: ['payments'], price } };
    expect(problemOf({ ...priced, plans })).toContain(said);
  });
});

describe('seats', () => {
  const seated: TenantsContract = {
    ...sold,
    plans: {
      free: { label: 'Free', features: [], default: true, seats: { included: 1 } },
      standard: {
        label: 'Standard',
        features: ['payments'],
        price: { amount: 19, currency: 'EUR', interval: 'month' },
        seats: { included: 5, price: 4.1, most: 20 }
      },
      pro: {
        label: 'Pro',
        features: ['payments', 'customDomain'],
        price: { amount: 39, currency: 'EUR', interval: 'month' }
      }
    },
    billing: { provider: 'stripe', credential: 'billing' }
  };
  const problemOf = (contract: unknown): string => {
    const checked = checkTenantsContract(contract);

    return checked.ok ? '' : checked.problem;
  };
  const standard = {
    label: 'Standard',
    features: ['payments'],
    price: { amount: 19, currency: 'EUR', interval: 'month' as const },
    seats: { included: 5, price: 4.1, most: 20 }
  };

  it('takes a plan that holds people, and one that sells more of them', () => {
    expect(checkTenantsContract(seated)).toEqual({ ok: true, contract: seated });
  });

  it.each([
    [{ included: 0 }, 'one at least'],
    [{ included: 2.5 }, 'one at least'],
    [{ included: 5, most: 9 }, 'no seat past those it includes without one'],
    [{ included: 5, price: 0, most: 9 }, 'more than 0'],
    [{ included: 5, price: 4 }, 'more than the 5 it includes'],
    [{ included: 5, price: 4, most: 5 }, 'more than the 5 it includes']
  ])('refuses the seats %j', (seats, said) => {
    const plans = { ...seated.plans, standard: { ...standard, seats } };
    expect(problemOf({ ...seated, plans })).toContain(said);
  });

  it('refuses seats sold on a plan with no price', () => {
    const plans = {
      ...seated.plans,
      free: { label: 'Free', features: [], default: true, seats: { included: 1, price: 3, most: 2 } }
    };
    expect(problemOf({ ...seated, plans })).toContain('prices a seat on a plan with no `price`');
  });

  it('counts those a plan includes and those bought for it — never past its most, never another plan’s', () => {
    expect(tenantSeatsOf(seated, null, null)).toBe(1);
    expect(tenantSeatsOf(seated, 'standard', { plan: 'standard', seats: 3 })).toBe(8);
    expect(tenantSeatsOf(seated, 'standard', { plan: 'standard', seats: 40 })).toBe(20);
    expect(tenantSeatsOf(seated, 'standard', { plan: 'pro', seats: 3 })).toBe(5);
    expect(tenantSeatsOf(seated, 'pro', null)).toBeUndefined();
    expect(tenantSeatsOf(sold, 'standard', null)).toBeUndefined();
  });

  it('charges each seat on top of the plan, in cents', () => {
    expect(pricedWithSeats(standard, 0)).toEqual({ price: standard.price });
    expect(pricedWithSeats(standard, 3)).toEqual({ price: { ...standard.price, amount: 31.3 } });
    expect(pricedWithSeats(standard, 16)).toEqual({
      problem: 'The Standard plan holds 20 people at most — 5 included and 15 more to buy'
    });
    expect(extraSeatsProblem({ label: 'Pro', features: [] }, 1)).toBe(
      'The Pro plan sells no seats past the ones it holds: a plan above holds more'
    );
    expect(extraSeatsProblem({ label: 'Pro', features: [] }, -1)).toBe('-1 is not a number of seats: 0, 1, 2…');
  });
});

describe("a tenant's subscription", () => {
  it('is read as a store keeps it, a manual one and its seats too — or none, when it is not one', () => {
    const kept = {
      provider: 'manual',
      plan: 'standard',
      subscription: 'manual:1',
      status: 'active',
      renewsAt: 100,
      seats: 2
    };
    const { seats: _bought, ...unseated } = kept;
    expect(tenantBillingOf(kept)).toEqual(kept);
    // None bought, or a count that is not one: it holds what its plan includes.
    expect(tenantBillingOf({ ...kept, seats: 0 })).toEqual(unseated);
    expect(tenantBillingOf({ ...kept, seats: -1 })).toEqual(unseated);
    expect(tenantBillingOf({ ...kept, provider: 'square' })).toBeNull();
    expect(tenantBillingOf('active')).toBeNull();
  });

  it('is overdue past the day it was paid by hand until — what a provider says stands as it said it', () => {
    const manual = {
      provider: 'manual' as const,
      plan: 'pro',
      subscription: 'manual:1',
      status: 'active' as const,
      renewsAt: 100
    };
    expect(tenantBillingStatusAt(manual, 99)).toBe('active');
    expect(tenantBillingStatusAt(manual, 100)).toBe('past_due');
    expect(tenantBillingStatusAt({ ...manual, provider: 'stripe' }, 200)).toBe('active');
    expect(tenantBillingStatusAt({ ...manual, status: 'canceled' }, 200)).toBe('canceled');
  });
});

describe('plans, choices and secrets', () => {
  it('takes a contract that sells plans, offers choices and keeps secrets', () => {
    expect(checkTenantsContract(sold)).toEqual({ ok: true, contract: sold });
  });

  it('refuses plans with no default or two, a feature no plan sells, and a choice with nothing to choose', () => {
    const without = { ...sold, plans: { free: { label: 'Free', features: [] } } };
    expect(checkTenantsContract(without)).toMatchObject({
      ok: false,
      problem: expect.stringContaining('no `default`') as unknown
    });

    const two = {
      ...sold,
      plans: { ...sold.plans, standard: { label: 'Standard', features: ['payments'], default: true } }
    };
    expect(checkTenantsContract(two)).toMatchObject({
      ok: false,
      problem: expect.stringContaining('free and standard') as unknown
    });

    const unsold = {
      ...sold,
      brand: { ...sold.brand, payLink: { type: 'url', label: 'Payment link', feature: 'reviews' } }
    };
    expect(checkTenantsContract(unsold)).toMatchObject({
      ok: false,
      problem: expect.stringContaining('"reviews", which no plan') as unknown
    });

    const lonely = {
      brand: { corners: { type: 'choice', label: 'Corners', default: 'a', options: [{ value: 'a', label: 'A' }] } }
    };
    expect(checkTenantsContract(lonely)).toMatchObject({
      ok: false,
      problem: expect.stringContaining('two or more') as unknown
    });
  });

  // A choice's CSS is written into the page's style: what it may be is a value, never what closes the declaration.
  it('refuses a choice whose CSS could leave its declaration, or a token one of its options sets nothing for', () => {
    const escape = {
      brand: {
        corners: {
          type: 'choice',
          label: 'Corners',
          default: 'a',
          token: 'radius',
          options: [
            { value: 'a', label: 'A', css: '0px' },
            { value: 'b', label: 'B', css: '1px; } body { display: none' }
          ]
        }
      }
    };
    expect(checkTenantsContract(escape)).toMatchObject({
      ok: false,
      problem: expect.stringContaining('80 characters') as unknown
    });

    const silent = {
      brand: {
        corners: {
          type: 'choice',
          label: 'Corners',
          default: 'a',
          token: 'radius',
          options: [
            { value: 'a', label: 'A', css: '0px' },
            { value: 'b', label: 'B' }
          ]
        }
      }
    };
    expect(checkTenantsContract(silent)).toMatchObject({
      ok: false,
      problem: expect.stringContaining('says no `css`') as unknown
    });
    expect(checkTenantsContract({ brand: { phone: { type: 'phone', label: 'Phone', token: 'x' } } })).toMatchObject({
      ok: false,
      problem: expect.stringContaining('drives no token') as unknown
    });
  });

  it('puts a tenant on its plan, or the default when it has none or one no longer sold', () => {
    expect([tenantPlanOf(sold, 'standard'), tenantPlanOf(sold, null), tenantPlanOf(sold, 'gold')]).toEqual([
      'standard',
      'free',
      'free'
    ]);
    expect(tenantFeaturesOf(sold, 'pro')).toEqual(['payments', 'customDomain']);
    expect(tenantFeaturesOf(sold, undefined)).toEqual([]);
    expect(tenantFeaturesOf(contract, 'pro')).toEqual([]);
    expect(featureIncluded(sold.secrets?.stripeKey ?? {}, ['payments'])).toBe(true);
    expect(featureIncluded(sold.secrets?.stripeKey ?? {}, [])).toBe(false);
  });

  // A tenant that moves down keeps what it wrote, unread: on Free its payment link is gone from its pages.
  it('reads a field its plan does not include as the default, and refuses to save it with the plans that include it', () => {
    const stored = { payLink: 'https://buy.stripe.com/test_123', corners: 'pill' };

    expect(brandOf(sold, stored, ['payments'])).toMatchObject({
      payLink: 'https://buy.stripe.com/test_123',
      corners: 'pill'
    });
    expect(brandOf(sold, stored, [])).not.toHaveProperty('payLink');
    expect(checkTenantBrand(sold, { payLink: 'https://buy.stripe.com/x' }, [])).toEqual({
      ok: false,
      problems: ['Payment link comes with the Standard or Pro plan.']
    });
    expect(checkTenantBrand(sold, { payLink: 'https://buy.stripe.com/x' }, ['payments'])).toMatchObject({ ok: true });
    expect(checkTenantBrand(sold, { corners: 'oval' })).toEqual({
      ok: false,
      problems: ['Corners: "oval" is not offered; pick one of Square, Rounded, Pill.']
    });
  });

  it('drives a choice’s token with its option’s CSS and a picture’s as a url(), quotes and all escaped', () => {
    const tokens = tenantTokens(sold, brandOf(sold, { corners: 'pill', pattern: 'https://cdn.example/a"b.png' }));

    expect(tokens).toMatchObject({
      custom: { radius: '999px', 'page-image': 'url("https://cdn.example/a\\22 b.png")' },
      color: { page: '#fafaf9' }
    });
    expect(tenantCss(sold, brandOf(sold, { corners: 'square' }))).toContain('--radius: 0px');
  });
});

describe('reports', () => {
  const problemOf = (contract: unknown): string => {
    const checked = checkTenantsContract(contract);

    return checked.ok ? '' : checked.problem;
  };

  it('takes reports that hide nobody, or a tenant that many people reported within some days', () => {
    expect(problemOf({ ...contract, reports: {} })).toBe('');
    expect(problemOf({ ...contract, reports: { hideAfter: 3, days: 30 } })).toBe('');
  });

  it.each([[{ hideAfter: 1 }], [{ hideAfter: 101 }], [{ hideAfter: 2.5 }], [{ days: 0 }], [{ days: 91 }], ['yes']])(
    'refuses the reports %j',
    reports => {
      expect(problemOf({ ...contract, reports })).toContain('`settings.tenants.reports`');
    }
  );
});

describe("a tenant's suspension", () => {
  it('is read as a store keeps it — why, when, a note — or none, when it is not one', () => {
    expect(tenantSuspensionOf({ reason: 'unpaid', at: 10 })).toEqual({ reason: 'unpaid', at: 10 });
    expect(tenantSuspensionOf({ reason: 'manual', at: 10, note: '  Fraud  ' })).toEqual({
      reason: 'manual',
      at: 10,
      note: 'Fraud'
    });
    expect(tenantSuspensionOf({ reason: 'manual', at: 10, note: ' ' })).toEqual({ reason: 'manual', at: 10 });
    expect(tenantSuspensionOf({ reason: 'bored', at: 10 })).toBeNull();
    expect(tenantSuspensionOf({ reason: 'unpaid' })).toBeNull();
    expect(tenantSuspensionOf(null)).toBeNull();
  });
});
