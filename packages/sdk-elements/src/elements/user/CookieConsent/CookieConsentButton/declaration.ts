/** Static declaration for CookieConsentButton: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration, valuesOf } from '@plitzi/sdk-shared/authoring';

import type { CookieConsentButtonProps } from './CookieConsentButton';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type CookieConsentButtonAttributes = AuthorableAttributes<CookieConsentButtonProps>;

const declaration = elementDeclaration<CookieConsentButtonAttributes>()({
  type: 'cookieConsentButton',
  ancestorType: 'cookieConsent',
  contentAttributes: ['content'],
  attributeValues: {
    action: valuesOf<NonNullable<CookieConsentButtonProps['action']>>()([
      'acceptAll',
      'rejectOptional',
      'save',
      'settings'
    ])
  },
  content: {
    placeholders: ['content'],
    attributes: { action: 'acceptAll', content: 'Accept all' },
    definition: {
      label: 'Cookie Consent Button',
      description:
        'One of a cookie banner’s answers, inside its `cookieConsent`: `acceptAll` grants every category it asks ' +
        'about, `rejectOptional` only what is necessary — offered as plainly as accepting, as the EU asks — `save` ' +
        'the categories ticked in its settings, and `settings` shows or hides them. Its words are its `content`.',
      items: []
    },
    market: {
      category: 'user',
      icon: 'fa-solid fa-hand-pointer'
    },
    defaultStyle: {
      style: {
        base: {
          default: {
            'padding-top': '9px',
            'padding-bottom': '9px',
            'padding-left': '12px',
            'padding-right': '12px',
            'border-top-left-radius': '8px',
            'border-top-right-radius': '8px',
            'border-bottom-left-radius': '8px',
            'border-bottom-right-radius': '8px',
            'border-width': '1px',
            'border-style': 'solid',
            'border-color': 'light-dark(rgb(0 0 0 / 15%), rgb(255 255 255 / 18%))',
            'background-color': 'transparent',
            color: 'inherit',
            'font-size': '14px',
            'font-weight': '600',
            cursor: 'pointer'
          }
        }
      },
      subTypes: {}
    }
  }
});

export default declaration;
