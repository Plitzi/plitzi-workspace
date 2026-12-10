/**
 * The pages drawn when the shop cannot draw the one asked: while it is under maintenance (at every address), and when
 * it cannot be served — its server out of reach, its data, or a provider marked `essential` failing (in the page's
 * place). Each stands alone — no layout, whose menu and providers would only fail — and has nothing to press. Sent with
 * status 503, never indexed.
 */
import { container, heading, text } from '@plitzi/sdk-authoring';

import { hero, lede } from './home.ts';
import { t } from '../tokens.ts';

import type { PageSpec } from '@plitzi/sdk-authoring';

const standalone = (id: string, title: string, words: string): PageSpec['body'] => [
  container({
    id: `${id}-main`,
    subType: 'main',
    class: [
      hero,
      { minHeight: '100dvh', justifyContent: 'center', padding: '48px 24px', backgroundColor: t.background }
    ],
    children: [
      heading(title, { id: `${id}-title`, subType: 'h1', css: { margin: '0px', color: t.foreground } }),
      text(words, { id: `${id}-lede`, class: lede })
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
    'Back in a few minutes',
    "{{ maintenance.message|default('The shop is being updated. Your cart is safe — come back in a few minutes.') }}"
  )
};

export const unavailable: PageSpec = {
  id: 'unavailable',
  name: 'Unavailable',
  type: 'unavailable',
  seoTitle: 'Back in a moment',
  body: standalone(
    'unavailable',
    'Back in a moment',
    'The shop cannot be reached right now. Your cart is safe — try again in a few minutes.'
  )
};
