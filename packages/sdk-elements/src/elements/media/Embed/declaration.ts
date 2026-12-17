/** Static declaration for Embed: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration } from '@plitzi/sdk-shared/authoring';

import type { EmbedProps } from './Embed';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type EmbedAttributes = AuthorableAttributes<EmbedProps>;

const declaration = elementDeclaration<EmbedAttributes>()({
  type: 'embed',
  contentAttributes: ['src', 'title'],
  content: {
    attributes: {
      src: '',
      title: '',
      loading: 'lazy',
      allow: '',
      consent: ''
    },
    definition: {
      label: 'Embed',
      description:
        'Another page inside this one — a map, a video player, a form — in a frame. What it may use is its `allow`: ' +
        '`autoplay; encrypted-media; fullscreen` for a player that starts by itself, among autoplay, encrypted-media, ' +
        'fullscreen, picture-in-picture, clipboard-write and web-share alone. One that sets cookies (a YouTube ' +
        'player, a map) names their kind in `consent` — usually `marketing` — and waits for the visitor to allow it in ' +
        'the site’s `cookieConsent`, showing what it waits for and a button that allows it (`consentMessage`, ' +
        '`consentAction`, its `consent` slot).',
      styleSelectors: { consent: '' }
    },
    market: {
      category: 'media',
      icon: 'fa-solid fa-window-maximize'
    },
    defaultStyle: {
      style: {
        base: {
          default: {
            display: 'block',
            width: '100%',
            'aspect-ratio': '16 / 9',
            'border-top-width': '0px',
            'border-right-width': '0px',
            'border-bottom-width': '0px',
            'border-left-width': '0px'
          }
        },
        consent: {
          default: {
            display: 'flex',
            'flex-direction': 'column',
            'align-items': 'center',
            'justify-content': 'center',
            gap: '12px',
            width: '100%',
            height: '100%',
            'padding-top': '16px',
            'padding-bottom': '16px',
            'padding-left': '16px',
            'padding-right': '16px',
            'text-align': 'center',
            'font-size': '14px',
            'background-color': 'light-dark(rgb(0 0 0 / 5%), rgb(255 255 255 / 6%))'
          }
        }
      }
    }
  }
});

export default declaration;
