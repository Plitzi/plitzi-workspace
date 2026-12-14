import { band, button, card, cellOf, columnsOf, contentOf, fieldOf, headingLook, sideOf, textLook } from './kit';
import { column, grid, object, row } from './spec';
import { words } from './words';

import type { SketchBlockEntry } from './types';

const contact: SketchBlockEntry = {
  id: 'contact',
  title: 'Contact form',
  what: 'A way to write to you: name, email, a message and send',
  section: 'Forms',
  build: context => {
    const { width, palette } = context;
    const content = Math.min(contentOf(width), 560);

    return band(context, 'contact', [
      column(content, { gap: 16 }, [
        words('heading', 'Write to us', content, headingLook(palette, 36)),
        words('text', 'A person answers, usually within a day.', content, textLook(palette, 18)),
        fieldOf(palette, 'Name', 'Ana Ruiz', content),
        fieldOf(palette, 'Email', 'ana@example.com', content),
        fieldOf(palette, 'Message', 'What can we help with?', content, 140),
        button(palette, 'Send', true, 160)
      ])
    ]);
  }
};

const signIn: SketchBlockEntry = {
  id: 'sign-in',
  title: 'Sign in',
  what: 'A card to sign in: email, password and the way to an account',
  section: 'Forms',
  build: context => {
    const { width, palette } = context;
    const inner = Math.min(width - sideOf(width) * 2, 400);

    return band(
      context,
      'sign in',
      [
        column(
          inner + 64,
          {
            name: 'card',
            padding: 32,
            gap: 16,
            look: { fill: palette.raised, radius: 20, border: { width: 1, color: palette.line } }
          },
          [
            words('heading', 'Welcome back', inner, headingLook(palette, 28)),
            fieldOf(palette, 'Email', 'ana@example.com', inner),
            fieldOf(palette, 'Password', '••••••••', inner),
            button(palette, 'Sign in', true, inner),
            words('link', 'No account yet? Make one', inner, {
              ...textLook(palette, 15, 'center', false),
              color: palette.primary
            })
          ]
        )
      ],
      { vertical: 120 }
    );
  }
};

const posts: SketchBlockEntry = {
  id: 'posts',
  title: 'Posts',
  what: 'The latest posts as cards: a picture, a date, a title and a line',
  section: 'Content',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = columnsOf(content);
    const cell = cellOf(content, columns);

    return band(context, 'posts', [
      words('heading', 'From the blog', content, headingLook(palette, 36)),
      grid(
        content,
        columns,
        { gap: 24 },
        ['How we work', 'What we learned this year', 'A guide to getting started'].map(title =>
          column(cell, { name: 'post', gap: 10 }, [
            object('image', cell, Math.round(cell * 0.6), { alt: title, look: { radius: 12 } }),
            words('text', 'March 3 · 4 min read', cell, textLook(palette, 14)),
            words('heading', title, cell, headingLook(palette, 22)),
            words('text', 'A line on what the post says, to want to read it.', cell, textLook(palette, 16))
          ])
        )
      )
    ]);
  }
};

const article: SketchBlockEntry = {
  id: 'article',
  title: 'Article',
  what: 'A long read: title, byline, a picture and paragraphs',
  section: 'Content',
  build: context => {
    const { width, palette } = context;
    const content = Math.min(contentOf(width), 720);
    const paragraph =
      'A paragraph of the article. It says one thing, with an example, and leads to the next — long enough to read as the real thing will.';

    return band(context, 'article', [
      words(
        'heading',
        'The title of the article, as it will read',
        content,
        headingLook(palette, width >= 700 ? 44 : 32)
      ),
      words('text', 'By Ana Ruiz · March 3', content, textLook(palette, 15)),
      object('image', content, Math.round(content * 0.5), {
        alt: 'The picture the article opens with',
        look: { radius: 12 }
      }),
      words('text', paragraph, content, textLook(palette, 18, 'start', false)),
      words('text', paragraph, content, textLook(palette, 18, 'start', false))
    ]);
  }
};

const dashboard: SketchBlockEntry = {
  id: 'dashboard',
  title: 'Dashboard',
  what: 'An app screen: a menu at the side, numbers, a chart and a list',
  section: 'App',
  build: ({ width, palette }) => {
    const wide = width >= 900;
    const menu = 240;
    const main = wide ? width - menu : width;
    const inner = main - 64;
    const columns = inner >= 700 ? 3 : 1;
    const cell = cellOf(inner, columns);
    const body = column(main, { name: 'main', padding: 32, gap: 24, look: { fill: palette.surface } }, [
      words('heading', 'Overview', inner, headingLook(palette, 28)),
      grid(
        inner,
        columns,
        { gap: 24 },
        [
          ['Revenue', '€12,480'],
          ['Orders', '342'],
          ['New people', '58']
        ].map(([label, value]) =>
          card(
            palette,
            cell,
            [
              words('text', label, cell - 48, textLook(palette, 14)),
              words('heading', value, cell - 48, headingLook(palette, 32))
            ],
            'number'
          )
        )
      ),
      object('shape', inner, 260, { name: 'chart', shape: 'rectangle', look: { fill: palette.raised, radius: 16 } }),
      ...['Order #1042 — paid', 'Order #1041 — on its way', 'Order #1040 — delivered'].map(line =>
        column(
          inner,
          { name: 'row', padding: 16, gap: 0, look: { border: { width: 1, color: palette.line }, radius: 10 } },
          [words('text', line, inner - 32, textLook(palette, 16, 'start', false))]
        )
      )
    ]);
    if (!wide) {
      return column(width, { name: 'dashboard', gap: 0 }, [body]);
    }

    const side = column(menu, { name: 'menu', padding: 24, gap: 12, look: { fill: palette.raised } }, [
      words('heading', 'Brand', menu - 48, headingLook(palette, 22)),
      ...['Overview', 'Orders', 'People', 'Settings'].map(link =>
        words('link', link, menu - 48, textLook(palette, 16, 'start', false))
      )
    ]);
    const tall = Math.max(side.height, body.height);

    return row({ name: 'dashboard', width, gap: 0, align: 'stretch' }, [
      { ...side, height: tall },
      { ...body, height: tall }
    ]);
  }
};

const footer: SketchBlockEntry = {
  id: 'footer',
  title: 'Footer',
  what: 'Columns of links, and the small print',
  section: 'Footers',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = content >= 700 ? 4 : 2;
    const cell = cellOf(content, columns, 24);
    const groups = [
      ['Product', ['Features', 'Pricing', 'Changelog']],
      ['Company', ['About', 'Careers', 'Contact']],
      ['Help', ['Docs', 'Guides', 'Status']],
      ['Legal', ['Privacy', 'Terms', 'Cookies']]
    ] as const;

    return band(
      context,
      'footer',
      [
        grid(
          content,
          columns,
          { gap: 24 },
          groups.map(([title, links]) =>
            column(cell, { name: title, gap: 8 }, [
              words('text', title, cell, { ...textLook(palette, 14, 'start', false), fontWeight: 600 }),
              ...links.map(link => words('link', link, cell, textLook(palette, 14)))
            ])
          )
        ),
        words('text', '© 2026 Brand. All rights reserved.', content, textLook(palette, 13))
      ],
      { fill: palette.raised, vertical: 56 }
    );
  }
};

/** The blocks of what people use: forms, posts and articles, an app screen, and the footer. */
export const USE_BLOCKS: readonly SketchBlockEntry[] = [contact, signIn, posts, article, dashboard, footer];
