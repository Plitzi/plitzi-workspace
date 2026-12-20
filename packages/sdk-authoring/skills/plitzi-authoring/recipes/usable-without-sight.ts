/**
 * Controls a screen reader and a browser agent can use: an icon-only button says what it does, a clickable card IS a
 * button, a field keeps its label out of sight rather than dropping it, a picture says what it shows or that it only
 * decorates.
 */
import { button, container, formControl, image, onClick, setState, styles, text } from '@plitzi/sdk-authoring';

import type { SpaceSpec } from '@plitzi/sdk-authoring';

const card = styles('plan-card', {
  display: 'flex',
  'flex-direction': 'column',
  padding: '16px',
  'text-align': 'left'
});
const photo = styles('team-photo', { width: '100%' });
const grain = styles('grain', { width: '64px' });

export const recipe: SpaceSpec = {
  name: 'Accessible',
  permanentUrl: 'accessible',
  settings: { siteName: 'Accessible', language: 'en', shareImage: '/og.png' },
  pages: [
    {
      id: 'home',
      name: 'Home',
      slug: '',
      body: [
        container({
          subType: 'main',
          children: [
            button({ content: '', title: 'Search', icon: 'fa-solid fa-magnifying-glass' }),
            button({
              content: '',
              class: card,
              children: [text('Pro'), text('12 € a month')],
              flows: [[onClick(), setState({ key: 'plan', type: 'text', value: 'pro' })]]
            }),
            formControl({ name: 'q', label: 'Search the docs', hideLabel: true, placeholder: 'Search…' }),
            image({
              src: '/team.jpg',
              alt: 'The team at the 2026 offsite',
              width: 1200,
              height: 800,
              fetchPriority: 'high',
              class: photo
            }),
            image({ src: '/grain.png', decorative: true, width: 64, height: 64, class: grain })
          ]
        })
      ]
    }
  ]
};
