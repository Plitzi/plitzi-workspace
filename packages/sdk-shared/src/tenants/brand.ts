import { featureIncluded, textLengthOf } from './contract';
import { AA_TEXT, colorScale, parseColor, readableOn, SCALE_STEPS, toHex } from '../color';
import { colorVariable } from '../style/colorVariables';
import { styleVariablesToCss } from '../style/variablesCss';
import { StyleVariableCategory } from '../types/StyleTypes';

import type { TenantBrandField, TenantsContract } from './contract';
import type { StyleThemeValue, StyleVariables } from '../types/StyleTypes';

/** A tenant's brand as a page reads it: every field the contract declares, its value or the default. */
export type TenantBrand = Record<string, string>;

const PHONE = /^\+?[0-9][0-9 ().-]{4,22}[0-9]$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isAddress = (value: string): boolean => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

/** A file of the space: an absolute path, nothing that leaves it or reaches another origin. */
const isSpaceFile = (value: string): boolean =>
  value.startsWith('/') && !value.startsWith('//') && !value.includes('..');

/** What is wrong with `value` for `field`, or nothing — said for the person who typed it. */
const valueProblem = (key: string, field: TenantBrandField, value: string): string | undefined => {
  const label = field.label;
  switch (field.type) {
    case 'color': {
      const color = parseColor(value);
      if (!color || color[3] !== 1) {
        return `${label}: ${JSON.stringify(value)} is not a colour. Write it as hex, like #7c3aed.`;
      }

      if (field.scale || field.token) {
        const { ratio } = readableOn(color);
        if (ratio < AA_TEXT) {
          return `${label}: no text reads on ${toHex(color)} — the best reaches ${ratio.toFixed(2)}:1, and text needs ${String(AA_TEXT)}:1. Pick a darker or a lighter shade.`;
        }
      }

      return undefined;
    }

    case 'image':
      return isSpaceFile(value) || isAddress(value)
        ? undefined
        : `${label}: ${JSON.stringify(value)} is neither a file of the site (/assets/logo.png) nor an https:// address.`;
    case 'text':
      return value.length > textLengthOf(field)
        ? `${label}: ${String(value.length)} characters, and it holds ${String(textLengthOf(field))}.`
        : undefined;
    case 'font':
      return field.options.includes(value)
        ? undefined
        : `${label}: ${JSON.stringify(value)} is not offered; pick one of ${field.options.join(', ')}.`;
    case 'phone':
      return PHONE.test(value) ? undefined : `${label}: ${JSON.stringify(value)} is not a phone number.`;
    case 'email':
      return EMAIL.test(value) ? undefined : `${label}: ${JSON.stringify(value)} is not an email address.`;
    case 'url':
      return isAddress(value) ? undefined : `${label}: ${JSON.stringify(value)} is not an https:// address.`;
    case 'choice':
      return field.options.some(option => option.value === value)
        ? undefined
        : `${label}: ${JSON.stringify(value)} is not offered; pick one of ${field.options.map(option => option.label).join(', ')}.`;
    default: {
      const unknown: never = field;

      return `${key}: a field of an unknown type (${JSON.stringify(unknown)}).`;
    }
  }
};

/** The plans that include a feature, by their labels — what a refusal names as the way to it. */
const plansWith = (contract: TenantsContract, feature: string): string =>
  Object.values(contract.plans ?? {})
    .filter(plan => plan.features.includes(feature))
    .map(plan => plan.label)
    .join(' or ');

/**
 * A change to a tenant's brand, checked against the contract: each value for its field, or `null` to go back to the
 * field's default. Refused whole when any value is wrong, with every problem named — never half saved. A field its plan
 * does not include (`features`) is refused with the plans that do.
 */
export const checkTenantBrand = (
  contract: TenantsContract,
  change: unknown,
  features: readonly string[] = []
): { ok: true; values: Record<string, string | null> } | { ok: false; problems: string[] } => {
  if (typeof change !== 'object' || change === null || Array.isArray(change)) {
    return { ok: false, problems: [`A brand change is fields and their values; this is ${JSON.stringify(change)}.`] };
  }

  const problems: string[] = [];
  const values: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(change)) {
    const field = contract.brand[key];
    if (!Object.hasOwn(contract.brand, key)) {
      problems.push(`"${key}" is not something this site lets a tenant brand.`);
      continue;
    }

    if (field.feature !== undefined && !featureIncluded(field, features)) {
      problems.push(`${field.label} comes with the ${plansWith(contract, field.feature)} plan.`);
      continue;
    }

    if (value === null) {
      values[key] = null;
      continue;
    }

    if (typeof value !== 'string') {
      problems.push(`${field.label}: ${JSON.stringify(value)} is not text.`);
      continue;
    }

    const trimmed = value.trim();
    const problem = valueProblem(key, field, trimmed);
    if (problem) {
      problems.push(problem);
    } else {
      values[key] = trimmed;
    }
  }

  return problems.length > 0 ? { ok: false, problems } : { ok: true, values };
};

