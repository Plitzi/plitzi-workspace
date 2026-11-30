import { checkVisitorRoles } from '../auth/visitorRoles';
import { parseColor } from '../color';

import type { VisitorRoles } from '../auth/visitorRoles';

/** Where a tenant's own value goes in the page's head, unless the page sets its own. */
export type TenantHead = 'icon' | 'image' | 'title';

type FieldBase = {
  /** What the brand editor calls it. */
  label: string;
  description?: string;
  /**
   * A person's data — sealed at rest, never in a log, a cache key or an analytics event. A tenant's public phone is
   * not; its owner's private one is.
   */
  pii?: boolean;
  /**
   * The feature of `plans` that lets a tenant set it: on a plan without it, the field is its default and cannot be
   * saved — a tenant that moves down keeps what it wrote, unread, until it moves up again.
   */
  feature?: string;
};

/** A colour: drives a token, and with `scale` its tints and shades and the text that reads on it. */
export type TenantColorField = FieldBase & { type: 'color'; default: string; token?: string; scale?: boolean };

/**
 * A picture of the tenant's: a file of the space (`/assets/logo.svg`) or an `https://` address. With `token`, a CSS
 * `url()` the space's style reads — a page's background, a pattern.
 */
export type TenantImageField = FieldBase & { type: 'image'; default?: string; head?: 'icon' | 'image'; token?: string };

export type TenantTextField = FieldBase & { type: 'text'; default?: string; maxLength?: number; head?: 'title' };

/** A typeface out of `options` — the families the space declares, so every one of them loads. */
export type TenantFontField = FieldBase & {
  type: 'font';
  options: string[];
  default?: string;
  token?: string;
  /** What the browser falls back to while it loads. Default `sans-serif`. */
  fallback?: 'sans-serif' | 'serif' | 'monospace';
};

export type TenantContactField = FieldBase & { type: 'phone' | 'email' | 'url'; default?: string };

/** One of a choice field's options: its value, what the editor calls it, and the CSS value its token takes. */
export type TenantChoiceOption = { value: string; label: string; css?: string };

/**
 * One of a few options the space offers — the corners' roundness, how a page's background is drawn, how much a page
 * breathes. With `token`, the chosen option's `css` is the token's value, so the space's style follows the tenant's
 * choice; without one, a page reads the value (`{{ tenant.brand.layout }}`).
 */
export type TenantChoiceField = FieldBase & {
  type: 'choice';
  options: TenantChoiceOption[];
  default: string;
  token?: string;
};

export type TenantBrandField =
  TenantColorField | TenantImageField | TenantTextField | TenantFontField | TenantContactField | TenantChoiceField;

/**
 * A plan the space sells its tenants: what it is called and the features it includes — names the space gives what a
 * plan unlocks (`payments`, `customDomain`), read by its brand fields (`feature`), its secrets and its pages
 * (`{{ tenant.features }}`). One is the `default`, the plan a tenant is on until it is given another.
 */
export type TenantPlan = {
  label: string;
  features: string[];
  default?: boolean;
  /**
   * What a tenant pays for it, through `billing`: on its own page it subscribes and is on the plan once the provider
   * says it paid (`tenant.planCheckout`, `tenant.planConfirm`). None, and only the space's people put a tenant on it.
   */
  price?: TenantPlanPrice;
  /**
   * How many people it holds — its seats, a person each, as the space counts them (its staff, its desks) — and how many
   * more a tenant may buy on top: none, and the plan counts no one.
   */
  seats?: TenantPlanSeats;
};

/**
 * A plan's seats: the ones it `included`, and — at `price` each, every interval of the plan's own price — the more a
 * tenant may buy, up to `most` in all. No `price`, and the plan sells no more than it includes.
 */
export type TenantPlanSeats = { included: number; price?: number; most?: number };

export type TenantPlanInterval = 'month' | 'year';

