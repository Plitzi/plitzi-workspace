import {
  authorSpace,
  button,
  container,
  defineAction,
  formControl,
  form,
  heading,
  link,
  list,
  listItem,
  named,
  onChange,
  onClick,
  onInterval,
  onSubmit,
  paragraph,
  parseE2eSteps,
  runServerAction,
  setState,
  stepState,
  styles,
  text
} from '@plitzi/sdk-authoring';

import type { AuthoredSpace } from '@plitzi/sdk-authoring';
import type { E2eTest } from '@plitzi/sdk-shared';

/**
 * A shop its journeys are played in, in the server's test page: a counter, a menu that opens in CSS alone, a form, a
 * clock, an action of the server, two pages — one of everything the player does in a browser's place.
 */

const menu = styles('jr-menu', { width: 240, padding: 12 });
const panel = styles('jr-panel', {
  css: { desktop: { display: 'none', padding: 8 } },
  ancestors: { [menu.name]: { states: { hover: { display: 'block' } } } }
});

const journey = ({ steps, ...test }: Omit<E2eTest, 'steps'> & { steps: string[] }): E2eTest => {
  const read = parseE2eSteps(steps.join('\n'));
  if ('problem' in read) {
    throw new Error(`${test.id}: ${read.problem}`);
  }

  return { ...test, steps: read };
};

const JOURNEYS: E2eTest[] = [
  journey({
    id: 'buys',
    title: 'A visitor fills the basket and goes to pay',
    page: '/',
    steps: ['click jr-add', 'click jr-add', 'expect-text jr-count = 2', 'click jr-to-pay', 'expect-shown jr-pay-title']
  }),
  journey({
    id: 'back',
    title: 'Back, and loaded again',
    page: '/',
    steps: [
      'goto /pay',
      'expect-shown jr-pay-title',
      'back',
      'expect-shown jr-title',
      'click jr-add',
      'expect-text jr-count = 1',
      'reload',
      'expect-text jr-count = 0'
    ]
  }),
  journey({
    id: 'holds',
    title: 'What a page holds: how many, what a field has, whether a button and a box are on',
    page: '/',
    steps: [
      'expect-page /',
      'expect-count jr-loaf = 3',
      'expect-enabled jr-quote',
      'expect-unchecked jr-closed',
      'click jr-closed',
      'expect-checked jr-closed',
      'expect-disabled jr-quote',
      'type jr-name "Ada"',
      'expect-value jr-name Ada'
    ]
  }),
  journey({
    id: 'stays',
    title: 'A page gone to by its link is the page loaded again',
    page: '/',
    steps: [
      'click jr-to-pay',
      'expect-page /pay',
      'reload',
      'expect-page /pay',
      'expect-shown jr-pay-title',
      'back',
      'expect-page /'
    ]
  }),
  journey({
    id: 'hovers',
    title: 'A menu that opens in CSS alone',
    page: '/',
    steps: [
      'expect-hidden jr-panel',
      'hover jr-menu',
      'expect-shown jr-panel',
      'click jr-add',
      'expect-hidden jr-panel'
    ]
  }),
  journey({
    id: 'types',
    title: 'A form filled and sent with the keyboard',
    page: '/',
    steps: ['type jr-name "Ada"', 'press Enter', 'expect-text jr-sent = Ada']
  }),
  journey({
    id: 'tabs',
    title: 'Tab moves the focus and Space presses',
    page: '/',
    steps: ['click jr-add', 'press Tab', 'press Space', 'expect-text jr-last = second']
  }),
  journey({
    id: 'waits',
    title: 'A held clock moved on',
    page: '/',
    clock: '2026-10-25T20:00:00Z',
    steps: ['expect-text jr-ticks = 0', 'tick 3m', 'expect-text jr-ticks = 3']
  }),
  journey({
    id: 'answers',
    title: 'An action of the server answered by the journey',
    page: '/',
    answers: { 'jr-quote': { price: '12 €' } },
    steps: ['click jr-quote', 'expect-text jr-price = 12 €']
  }),
  journey({
    id: 'fails',
    title: 'What does not hold is said',
    page: '/',
    steps: ['click jr-add', 'expect-text jr-count = 7', 'click jr-add']
  })
];