/**
 * A tenant's brand as its pages read it: for every field the contract declares, the tenant's value when it still
 * passes the field — a contract tightened since it was saved does not let an old value through — and its plan includes
 * the field (`features`), else the default. Fields the contract no longer declares are left behind; a field with
 * neither a value nor a default is absent.
 */
export const brandOf = (
  contract: TenantsContract,
  stored: Readonly<Record<string, unknown>>,
  features: readonly string[] = []
): TenantBrand => {
  const brand: TenantBrand = {};
  for (const [key, field] of Object.entries(contract.brand)) {
    const value = stored[key];
    if (
      typeof value === 'string' &&
      featureIncluded(field, features) &&
      valueProblem(key, field, value) === undefined
    ) {
      brand[key] = value;
    } else if (field.default !== undefined) {
      brand[key] = field.default;
    }
  }

  return brand;
};

/** The fields declared personal data, which a store seals and nothing ever logs. */
export const personalFieldsOf = (contract: TenantsContract): string[] =>
  Object.entries(contract.brand)
    .filter(([, field]) => field.pii === true)
    .map(([key]) => key);

const quoteFamily = (family: string): string => `"${family.replaceAll('"', '')}"`;

/** A picture's address as a CSS `url()`: its quotes and line breaks escaped, so it never leaves the string it is in. */
const cssUrl = (address: string): string =>
  `url("${address.replace(/["\\\n\r]/g, char => `\\${char.charCodeAt(0).toString(16)} `)}")`;

/**
 * The tokens a brand drives, as the space's own tokens are written (`styleVariablesToCss`): a colour field's token
 * and, with `scale`, its tints and shades (`--primary-50` … `--primary-950`) and the text that reads on it
 * (`--primary-foreground`); a font field's token as a `font-family`; an image's as a `url()`; a choice's as its option's
 * `css`. One value for light and dark.
 */
export const tenantTokens = (contract: TenantsContract, brand: TenantBrand): Partial<StyleVariables> => {
  const colors: Record<string, StyleThemeValue> = {};
  const custom: Record<string, string> = {};
  for (const [key, field] of Object.entries(contract.brand)) {
    if (!Object.hasOwn(brand, key) || !('token' in field) || field.token === undefined) {
      continue;
    }

    const value = brand[key];

    if (field.type === 'color') {
      const color = parseColor(value);
      if (!color) {
        continue;
      }

      colors[field.token] = colorVariable(toHex(color));
      if (field.scale) {
        const scale = colorScale(color);
        for (const step of SCALE_STEPS) {
          colors[`${field.token}-${String(step)}`] = colorVariable(toHex(scale[step]));
        }

        colors[`${field.token}-foreground`] = colorVariable(toHex(readableOn(color).color));
      }
    } else if (field.type === 'font') {
      custom[field.token] = `${quoteFamily(value)}, ${field.fallback ?? 'sans-serif'}`;
    } else if (field.type === 'image') {
      custom[field.token] = cssUrl(value);
    } else {
      const css = field.options.find(option => option.value === value)?.css;
      if (css !== undefined) {
        custom[field.token] = css;
      }
    }
  }

  return {
    ...(Object.keys(colors).length > 0 ? { [StyleVariableCategory.COLOR]: colors } : {}),
    ...(Object.keys(custom).length > 0 ? { [StyleVariableCategory.CUSTOM]: custom } : {})
  };
};

/**
 * The rules a tenant's page carries after the space's stylesheet: its tokens on `:root`, over the space's own. Its
 * values are checked already — colours as hex, typefaces out of the contract's list — and a `<` is escaped anyway, so
 * nothing in a brand can ever close the `<style>` it is written into. Empty for a brand that drives no token.
 */
export const tenantCss = (contract: TenantsContract, brand: TenantBrand): string => {
  const tokens = tenantTokens(contract, brand);

  return Object.keys(tokens).length === 0 ? '' : styleVariablesToCss(tokens).replaceAll('<', '\\3c ');
};

/** The brand field the head takes as its icon, image or title, if the contract names one. */
export const headFieldOf = (contract: TenantsContract, head: 'icon' | 'image' | 'title'): string | undefined =>
  Object.entries(contract.brand).find(([, field]) => 'head' in field && field.head === head)?.[0];
