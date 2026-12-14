import { band, button, card, cellOf, columnsOf, contentOf, headingLook, intro, textLook } from './kit';
import { column, grid, object, row } from './spec';
import { words } from './words';

import type { SketchBlockEntry } from './types';

const navigation: SketchBlockEntry = {
  id: 'navigation',
  title: 'Top bar',
  what: 'The name, a few links and the main action across the top',
  section: 'Navigation',
  build: ({ width, palette }) => {
    const content = contentOf(width, 1280);
    const narrow = content < 700;
    const brand = words('heading', 'Brand', narrow ? 110 : 140, headingLook(palette, 22), 'brand');
    const action = button(palette, narrow ? 'Start' : 'Get started', true, narrow ? 110 : 140);
    const links = !narrow
      ? [
          row(
            { name: 'links', gap: 24 },
            ['Product', 'Pricing', 'About'].map(link => words('link', link, 90, textLook(palette, 16, 'start', false)))
          )
        ]
      : [object('icon', 44, 44, { text: 'fa-solid fa-bars', name: 'menu', look: { color: palette.text } })];
    const items = [brand, ...links, action];
    const used = items.reduce((sum, each) => sum + each.width, 0);
    // The row's own padding taken off, what is left spread between its items: the name left, the action right.
    const spread = Math.max(16, Math.floor((content - 32 - used) / (items.length - 1)));

    return column(
      width,
      {
        name: 'navigation',
        align: 'center',
        gap: 0,
        look: { fill: palette.surface, border: { width: 1, color: palette.line } }
      },
      [row({ width: content, gap: spread, padding: 16 }, items)]
    );
  }
};

const heroCentered: SketchBlockEntry = {
  id: 'hero-centered',
  title: 'Hero, centred',
  what: 'A headline, a line under it and two actions, centred',
  section: 'Heroes',
  build: context => {
    const { width, palette } = context;
    const content = Math.min(contentOf(width), 820);

    return band(
      context,
      'hero',
      [
        column(content, { gap: 24, align: 'center' }, [
          words('text', 'New — what changed this season', content, {
            ...textLook(palette, 14, 'center'),
            fontWeight: 600
          }),
          words(
            'heading',
            'Say what it is, in one line that sticks',
            content,
            headingLook(palette, width >= 700 ? 56 : 36, 'center')
          ),
          words(
            'text',
            'One or two sentences on who it is for and what it does for them — the reason to read on.',
            content,
            textLook(palette, 20, 'center')
          ),
          row({ name: 'actions', gap: 12 }, [button(palette, 'Get started'), button(palette, 'Learn more', false)])
        ])
      ],
      { vertical: width >= 700 ? 120 : 64 }
    );
  }
};

const heroSplit: SketchBlockEntry = {
  id: 'hero-split',
  title: 'Hero with a picture',
  what: 'The headline and actions on one side, a picture on the other — stacked on a phone',
  section: 'Heroes',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const side = width >= 900;
    const half = side ? (content - 48) / 2 : content;
    const copy = column(half, { name: 'copy', gap: 20 }, [
      words('heading', 'Say what it is, in one line that sticks', half, headingLook(palette, side ? 52 : 36)),
      words('text', 'One or two sentences on who it is for and what it does for them.', half, textLook(palette, 20)),
      row({ name: 'actions', gap: 12 }, [
        button(palette, 'Get started', true, 160),
        button(palette, 'See how', false, 140)
      ])
    ]);
    const picture = object('image', half, side ? 420 : 260, { alt: 'The product in use', look: { radius: 20 } });

    return band(
      context,
      'hero',
      [
        side
          ? row({ width: content, gap: 48, align: 'center' }, [copy, picture])
          : column(content, { gap: 32 }, [copy, picture])
      ],
      { vertical: side ? 96 : 56 }
    );
  }
};