export const TENANT_PLAN_INTERVALS: readonly TenantPlanInterval[] = ['month', 'year'];

/** A plan's price: `amount` in the currency's units (`12`, `9.5`), an ISO 4217 `currency`, charged every `interval`. */
export type TenantPlanPrice = { amount: number; currency: string; interval: TenantPlanInterval };

/** The payment providers a space may bill its plans through. */
export const BILLING_PROVIDERS = ['stripe', 'paypal', 'paddle'] as const;

export type BillingProvider = (typeof BILLING_PROVIDERS)[number];

/**
 * How a space bills the plans it sells: its payment `provider`, and the `credential` of its own account there — a
 * credential of that kind. The subscriptions are the space's customers', in its account; Plitzi takes no part.
 */
export type TenantsBilling = { provider: BillingProvider; credential: string };

/**
 * A secret a tenant keeps for the space's actions — the key of its own payment account — sealed under the space's data
 * key, never shown again once saved nor sent to a page, and read only by an action's step that names the tenant as its
 * credential (`credential: 'tenant'`, `{{ credential.<key> }}`).
 */
export type TenantSecret = { label: string; description?: string; feature?: string };

/**
 * What a space serving many tenants declares about them (`settings.tenants`): what each may brand, and the roles
 * their people hold — in their own tenant, never across the space. Published and exported with the space.
 *
 * Which tenants exist, how a request names one, whether a request that names none is served, and where they are kept
 * is not here: that is the deployment's, as a space's domains and its visitors are.
 */
export type TenantsContract = {
  brand: Record<string, TenantBrandField>;
  /** The plans the space sells its tenants, by key; none, and every tenant has every field. */
  plans?: Record<string, TenantPlan>;
  /** What each tenant may keep sealed for the space's actions, by key. */
  secrets?: Record<string, TenantSecret>;
  /** Through what a tenant pays for a plan with a `price` — required by one; unused while none has a price. */
  billing?: TenantsBilling;
  roles?: VisitorRoles;
  /**
   * Any signed-in account may create a tenant and become its first `owner` — a tenant that signs itself up: served at
   * once (`true`), or `pending` until a role across the space holding `tenantManage` takes it (`'review'`).
   */
  signup?: boolean | 'review';
  /**
   * What the reports anyone makes of a tenant do (`tenant.report`): read by the space's people always; with
   * `hideAfter`, that many different people reporting it within `days` (30 unless said) hide it — suspended, until the
   * space's people look at them — on every tenant the space has not exempted (`tenant.setAutoHide`).
   */
  reports?: TenantsReports;
  /**
   * Actions of the space's run when something happens to a tenant — by the event, the action's id (one with a `later`
   * trigger): the platform starts it once a tenant, in that tenant, with `{ event, tenant, … }` as its input. What it
   * does — a message to the tenant, to the space's people, a row elsewhere — is the space's.
   */
  hooks?: TenantsHooks;
};

/**
 * What happens to a tenant that a space may act on: `suspended` (with why: `unpaid`, `reports`, `manual`), `served`
 * (again, after a suspension), `reported` (somebody reported it — what and why), `paymentFailed` (its provider said a
 * payment did not go through) and `renewDue` (a plan paid by hand runs out soon — `tenant.remindRenewals`).
 */
export const TENANT_HOOK_EVENTS = ['suspended', 'served', 'reported', 'paymentFailed', 'renewDue'] as const;

export type TenantHookEvent = (typeof TENANT_HOOK_EVENTS)[number];

export type TenantsHooks = Partial<Record<TenantHookEvent, string>>;

/** How many reports hide a tenant, and within how many days. */
export type TenantsReports = { hideAfter?: number; days?: number };

/** The days a tenant's reports count towards hiding it, unless the contract says. */
export const REPORT_DAYS = 30;

/**
 * The permissions the platform's tenant tasks ask for, held through a role of `roles` in the request's
 * tenant — or through a role of `visitorRoles`, across the space. A space names its roles; these names are fixed.
 */
