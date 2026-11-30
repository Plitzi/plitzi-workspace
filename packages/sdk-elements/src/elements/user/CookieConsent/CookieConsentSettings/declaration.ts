/** Static declaration for CookieConsentSettings: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration } from '@plitzi/sdk-shared/authoring';

import type { CookieConsentSettingsProps } from './CookieConsentSettings';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type CookieConsentSettingsAttributes = AuthorableAttributes<CookieConsentSettingsProps>;

const declaration = elementDeclaration<CookieConsentSettingsAttributes>()({
  type: 'cookieConsentSettings',
  ancestorType: 'cookieConsent',
  content: {
    attributes: {},
    definition: {
      label: 'Cookie Consent Settings',
      description:
        'A cookie banner’s categories, decided one by one, inside its `cookieConsent`: shown when its `settings` ' +
        'button is pressed and when the visitor comes back to change their choice. It holds a ' +
        '`cookieConsentCategory` per category and the `save` button.',
      items: []
    },
    market: {
      category: 'user',
      icon: 'fa-solid fa-sliders'
    },
    defaultStyle: {
      style: {
        base: {
          default: {
            display: 'flex',
            'flex-direction': 'column',
            gap: '10px',
            'padding-top': '12px',
            'border-top-width': '1px',
            'border-top-style': 'solid',
            'border-top-color': 'light-dark(rgb(0 0 0 / 12%), rgb(255 255 255 / 14%))'
          }
        }
      },
      subTypes: {}
    }
  },
  initialItems: [
    { type: 'cookieConsentCategory', attributes: { category: 'necessary' } },
    { type: 'cookieConsentCategory', attributes: { category: 'preferences' } },
    { type: 'cookieConsentCategory', attributes: { category: 'analytics' } },
    { type: 'cookieConsentCategory', attributes: { category: 'marketing' } },
    { type: 'cookieConsentButton', attributes: { action: 'save', content: 'Save my choice' } }
  ]
});

export default declaration;