const logos: SketchBlockEntry = {
  id: 'logos',
  title: 'Logos',
  what: 'Who already uses it: a line and a row of logos',
  section: 'Social proof',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = content >= 900 ? 6 : content >= 600 ? 3 : 2;
    const cell = cellOf(content, columns, 24);

    return band(
      context,
      'logos',
      [
        words('text', 'Trusted by teams at', content, textLook(palette, 14, 'center')),
        grid(
          content,
          columns,
          { gap: 24 },
          Array.from({ length: columns }, (_, index) =>
            object('shape', cell, 40, {
              name: `logo ${String(index + 1)}`,
              shape: 'rectangle',
              look: { fill: palette.raised, radius: 8 }
            })
          )
        )
      ],
      { vertical: 48, gap: 20 }
    );
  }
};

const features: SketchBlockEntry = {
  id: 'features',
  title: 'Features',
  what: 'A heading and cards of what it does, each with an icon',
  section: 'Features',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = columnsOf(content);
    const cell = cellOf(content, columns);
    const items = [
      ['fa-solid fa-bolt', 'Fast to start', 'What the first minute looks like, in a sentence.'],
      ['fa-solid fa-shield-halved', 'Safe by default', 'What it takes care of so nobody has to.'],
      ['fa-solid fa-users', 'Made for teams', 'How people work on it together.']
    ];

    return band(context, 'features', [
      ...intro(palette, content, 'Everything it does, at a glance', 'Three reasons people choose it.', 'center'),
      grid(
        content,
        columns,
        { gap: 24 },
        items.map(([icon, title, line]) =>
          card(
            palette,
            cell,
            [
              object('icon', 40, 40, { text: icon, look: { color: palette.primary } }),
              words('heading', title, cell - 48, headingLook(palette, 22)),
              words('text', line, cell - 48, textLook(palette, 16))
            ],
            'feature'
          )
        )
      )
    ]);
  }
};

const featureSplit: SketchBlockEntry = {
  id: 'feature-split',
  title: 'Feature with a picture',
  what: 'One thing it does, told beside a picture',
  section: 'Features',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const side = width >= 900;
    const half = side ? (content - 48) / 2 : content;
    const copy = column(half, { name: 'copy', gap: 16 }, [
      words('heading', 'One thing it does better than anything else', half, headingLook(palette, side ? 36 : 28)),
      words('text', 'Show it in use: what someone does, and what they get for it.', half, textLook(palette, 18)),
      ...['It saves an afternoon a week', 'It works with what you have', 'It grows with the team'].map(line =>
        words('text', `✓ ${line}`, half, textLook(palette, 16, 'start', false))
      )
    ]);
    const picture = object('image', half, side ? 360 : 240, { alt: 'The feature in use', look: { radius: 16 } });

    return band(context, 'feature', [
      side
        ? row({ width: content, gap: 48, align: 'center' }, [picture, copy])
        : column(content, { gap: 32 }, [copy, picture])
    ]);
  }
};

const stats: SketchBlockEntry = {
  id: 'stats',
  title: 'Numbers',
  what: 'Three or four numbers that prove it',
  section: 'Social proof',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = content >= 900 ? 4 : 2;
    const cell = cellOf(content, columns);

    return band(
      context,
      'numbers',
      [
        grid(
          content,
          columns,
          { gap: 24 },
          [
            ['12k', 'teams'],
            ['98%', 'stay a year'],
            ['4.9', 'average rating'],
            ['24/7', 'support']
          ].map(([value, label]) =>
            column(cell, { name: 'number', gap: 4, align: 'center' }, [
              words('heading', value, cell, headingLook(palette, 44, 'center')),
              words('text', label, cell, textLook(palette, 16, 'center'))
            ])
          )
        )
      ],
      { vertical: 64, fill: palette.raised }
    );
  }
};

