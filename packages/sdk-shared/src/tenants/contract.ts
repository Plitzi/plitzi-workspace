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
   * A person's data — sealed at rest, never in a log, a cache key or an analytics event. A business's public phone is
   * not; its owner's private one is.
   */
  pii?: boolean;
};

/** A colour: drives a token, and with `scale` its tints and shades and the text that reads on it. */
export type TenantColorField = FieldBase & { type: 'color'; default: string; token?: string; scale?: boolean };

/** A picture of the tenant's: a file of the space (`/assets/logo.svg`) or an `https://` address. */
export type TenantImageField = FieldBase & { type: 'image'; default?: string; head?: 'icon' | 'image' };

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

export type TenantBrandField =
  TenantColorField | TenantImageField | TenantTextField | TenantFontField | TenantContactField;

/**
 * What a space serving many businesses declares about them (`settings.tenants`): what each may brand, and the roles
 * their people hold — in their own tenant, never across the space. Published and exported with the space.
 *
 * Which tenants exist, how a request names one, whether a request that names none is served, and where they are kept
 * is not here: that is the deployment's, as a space's domains and its visitors are (RFC 0035).
 */
export type TenantsContract = {
  brand: Record<string, TenantBrandField>;
  roles?: VisitorRoles;
  /**
   * Any signed-in account may create a tenant and become its first `owner` — a business that signs itself up: served at
   * once (`true`), or `pending` until a role across the space holding `tenantManage` takes it (`'review'`).
   */
  signup?: boolean | 'review';
};

/**
 * The permissions the platform's tenant tasks ask for (RFC 0035 §8.2), held through a role of `roles` in the request's
 * tenant — or through a role of `visitorRoles`, across the space. A space names its roles; these names are fixed.
 */
export const TENANT_PERMISSIONS = {
  /** Invite people into the tenant, add its domains, read who and what it holds. */
  manage: 'tenantManage',
  /** Change the tenant's brand. */
  brand: 'tenantBrand'
} as const;

/** A brand field's key: a name a binding reads, `{{ tenant.brand.primary }}`. */
export const BRAND_KEY = /^[a-z][A-Za-z0-9]{0,39}$/;

/** A CSS custom property's name, without its `--`. */
export const TOKEN_NAME = /^[a-z][a-z0-9-]{0,62}$/;

const DEFAULT_TEXT_LENGTH = 120;

/** How long a text field may be when it says nothing. */
export const textLengthOf = (field: TenantTextField): number => field.maxLength ?? DEFAULT_TEXT_LENGTH;

const EXAMPLE =
  "`tenants: { brand: { primary: { type: 'color', label: 'Main colour', default: '#7c3aed', token: 'primary', scale: true } } }`";

const FIELD_TYPES = new Set(['color', 'image', 'text', 'font', 'phone', 'email', 'url']);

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

  if (field.head !== undefined) {
    const allowed: Record<string, string[]> = { image: ['icon', 'image'], text: ['title'] };
    if (typeof field.head !== 'string' || !(allowed[field.type] ?? []).includes(field.head)) {
      return `${where} goes in the head as ${JSON.stringify(field.head)}. An image field may be the \`icon\` or the \`image\`; a text field the \`title\`.`;
    }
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
      problem: `\`settings.tenants.signup\` is ${JSON.stringify(value.signup)}; it is true, false or 'review' (a new business waits to be taken).`
    };
  }

  // Each field was checked against its type above; this is the shape the checks just proved.
  return { ok: true, contract: value as TenantsContract };
};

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
