/** Static declaration for CookieConsentCategory: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration, valuesOf } from '@plitzi/sdk-shared/authoring';

import type { CookieConsentCategoryProps } from './CookieConsentCategory';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type CookieConsentCategoryAttributes = AuthorableAttributes<CookieConsentCategoryProps>;

const declaration = elementDeclaration<CookieConsentCategoryAttributes>()({
  type: 'cookieConsentCategory',
  ancestorType: 'cookieConsent',
  contentAttributes: ['label', 'description'],
  attributeValues: {
    category: valuesOf<NonNullable<CookieConsentCategoryProps['category']>>()([
      'necessary',
      'preferences',
      'analytics',
      'marketing'
    ])
  },
  content: {
    attributes: { category: 'analytics', label: '', description: '' },
    definition: {
      label: 'Cookie Consent Category',
      description:
        'One category of a cookie banner’s settings, inside its `cookieConsentSettings`: a box the visitor ticks, its ' +
        'name (`label`, the category’s own when empty) and what its cookies are for (`description`, the platform’s ' +
        'words when empty). `necessary` is shown ticked and cannot be unticked. One the banner does not ask about ' +
        '(its `categories`) is not shown.',
      items: [],
      styleSelectors: { checkbox: '', name: '', description: '' }
    },
    market: {
      category: 'user',
      icon: 'fa-solid fa-square-check'
    },
    defaultStyle: {
      style: {
        base: { default: { display: 'flex', 'flex-direction': 'column', gap: '2px' } },
        checkbox: { default: { width: '16px', height: '16px', margin: '0px', 'flex-shrink': '0' } },
        name: { default: { display: 'flex', 'align-items': 'center', gap: '8px', 'font-weight': '600' } },
        description: { default: { 'padding-left': '24px', 'font-size': '12px', 'line-height': '1.5', opacity: '0.75' } }
      },
      subTypes: {}
    }
  }
});

export default declaration;
