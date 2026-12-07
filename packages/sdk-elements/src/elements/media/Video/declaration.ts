/** Static declaration for Video: type, default attributes and builder metadata. Data only, no React. */
import { elementDeclaration, valuesOf } from '@plitzi/sdk-shared/authoring';

import type { VideoProps } from './Video';
import type { AuthorableAttributes } from '@plitzi/sdk-shared/authoring';

/** What this element can be authored with — its component's own props, minus what the runtime supplies. */
export type VideoAttributes = AuthorableAttributes<VideoProps>;

const declaration = elementDeclaration<VideoAttributes>()({
  type: 'video',
  contentAttributes: ['src'],
  triggers: {
    onVideoEnd: { action: 'onVideoEnd', title: 'On Video End', type: 'trigger', params: {}, preview: {} }
  },
  attributeValues: {
    reducedMotion: valuesOf<NonNullable<VideoProps['reducedMotion']>>()(['poster', 'play'])
  },
  content: {
    attributes: {
      src: '',
      poster: '',
      autoPlay: false,
      reducedMotion: 'poster',
      playsInline: false,
      loop: false,
      muted: true,
      consent: ''
    },
    definition: {
      label: 'Video',
      description:
        'Embeds a video from a URL, with a `poster` shown until its first frame. At its end (never when it loops) ' +
        '`onVideoEnd` runs a flow — an intro that gives way to what follows. `autoPlay` starts it muted; for a visitor ' +
        'who asked for less motion it stays on its poster with its controls and `onVideoEnd` runs at once ' +
        '(`reducedMotion: "play"` starts it anyway, for a video that is the content itself). ' +
        'One served by a site that sets cookies ' +
        'names their kind in `consent` and waits for the visitor to allow it in the site’s `cookieConsent` ' +
        '(`consentMessage`, `consentAction`, its `consent` slot).',
      styleSelectors: { consent: '' }
    },
    market: {
      category: 'media',
      icon: 'fa-solid fa-video'
    },
    defaultStyle: {
      style: {
        base: {
          default: {
            display: 'block',
            width: '400px',
            height: '250px'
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
