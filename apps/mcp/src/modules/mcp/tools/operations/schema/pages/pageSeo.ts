import { z } from 'zod';

import { AuthoringError, PAGE_SPEC_FIELDS, seoAttributes } from '@plitzi/sdk-authoring';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { isOgType, OG_TYPES } from '@plitzi/sdk-shared/schema';

import { fail } from '../../../../helpers';

import type { OpResult } from '../../../../helpers';
import type { AIPageSeo } from '../../../../types';
import type { PageSpec } from '@plitzi/sdk-authoring';
import type { Element } from '@plitzi/sdk-shared';

/**
 * What a page says of itself in its head — to search engines and in the card of a shared link — under the names the
 * authoring gives them (`PAGE_SPEC_FIELDS`), and held to the same checks (`seoAttributes`).
 */

export const pageSeoShape = {
  seoTitle: z
    .string()
    .nullable()
    .optional()
    .describe('Title in the tab and search results, plain or a template: "{{ apiContainer_post.title }} — Blog"'),
  seoDescription: z.string().nullable().optional().describe('Description in search results and link cards'),
  robots: z.string().nullable().optional().describe('"noindex", "noindex, nofollow"…'),
  seoImage: z.string().nullable().optional().describe('Link card picture: "/og/home.png", an address or a template'),
  seoImageAlt: z.string().nullable().optional(),
  seoType: z.enum(OG_TYPES).nullable().optional(),
  structuredData: z
    .array(z.record(z.string(), z.unknown()))
    .nullable()
    .optional()
    .describe('JSON-LD items, each with "@context" and "@type"')
};

type SeoField = keyof typeof pageSeoShape;

export type PageSeoFields = z.infer<z.ZodObject<typeof pageSeoShape>>;

const isSeoField = (field: keyof PageSpec): field is SeoField => Object.hasOwn(pageSeoShape, field);

/** Each field of the operation, with the attribute the page keeps it in. */
const KEPT: { attribute: string; field: SeoField }[] = Object.entries(PAGE_SPEC_FIELDS).flatMap(([attribute, field]) =>
  isSeoField(field) ? [{ attribute, field }] : []
);

/** What the builder wrote in a new page's two inputs, and pages made then still hold: words of nobody's. */
const PLACEHOLDERS: Readonly<Record<string, string>> = { seoPageTitle: 'Title', seoPageDescription: 'Description' };

const textOf = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

/** What a page says in its head — nothing for one that says none, or whose person turned it off. */
export const pageSeoToAI = (attributes: Element['attributes']): AIPageSeo => {
  if (attributes.seoEnabled !== true) {
    return {};
  }

  const { seoStructuredData: data } = attributes;
  const said = {
    seoTitle: textOf(attributes.seoPageTitle),
    seoDescription: textOf(attributes.seoPageDescription),
    robots: textOf(attributes.seoRobots),
    seoImage: textOf(attributes.seoImage),
    seoImageAlt: textOf(attributes.seoImageAlt),
    seoType: isOgType(attributes.seoType) ? attributes.seoType : undefined,
    structuredData: Array.isArray(data) && data.length > 0 ? data.filter(item => isRecord(item)) : undefined
  };

  return Object.fromEntries(Object.entries(said).filter(([, value]) => value !== undefined));
};

/**
 * The page's attributes with what the operation says of its head: a field left out stays as it is, `null` takes it
 * away. A head turned off is turned on by writing one, without the builder's placeholders.
 */
export const withPageSeo = (
  ref: string,
  attributes: Element['attributes'],
  op: PageSeoFields
): { attributes: Element['attributes'] } | { refused: OpResult } => {
  const written = KEPT.filter(({ field }) => op[field] !== undefined);
  if (written.length === 0) {
    return { attributes };
  }

  const next = { ...attributes };
  if (attributes.seoEnabled !== true) {
    Object.entries(PLACEHOLDERS).forEach(([attribute, placeholder]) => {
      if (next[attribute] === placeholder) {
        Reflect.deleteProperty(next, attribute);
      }
    });
  }

  for (const { attribute, field } of written) {
    const value = op[field];
    if (value === null || value === '') {
      Reflect.deleteProperty(next, attribute);
    } else {
      next[attribute] = value;
    }
  }

  // Words about a picture that is gone describe nothing.
  if (op.seoImage === null && !op.seoImageAlt) {
    Reflect.deleteProperty(next, 'seoImageAlt');
  }

  const kept = pageSeoToAI({ ...next, seoEnabled: true });
  try {
    return {
      attributes: { ...next, ...seoAttributes(`Page "${ref}"`, kept), seoEnabled: Object.keys(kept).length > 0 }
    };
  } catch (error) {
    if (!(error instanceof AuthoringError)) {
      throw error;
    }

    return {
      refused: fail(
        'bad-value',
        written[0].field,
        error.message,
        'Write it as the message shows and send the batch again: nothing of it was saved.'
      )
    };
  }
};