/** What the server answers when a journey does not: another price, so a journey that asked it is told apart. */
export const QUOTE_ACTION = defineAction({
  id: 'jr-quote',
  name: 'Quote',
  trigger: { id: 'called', type: 'call', access: 'public', input: {} },
  steps: [{ id: 'hold', task: 'flow.delay', params: { milliseconds: '1' } }],
  output: '{"price": "99 €"}'
});

export const journeysSpace = (): AuthoredSpace =>
  authorSpace({
    name: 'journeys',
    permanentUrl: 'journeys',
    classes: { [menu.name]: menu, [panel.name]: panel },
    pages: [
      {
        id: 'jr-home',
        name: 'Home',
        slug: '',
        body: [
          heading('The shop', { id: 'jr-title', subType: 'h1' }),
          container({
            id: 'jr-menu',
            class: menu,
            children: [
              text('Menu', { id: 'jr-menu-label' }),
              container({ id: 'jr-panel', class: panel, children: [text('Bread')] })
            ]
          }),
          button({ id: 'jr-add', content: 'Add', flows: [[onClick(), stepState({ key: 'count', by: 1 })]] }),
          button({
            id: 'jr-second',
            content: 'Second',
            flows: [[onClick(), setState({ key: 'last', type: 'text', value: 'second' })]]
          }),
          text('0', { id: 'jr-count', bind: { content: 'state.count' } }),
          text('none', { id: 'jr-last', bind: { content: 'state.last' } }),
          form({
            id: 'jr-form',
            managedByInteractions: true,
            flows: [
              [named('sent', onSubmit()), setState({ key: 'sent', type: 'text', value: '{{ sent.values.name }}' })]
            ],
            children: [formControl({ id: 'jr-name', name: 'name', label: 'Name' })]
          }),
          formControl({
            id: 'jr-closed',
            name: 'closed',
            subType: 'checkbox',
            label: 'The shop is closed',
            flows: [
              [named('ticked', onChange()), setState({ key: 'closed', type: 'boolean', value: '{{ ticked.value }}' })]
            ]
          }),
          list({
            id: 'jr-loaves',
            items: [{ name: 'Rye' }, { name: 'Oat' }, { name: 'Spelt' }],
            row: r => listItem({ id: 'jr-loaf', children: [text({ from: `${r.item}.name` })] })
          }),
          paragraph('nobody', { id: 'jr-sent', bind: { content: 'state.sent' } }),
          container({
            id: 'jr-clock',
            flows: [[onInterval(60_000), stepState({ key: 'ticks', by: 1 })]],
            children: [text('0', { id: 'jr-ticks', bind: { content: 'state.ticks' } })]
          }),
          button({
            id: 'jr-quote',
            content: 'Quote',
            bind: { disabled: 'state.closed' },
            flows: [
              [
                onClick(),
                named('quote', runServerAction({ actionId: 'jr-quote', input: {}, mode: 'await' })),
                setState({ key: 'price', type: 'text', value: '{{ quote.output.price }}' })
              ]
            ]
          }),
          text('no price', { id: 'jr-price', bind: { content: 'state.price' } }),
          link({ id: 'jr-to-pay', href: 'jr-pay', content: 'Pay' })
        ]
      },
      {
        id: 'jr-pay',
        name: 'Pay',
        slug: 'pay',
        body: [
          heading('Pay', { id: 'jr-pay-title', subType: 'h1' }),
          link({ id: 'jr-home-link', href: 'jr-home', content: 'Home' })
        ]
      }
    ],
    tests: { e2e: JOURNEYS }
  });