const pricing: SketchBlockEntry = {
  id: 'pricing',
  title: 'Pricing',
  what: 'Three plans side by side, the middle one marked',
  section: 'Pricing',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = columnsOf(content);
    const cell = cellOf(content, columns);
    const plans = [
      ['Starter', '€0', 'For trying it out', ['One project', 'Community help']],
      ['Pro', '€19', 'For people who use it every day', ['Unlimited projects', 'Priority help', 'Every feature']],
      ['Team', '€49', 'For a team working together', ['Everything in Pro', 'Roles and access', 'Shared billing']]
    ] as const;

    return band(context, 'pricing', [
      ...intro(palette, content, 'Simple pricing', 'Start free. Change plan whenever you like.', 'center'),
      grid(
        content,
        columns,
        { gap: 24, align: 'stretch' },
        plans.map(([name, price, line, items], index) =>
          column(
            cell,
            {
              name: `plan ${name}`,
              padding: 28,
              gap: 14,
              look: {
                fill: palette.raised,
                radius: 16,
                border: { width: index === 1 ? 2 : 1, color: index === 1 ? palette.primary : palette.line }
              }
            },
            [
              words('heading', name, cell - 56, headingLook(palette, 20)),
              words('heading', `${price} / month`, cell - 56, headingLook(palette, 36)),
              words('text', line, cell - 56, textLook(palette, 16)),
              ...items.map(item => words('text', `✓ ${item}`, cell - 56, textLook(palette, 16, 'start', false))),
              button(palette, index === 0 ? 'Start free' : `Choose ${name}`, index === 1, cell - 56)
            ]
          )
        )
      )
    ]);
  }
};

const testimonials: SketchBlockEntry = {
  id: 'testimonials',
  title: 'Testimonials',
  what: 'What people say, in their words, with who they are',
  section: 'Social proof',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = columnsOf(content);
    const cell = cellOf(content, columns);
    const quotes = [
      ['“It took us an afternoon to move everything over.”', 'Ana Ruiz', 'Product lead'],
      ['“The first tool the whole team actually opens.”', 'Sam Okafor', 'Designer'],
      ['“We shipped the new site in a week.”', 'Lea Martin', 'Founder']
    ];

    return band(
      context,
      'testimonials',
      [
        ...intro(palette, content, 'People like it', 'A few words from the people who use it.', 'center'),
        grid(
          content,
          columns,
          { gap: 24 },
          quotes.map(([quote, person, role]) =>
            card(
              palette,
              cell,
              [
                words('text', quote, cell - 48, textLook(palette, 18, 'start', false)),
                words('text', person, cell - 48, { ...textLook(palette, 16, 'start', false), fontWeight: 600 }),
                words('text', role, cell - 48, textLook(palette, 14))
              ],
              'testimonial'
            )
          )
        )
      ],
      { fill: palette.surface }
    );
  }
};

const questions: SketchBlockEntry = {
  id: 'questions',
  title: 'Questions',
  what: 'The questions people ask before they start, answered',
  section: 'Questions',
  build: context => {
    const { width, palette } = context;
    const content = Math.min(contentOf(width), 760);
    const pairs = [
      ['Can I try it before paying?', 'Yes — the free plan has no time limit and asks for no card.'],
      ['Can I change plans later?', 'Whenever you like; the difference is worked out to the day.'],
      ['Where is my data kept?', 'In the EU, encrypted, and you can take all of it with you.']
    ];

    return band(
      context,
      'questions',
      [
        words('heading', 'Questions', content, headingLook(palette, 36)),
        ...pairs.map(([question, answer]) =>
          column(
            content,
            { name: 'question', gap: 8, padding: 20, look: { border: { width: 1, color: palette.line }, radius: 12 } },
            [
              words('heading', question, content - 40, headingLook(palette, 20)),
              words('text', answer, content - 40, textLook(palette, 16))
            ]
          )
        )
      ],
      { gap: 16 }
    );
  }
};

const callToAction: SketchBlockEntry = {
  id: 'call-to-action',
  title: 'Call to action',
  what: 'A band that asks for the one thing that matters',
  section: 'Calls to action',
  build: context => {
    const { width, palette } = context;
    const content = Math.min(contentOf(width), 720);

    return band(
      context,
      'call to action',
      [
        column(content, { gap: 20, align: 'center' }, [
          words('heading', 'Ready when you are', content, headingLook(palette, 40, 'center')),
          words('text', 'Start free in a minute — no card asked.', content, textLook(palette, 18, 'center')),
          button(palette, 'Get started')
        ])
      ],
      { fill: palette.raised, vertical: 96 }
    );
  }
};

/** The blocks a site is told with: its top bar, heroes, what it does, who says so, its prices and questions. */
export const MARKETING_BLOCKS: readonly SketchBlockEntry[] = [
  navigation,
  heroCentered,
  heroSplit,
  logos,
  features,
  featureSplit,
  stats,
  pricing,
  testimonials,
  questions,
  callToAction
];
