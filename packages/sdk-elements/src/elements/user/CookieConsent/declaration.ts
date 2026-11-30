/** Static declaration for CookieConsent: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration } from '@plitzi/sdk-shared/authoring';

import type { CookieConsentProps } from './CookieConsent';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type CookieConsentAttributes = AuthorableAttributes<CookieConsentProps>;

const declaration = elementDeclaration<CookieConsentAttributes>()({
  type: 'cookieConsent',
  callbacks: {
    acceptAllCookies: {
      action: 'acceptAllCookies',
      title: 'Accept all cookies',
      type: 'callback',
      params: {},
      preview: {}
    },
    rejectOptionalCookies: {
      action: 'rejectOptionalCookies',
      title: 'Only necessary cookies',
      type: 'callback',
      params: {},
      preview: {}
    },
    reopenCookieConsent: {
      action: 'reopenCookieConsent',
      title: 'Change cookie choices',
      type: 'callback',
      params: {},
      preview: {}
    }
  },
  content: {
    attributes: { categories: ['preferences', 'analytics', 'marketing'], label: 'Cookie consent' },
    definition: {
      label: 'Cookie Consent',
      description:
        'The site’s cookie banner, as the EU asks of a site that sets cookies it does not need: shown until the ' +
        'visitor decides, then kept out of the page — what they decided is `consent` (`{{ consent.analytics }}`), ' +
        'kept in a cookie of the browser’s that the server reads too, so it is never drawn and taken away. Its own ' +
        'elements say everything: its `cookieConsentButton`s decide (`acceptAll`, `rejectOptional`, `save`, ' +
        '`settings`), its `cookieConsentSettings` holds a `cookieConsentCategory` per category, ticked and saved. ' +
        '`categories` are the ones the site asks about — `preferences`, `analytics`, `marketing`; `necessary` is never ' +
        'asked — and an `embed` or a `video` that needs one waits for it (`consent`). Placed once, in a layout; a ' +
        '"Cookie settings" link anywhere brings it back with its `reopenCookieConsent` step.',
      items: []
    },
    market: {
      category: 'user',
      icon: 'fa-solid fa-cookie-bite'
    },
    defaultStyle: {
      style: {
        base: {
          default: {
            position: 'fixed',
            right: '16px',
            bottom: '16px',
            'z-index': '1000',
            display: 'flex',
            'flex-direction': 'column',
            gap: '12px',
            width: '360px',
            'max-width': 'calc(100vw - 32px)',
            'max-height': 'calc(100dvh - 32px)',
            'overflow-y': 'auto',
            'padding-top': '16px',
            'padding-bottom': '16px',
            'padding-left': '16px',
            'padding-right': '16px',
            'border-top-left-radius': '12px',
            'border-top-right-radius': '12px',
            'border-bottom-left-radius': '12px',
            'border-bottom-right-radius': '12px',
            'border-width': '1px',
            'border-style': 'solid',
            'border-color': 'light-dark(rgb(0 0 0 / 12%), rgb(255 255 255 / 14%))',
            'background-color': 'light-dark(white, oklch(0.21 0.006 285.885))',
            color: 'light-dark(oklch(0.21 0.006 285.885), white)',
            'box-shadow': '0 12px 32px rgb(0 0 0 / 18%)',
            'font-size': '14px',
            'line-height': '1.5'
          }
        }
      },
      subTypes: {}
    }
  },
  initialItems: [
    { type: 'heading', attributes: { content: 'Cookies on this site', subType: 'h2' } },
    {
      type: 'paragraph',
      attributes: {
        content:
          'We use the cookies this site needs to work. With your permission we would also use others, to remember your ' +
          'preferences, measure visits and show you relevant content. You can change your choice at any time.'
      }
    },
    { type: 'cookieConsentButton', attributes: { action: 'acceptAll', content: 'Accept all' } },
    { type: 'cookieConsentButton', attributes: { action: 'rejectOptional', content: 'Only necessary' } },
    { type: 'cookieConsentButton', attributes: { action: 'settings', content: 'Settings' } },
    'cookieConsentSettings'
  ]
});

export default declaration;
