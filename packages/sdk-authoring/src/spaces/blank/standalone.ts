import { bodyText, heroBand, kicker, sectionTitle, shell } from './theme.ts';
import { container, heading, paragraph, text } from '../../elements';

import type { PageSpec } from '../../schema';

/**
 * The pages drawn when the space cannot draw the one asked: while it is under maintenance (at every address), and when
 * it cannot be served — its server out of reach, its data, or a provider marked `essential` failing (in the page's
 * place). Each stands alone, with nothing to press: nothing of the space runs then. Sent with status 503, never indexed.
 */
const standalone = (id: string, above: string, title: string, words: string): PageSpec['body'] => [
  container({
    id: `${id}-main`,
    subType: 'main',
    class: [shell, heroBand],
    children: [
      text(above, { id: `${id}-kicker`, class: kicker }),
      heading(title, { id: `${id}-title`, subType: 'h1', class: sectionTitle }),
      paragraph({ id: `${id}-lede`, class: bodyText, content: words })
    ]
  })
];

export const maintenance: PageSpec = {
  id: 'maintenance',
  name: 'Maintenance',
  type: 'maintenance',
  seoTitle: 'Back in a few minutes',
  // What the owner said as the maintenance began, or the page's own words.
  body: standalone(
    'maintenance',
    'Maintenance',
    'Back in a few minutes',
    "{{ maintenance.message|default('This site is being updated. Come back in a few minutes.') }}"
  )
};

export const unavailable: PageSpec = {
  id: 'unavailable',
  name: 'Unavailable',
  type: 'unavailable',
  seoTitle: 'Back in a moment',
  body: standalone(
    'unavailable',
    'Unavailable',
    'Back in a moment',
    'This site cannot be reached right now. Try again in a few minutes.'
  )
};
