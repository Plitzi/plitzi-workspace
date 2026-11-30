import { isOptionalConsentCategory } from '@plitzi/sdk-shared/consent';

import type { LintContext } from './context';
import type { OptionalConsentCategory } from '@plitzi/sdk-shared/consent';

/** What waits for a visitor's consent before it loads: a frame or a video naming the kind of cookie it sets. */
const WAITING_TYPES = new Set(['embed', 'video']);

/**
 * What waits for a kind of cookie the space's banner asks about. A frame waiting for `marketing` where no
 * `cookieConsent` asks about it is loaded by nothing but its own placeholder: "Accept all" grants what the banner asks
 * about, and no other.
 */
export const lintConsent = (ctx: LintContext): void => {
  const trees = [ctx.schema.flat, ...Object.values(ctx.schema.components).map(component => component.flat)];
  const elements = trees.flatMap(flat => Object.values(flat));
  const banners = elements.filter(element => element.definition.type === 'cookieConsent');
  const asked = new Set<OptionalConsentCategory>(
    banners.flatMap(banner => {
      const categories: unknown = banner.attributes.categories;

      // A banner that says nothing asks about every category: its default.
      return Array.isArray(categories)
        ? categories.filter(isOptionalConsentCategory)
        : (['preferences', 'analytics', 'marketing'] as const);
    })
  );

  for (const element of elements) {
    const category: unknown = element.attributes.consent;
    if (!WAITING_TYPES.has(element.definition.type) || !isOptionalConsentCategory(category) || asked.has(category)) {
      continue;
    }

    ctx.warn(
      'consent-not-asked',
      banners.length === 0
        ? `${element.definition.type} "${element.id}" waits for ${category} cookies to be allowed, and the space has no cookie banner to ask: only its own placeholder loads it. Add a \`cookieConsent\` to the layout — \`cookieConsent({ categories: ['${category}'] })\`.`
        : `${element.definition.type} "${element.id}" waits for ${category} cookies to be allowed, and the space's cookie banner does not ask about them: "Accept all" never loads it. Add '${category}' to the banner's \`categories\`.`,
      element.id
    );
  }
};