export const TENANT_PERMISSIONS = {
  /** Invite people into the tenant, add its domains, read who and what it holds. */
  manage: 'tenantManage',
  /** Change the tenant's brand. */
  brand: 'tenantBrand'
} as const;

/** A brand field's key: a name a binding reads, `{{ tenant.brand.primary }}`. A plan's, a feature's and a secret's too. */
export const BRAND_KEY = /^[a-z][A-Za-z0-9]{0,39}$/;

/** What a choice's CSS value may be: a length, a keyword, a number — never what could leave the declaration it is in. */
const CHOICE_CSS = /^[A-Za-z0-9 #%().,+-]{1,80}$/;

/** A CSS custom property's name, without its `--`. */
export const TOKEN_NAME = /^[a-z][a-z0-9-]{0,62}$/;

const DEFAULT_TEXT_LENGTH = 120;

/** How long a text field may be when it says nothing. */
export const textLengthOf = (field: TenantTextField): number => field.maxLength ?? DEFAULT_TEXT_LENGTH;

const EXAMPLE =
  "`tenants: { brand: { primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true } } }`";

const FIELD_TYPES = new Set(['color', 'image', 'text', 'font', 'phone', 'email', 'url', 'choice']);

/** The types whose value may drive a token: a colour, a typeface, a picture as `url()`, an option's CSS. */
const TOKEN_TYPES = new Set(['color', 'font', 'image', 'choice']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fieldProblem = (key: string, field: Record<string, unknown>): string | undefined => {
  const where = `\`settings.tenants.brand.${key}\``;
  if (typeof field.type !== 'string' || !FIELD_TYPES.has(field.type)) {
    return `${where} has the type ${JSON.stringify(field.type)}. A brand field is one of ${[...FIELD_TYPES].join(', ')}.`;
  }

  if (typeof field.label !== 'string' || field.label.trim() === '') {
    return `${where} has no \`label\`: the brand editor names it with one, like "Main colour".`;
  }

  if (field.token !== undefined && (typeof field.token !== 'string' || !TOKEN_NAME.test(field.token))) {
    return `${where} drives the token ${JSON.stringify(field.token)}. A token is a CSS custom property's name without its \`--\`, like "primary".`;
  }

  if (field.token !== undefined && !TOKEN_TYPES.has(field.type)) {
    return `${where} is a ${field.type} field, which drives no token: a colour, a typeface, an image or a choice does.`;
  }

  if (field.feature !== undefined && (typeof field.feature !== 'string' || !BRAND_KEY.test(field.feature))) {
    return `${where} needs the feature ${JSON.stringify(field.feature)}. A feature is a name a plan lists, like "payments".`;
  }

  if (field.type === 'choice') {
    const options = field.options;
    if (!Array.isArray(options) || options.length < 2) {
      return `${where} offers ${Array.isArray(options) ? String(options.length) : 'no'} options. A choice offers two or more: \`options: [{ value: 'round', label: 'Rounded', css: '12px' }, …]\`.`;
    }

    const values = new Set<string>();
    for (const option of options as unknown[]) {
      if (!isRecord(option) || typeof option.value !== 'string' || !BRAND_KEY.test(option.value)) {
        return `${where} has the option ${JSON.stringify(option)}. An option's \`value\` is a name — a lowercase letter, then letters or digits.`;
      }

      if (typeof option.label !== 'string' || option.label.trim() === '') {
        return `${where}'s option "${option.value}" has no \`label\`: the brand editor names it with one.`;
      }

      if (values.has(option.value)) {
        return `${where} offers "${option.value}" twice.`;
      }

      values.add(option.value);
      if (option.css !== undefined && (typeof option.css !== 'string' || !CHOICE_CSS.test(option.css))) {
        return `${where}'s option "${option.value}" sets ${JSON.stringify(option.css)}. Its \`css\` is a value — a length, a colour, a keyword — of 80 characters at most.`;
      }

      if (field.token !== undefined && option.css === undefined) {
        return `${where} drives the token "${field.token}", and its option "${option.value}" says no \`css\` for it.`;
      }
    }

    if (typeof field.default !== 'string' || !values.has(field.default)) {
      return `${where} defaults to ${JSON.stringify(field.default)}. A choice starts on one of its options: ${[...values].join(', ')}.`;
    }
  }

  if (field.type === 'color') {
    const color = typeof field.default === 'string' ? parseColor(field.default) : undefined;
    if (!color || color[3] !== 1) {
      return `${where} needs a \`default\` colour every tenant starts with, written as hex or \`rgb()\` and opaque — it has ${JSON.stringify(field.default)}.`;
    }
  }

  if (field.type === 'font') {
    const options = field.options;
    if (!Array.isArray(options) || options.length === 0 || options.some(option => typeof option !== 'string')) {
      return `${where} offers no typefaces. A font field lists the families a tenant may pick: \`options: ['Inter', 'Fraunces']\`.`;
    }

    if (field.default !== undefined && !options.includes(field.default)) {
      return `${where} defaults to ${JSON.stringify(field.default)}, which is not one of its \`options\`.`;
    }
  }

  if (field.type === 'image' && field.default !== undefined && typeof field.default !== 'string') {
    return `${where} defaults to ${JSON.stringify(field.default)}, which is no picture's address.`;
  }

  if (field.head !== undefined) {
    const allowed: Record<string, string[]> = { image: ['icon', 'image'], text: ['title'] };
    if (typeof field.head !== 'string' || !(allowed[field.type] ?? []).includes(field.head)) {
      return `${where} goes in the head as ${JSON.stringify(field.head)}. An image field may be the \`icon\` or the \`image\`; a text field the \`title\`.`;
    }
  }

  return undefined;
};

/**
 * An amount of money: more than 0, at most two decimals — compared in cents with room for the float's error, since
 * `4.1 * 100` is `409.99999999999994`.
 */
const isAmount = (value: unknown): value is number =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value > 0 &&
  Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

/** Why a plan's `price` is not one — or nothing, when it is. */
const priceProblem = (price: unknown): string | undefined => {
  if (!isRecord(price)) {
    return `is ${JSON.stringify(price)}: \`{ amount: 12, currency: 'EUR', interval: 'month' }\`.`;
  }

  const { amount, currency, interval } = price;
  if (!isAmount(amount)) {
    return `has the amount ${JSON.stringify(amount)}: more than 0, in the currency's units, at most two decimals (\`12\`, \`9.5\`).`;
  }

  if (typeof currency !== 'string' || !/^[A-Z]{3}$/u.test(currency)) {
    return `has the currency ${JSON.stringify(currency)}: an ISO 4217 code, in capitals — 'EUR', 'USD'.`;
  }

  if (typeof interval !== 'string' || !(TENANT_PLAN_INTERVALS as readonly string[]).includes(interval)) {
    return `has the interval ${JSON.stringify(interval)}: ${TENANT_PLAN_INTERVALS.map(each => `'${each}'`).join(' or ')}.`;
  }

  return undefined;
};

const whole = (value: unknown, least: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= least;

/** Why a plan's `seats` are not some — or nothing, when they are. */
const seatsProblem = (seats: unknown, priced: boolean): string | undefined => {
  if (!isRecord(seats) || !whole(seats.included, 1)) {
    return `is ${JSON.stringify(seats)}: the seats it includes, one at least — \`{ included: 5 }\`, or \`{ included: 5, price: 4, most: 20 }\` to sell more.`;
  }

  const { included, price, most } = seats;
  if (price === undefined) {
    if (most !== undefined && most !== included) {
      return `has \`most: ${JSON.stringify(most)}\` and no \`price\`: a plan sells no seat past those it includes without one.`;
    }

    return undefined;
  }

  if (!priced) {
    return 'prices a seat on a plan with no `price`: a tenant buys seats with its subscription — price the plan first.';
  }

  if (!isAmount(price)) {
    return `has the price ${JSON.stringify(price)}: what each seat past those it includes costs, in the plan's currency — more than 0, at most two decimals.`;
  }

  if (!whole(most, included + 1)) {
    return `has \`most: ${JSON.stringify(most)}\`: the seats a tenant may hold on it in all, more than the ${String(included)} it includes.`;
  }

  return undefined;
};

/** The contract as declared, or what is wrong with it — said so it can be fixed from the message alone. */
export const checkTenantsContract = (
  value: unknown
): { ok: true; contract: TenantsContract } | { ok: false; problem: string } => {
  if (!isRecord(value) || !isRecord(value.brand)) {
    return {
      ok: false,
      problem: `\`settings.tenants\` is ${JSON.stringify(value)}. It declares what each tenant may brand: ${EXAMPLE}.`
    };
  }

  const heads = new Map<string, string>();
  const tokens = new Map<string, string>();
  for (const [key, field] of Object.entries(value.brand)) {
    if (!BRAND_KEY.test(key)) {
      return {
        ok: false,
        problem: `\`settings.tenants.brand\` has the field "${key}". A field is a name a binding reads — a lowercase letter, then letters or digits — like "primary".`
      };
    }

    if (!isRecord(field)) {
      return { ok: false, problem: `\`settings.tenants.brand.${key}\` is ${JSON.stringify(field)}, not a field.` };
    }

    const problem = fieldProblem(key, field);
    if (problem) {
      return { ok: false, problem };
    }

    if (typeof field.head === 'string') {
      const other = heads.get(field.head);
      if (other) {
        return {
          ok: false,
          problem: `\`settings.tenants.brand.${key}\` and \`${other}\` both go in the head as the ${field.head}; one may.`
        };
      }

      heads.set(field.head, key);
    }

    if (typeof field.token === 'string') {
      const other = tokens.get(field.token);
      if (other) {
        return {
          ok: false,
          problem: `\`settings.tenants.brand.${key}\` and \`${other}\` both drive the token "${field.token}"; one may.`
        };
      }

      tokens.set(field.token, key);
    }
  }

  if (value.roles !== undefined) {
    const roles = checkVisitorRoles(value.roles);
    if (!roles.ok) {
      return { ok: false, problem: roles.problem.replaceAll('settings.visitorRoles', 'settings.tenants.roles') };
    }
  }

  if (value.signup !== undefined && typeof value.signup !== 'boolean' && value.signup !== 'review') {
    return {
      ok: false,
      problem: `\`settings.tenants.signup\` is ${JSON.stringify(value.signup)}; it is true, false or 'review' (a new tenant waits to be taken).`
    };
  }

  if (value.reports !== undefined) {
    const reports = value.reports;
    const count = (key: string, least: number, most: number): boolean => {
      const held = isRecord(reports) ? reports[key] : undefined;

      return (
        held === undefined || (typeof held === 'number' && Number.isInteger(held) && held >= least && held <= most)
      );
    };
    if (!isRecord(reports) || !count('hideAfter', 2, 100) || !count('days', 1, 90)) {
      return {
        ok: false,
        problem: `\`settings.tenants.reports\` is ${JSON.stringify(reports)}: \`{ hideAfter: 3, days: 30 }\` hides a tenant three different people reported within 30 days — \`hideAfter\` from 2 to 100, \`days\` from 1 to 90; \`{}\` takes reports and hides nobody.`
      };
    }
  }

  if (value.hooks !== undefined) {
    const hooks = value.hooks;
    const known = TENANT_HOOK_EVENTS as readonly string[];
    const wrong = isRecord(hooks)
      ? Object.entries(hooks).find(
          ([event, action]) => !known.includes(event) || typeof action !== 'string' || action.trim() === ''
        )
      : undefined;
    if (!isRecord(hooks) || wrong) {
      return {
        ok: false,
        problem: `\`settings.tenants.hooks\` ${wrong ? `has "${wrong[0]}": ${JSON.stringify(wrong[1])}` : `is ${JSON.stringify(hooks)}`}. Each is an event — ${known.join(', ')} — and the id of the action it starts: \`{ suspended: 'salon-notice' }\`.`
      };
    }
  }

  const sold = new Set<string>();
  const priced: string[] = [];
  if (value.plans !== undefined) {
    if (!isRecord(value.plans) || Object.keys(value.plans).length === 0) {
      return {
        ok: false,
        problem: `\`settings.tenants.plans\` is ${JSON.stringify(value.plans)}. It names the plans a tenant may be on: \`plans: { free: { label: 'Free', features: [], default: true }, standard: { label: 'Standard', features: ['payments'] } }\`.`
      };
    }

    const defaults: string[] = [];
    for (const [key, plan] of Object.entries(value.plans)) {
      const where = `\`settings.tenants.plans.${key}\``;
      if (!BRAND_KEY.test(key)) {
        return {
          ok: false,
          problem: `${where}: a plan is named like a field — a lowercase letter, then letters or digits.`
        };
      }

      if (!isRecord(plan) || typeof plan.label !== 'string' || plan.label.trim() === '') {
        return { ok: false, problem: `${where} has no \`label\`: what a tenant reads it as, like "Standard".` };
      }

      if (
        !Array.isArray(plan.features) ||
        plan.features.some(name => typeof name !== 'string' || !BRAND_KEY.test(name))
      ) {
        return {
          ok: false,
          problem: `${where} lists ${JSON.stringify(plan.features)}. Its \`features\` are names of what it unlocks, like ['payments'] — or [] for none.`
        };
      }

      for (const name of plan.features as string[]) {
        sold.add(name);
      }

      if (plan.default !== undefined && typeof plan.default !== 'boolean') {
        return { ok: false, problem: `${where}'s \`default\` is true or left out.` };
      }

      if (plan.default === true) {
        defaults.push(key);
      }

      if (plan.price !== undefined) {
        const problem = priceProblem(plan.price);
        if (problem) {
          return { ok: false, problem: `${where}.price ${problem}` };
        }

        if (plan.default === true) {
          return {
            ok: false,
            problem: `${where} is the default and has a \`price\`: the plan a tenant starts on costs nothing — price another plan.`
          };
        }

        priced.push(key);
      }

      if (plan.seats !== undefined) {
        const problem = seatsProblem(plan.seats, plan.price !== undefined);
        if (problem) {
          return { ok: false, problem: `${where}.seats ${problem}` };
        }
      }
    }

    if (defaults.length !== 1) {
      return {
        ok: false,
        problem:
          defaults.length === 0
            ? '`settings.tenants.plans` has no `default`: one plan is where a tenant starts — `default: true` on it.'
            : `\`settings.tenants.plans\` has ${defaults.join(' and ')} as the default; one is.`
      };
    }
  }

  if (value.billing !== undefined) {
    if (
      !isRecord(value.billing) ||
      typeof value.billing.provider !== 'string' ||
      !(BILLING_PROVIDERS as readonly string[]).includes(value.billing.provider) ||
      typeof value.billing.credential !== 'string' ||
      value.billing.credential.trim() === ''
    ) {
      return {
        ok: false,
        problem: `\`settings.tenants.billing\` is ${JSON.stringify(value.billing)}. It names the space's payment provider — ${BILLING_PROVIDERS.map(each => `'${each}'`).join(', ')} — and the credential of its account there: \`billing: { provider: 'stripe', credential: 'stripe-billing' }\`.`
      };
    }
  } else if (priced.length > 0) {
    return {
      ok: false,
      problem: `\`settings.tenants.plans\` prices ${priced.join(' and ')}, and \`settings.tenants.billing\` names no payment account to charge it through: \`billing: { provider: 'stripe', credential: 'stripe-billing' }\`.`
    };
  }

  if (value.secrets !== undefined) {
    if (!isRecord(value.secrets)) {
      return {
        ok: false,
        problem: `\`settings.tenants.secrets\` is ${JSON.stringify(value.secrets)}. It names what a tenant keeps sealed: \`secrets: { stripeKey: { label: 'Stripe secret key' } }\`.`
      };
    }

    for (const [key, secret] of Object.entries(value.secrets)) {
      const where = `\`settings.tenants.secrets.${key}\``;
      if (!BRAND_KEY.test(key) || !isRecord(secret) || typeof secret.label !== 'string' || secret.label.trim() === '') {
        return {
          ok: false,
          problem: `${where} is a secret named like a field, with a \`label\`: \`stripeKey: { label: 'Stripe secret key' }\`.`
        };
      }

      if (secret.feature !== undefined && (typeof secret.feature !== 'string' || !BRAND_KEY.test(secret.feature))) {
        return {
          ok: false,
          problem: `${where} needs the feature ${JSON.stringify(secret.feature)}, which is no name.`
        };
      }
    }
  }

  // A feature nothing sells would keep its field at its default for every tenant, for ever.
  const gated = [
    ...Object.entries(value.brand).map(([key, field]) => ({
      where: `brand.${key}`,
      feature: isRecord(field) ? field.feature : undefined
    })),
    ...Object.entries(isRecord(value.secrets) ? value.secrets : {}).map(([key, secret]) => ({
      where: `secrets.${key}`,
      feature: isRecord(secret) ? secret.feature : undefined
    }))
  ];
  for (const { where, feature } of gated) {
    if (typeof feature === 'string' && !sold.has(feature)) {
      return {
        ok: false,
        problem: `\`settings.tenants.${where}\` needs the feature "${feature}", which no plan of \`settings.tenants.plans\` includes.`
      };
    }
  }

  // Each field was checked against its type above; this is the shape the checks just proved.
  return { ok: true, contract: value as TenantsContract };
};

/** The plan a tenant is on: the one it was given when the contract still sells it, else the contract's default. */
export const tenantPlanOf = (contract: TenantsContract, plan: string | null | undefined): string | undefined => {
  const plans = contract.plans;
  if (!plans) {
    return undefined;
  }

  return plan && Object.hasOwn(plans, plan) ? plan : Object.entries(plans).find(([, each]) => each.default)?.[0];
};

/** What a tenant's plan includes: its features — none on a contract that sells no plans, where no field needs one. */
export const tenantFeaturesOf = (contract: TenantsContract, plan: string | null | undefined): string[] => {
  const plans = contract.plans;
  if (!plans) {
    return [];
  }

  const held = tenantPlanOf(contract, plan);

  return held ? [...plans[held].features] : [];
};

/** Whether a field or a secret is the tenant's to set: it needs no feature, or its plan includes it. */
export const featureIncluded = (gated: { feature?: string }, features: readonly string[]): boolean =>
  gated.feature === undefined || features.includes(gated.feature);

/**
 * A tenant's slug: one DNS label, so the same name works as a path (`/acme`), a platform sub-domain
 * (`acme--app.plitzi.app`, where `--` is the separator and so never inside a slug) and a sub-domain of the
 * product's own (`acme.app.example`).
 */
export const TENANT_SLUG = /^(?!.*--)[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

export const checkTenantSlug = (slug: unknown): { ok: true; slug: string } | { ok: false; problem: string } =>
  typeof slug === 'string' && TENANT_SLUG.test(slug)
    ? { ok: true, slug }
    : {
        ok: false,
        problem: `The tenant name ${JSON.stringify(slug)} is not one an address can carry: lowercase letters, digits and single dashes, 1 to 40, starting and ending with a letter or digit — like "acme-west".`
      };
