import { band, button, card, cellOf, columnsOf, contentOf, fieldOf, headingLook, intro, textLook } from './kit';
import { column, grid, object, row } from './spec';
import { words } from './words';

import type { SketchBlockPalette } from './palette';
import type { SketchBlockEntry } from './types';

/**
 * The pieces a wireframe is drawn with most — a video, a gallery, a map, a team, a table, tabs, a search, steps, a
 * newsletter — made of the sketch's own objects, so each reads the same as a design, a wireframe or hand-drawn.
 */

const picture = (palette: SketchBlockPalette, width: number, height: number, alt: string, radius = 16) =>
  object('image', width, height, { alt, look: { radius, fill: palette.raised } });

const dot = (palette: SketchBlockPalette, on: boolean) =>
  object('shape', 10, 10, { shape: 'ellipse', look: { fill: on ? palette.primary : palette.line } });

const video: SketchBlockEntry = {
  id: 'video',
  title: 'Video',
  what: 'A video to play, its title and how long it lasts: a tour, a story, a recipe',
  section: 'Content',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width, 960);

    return band(context, 'video', [
      column(content, { gap: 20 }, [
        ...intro(palette, content, 'See it in two minutes', 'A short tour of what it does and for whom.', 'center'),
        picture(palette, content, Math.round((content * 9) / 16), 'The video, paused on its first frame'),
        row({ gap: 12, width: content, align: 'center' }, [
          object('icon', 32, 32, { text: 'fa-solid fa-circle-play', look: { color: palette.primary, fontSize: 28 } }),
          words('text', 'Watch the tour · 2:14', content - 44, textLook(palette, 16, 'start', false))
        ])
      ])
    ]);
  }
};

const gallery: SketchBlockEntry = {
  id: 'gallery',
  title: 'Gallery',
  what: 'Pictures side by side to browse, with the dots of a carousel under them',
  section: 'Content',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = columnsOf(content);
    const cell = cellOf(content, columns, 16);

    return band(context, 'gallery', [
      column(content, { gap: 24, align: 'center' }, [
        ...intro(palette, content, 'From our kitchen', 'A look at what we make, as it leaves the pass.', 'center'),
        grid(
          content,
          columns,
          { gap: 16 },
          Array.from({ length: columns * 2 }, (_, index) =>
            picture(palette, cell, Math.round(cell * 0.75), `A picture of the gallery, ${String(index + 1)}`, 12)
          )
        ),
        row({ gap: 8 }, [dot(palette, true), dot(palette, false), dot(palette, false), dot(palette, false)])
      ])
    ]);
  }
};

const map: SketchBlockEntry = {
  id: 'map',
  title: 'Map and address',
  what: 'Where to find you: a map, the address, the hours and the way there',
  section: 'Content',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const side = content >= 700;
    const text = side ? Math.round(content * 0.36) : content;
    const mapWidth = side ? content - text - 32 : content;
    const details = column(text, { gap: 12 }, [
      words('heading', 'Find us', text, headingLook(palette, 32)),
      words('text', '14 Market Street, by the old station', text, textLook(palette, 18, 'start', false)),
      words('text', 'Open every day, noon to eleven', text, textLook(palette, 16)),
      button(palette, 'Get directions', true, Math.min(text, 200))
    ]);
    const shown = picture(palette, mapWidth, side ? 320 : 240, 'A map of the streets around us');

    return band(context, 'map', [
      side
        ? row({ gap: 32, width: content, align: 'start' }, [shown, details])
        : column(content, { gap: 24 }, [shown, details])
    ]);
  }
};

const team: SketchBlockEntry = {
  id: 'team',
  title: 'Team',
  what: 'The people behind it: a face, a name and what each does',
  section: 'Social proof',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = Math.min(4, content >= 900 ? 4 : content >= 600 ? 2 : 1);
    const cell = cellOf(content, columns);
    const inner = cell - 48;
    const people = [
      ['Lucía Martín', 'Head chef'],
      ['Tomás Ruiz', 'Pastry'],
      ['Aiko Sato', 'Front of house'],
      ['Omar Haddad', 'Sommelier']
    ];

    return band(context, 'team', [
      column(content, { gap: 32 }, [
        ...intro(palette, content, 'Who cooks for you', 'Four people, one kitchen.', 'center'),
        grid(
          content,
          columns,
          { gap: 24 },
          people.map(([name, role]) =>
            card(palette, cell, [
              object('shape', 80, 80, { shape: 'ellipse', name: 'face', look: { fill: palette.line } }),
              words('heading', name, inner, headingLook(palette, 20)),
              words('text', role, inner, textLook(palette, 16))
            ])
          )
        )
      ])
    ]);
  }
};

const table: SketchBlockEntry = {
  id: 'table',
  title: 'Table',
  what: 'Rows and columns to compare: a menu, a schedule, plans side by side',
  section: 'Content',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width, 960);
    const rows = [
      ['Dish', 'Serves', 'Price'],
      ['Tasting menu', '1', '65 €'],
      ['Family paella', '4', '58 €'],
      ['Garden plate', '1', '18 €'],
      ['Chef’s dessert', '2', '14 €']
    ];
    const cell = Math.floor((content - 48 - 32) / 3);
    const line = (cells: string[], head: boolean, index: number) =>
      row(
        {
          gap: 16,
          padding: 12,
          width: content,
          name: head ? 'header row' : `row ${String(index)}`,
          look: { fill: head || index % 2 === 0 ? palette.raised : palette.surface }
        },
        cells.map(each =>
          words('text', each, cell, { ...textLook(palette, 16, 'start', head), ...(head ? { fontWeight: 700 } : {}) })
        )
      );

    return band(context, 'table', [
      column(content, { gap: 24 }, [
        words('heading', 'What we serve', content, headingLook(palette, 32)),
        column(
          content,
          { gap: 0, name: 'rows' },
          rows.map((cells, index) => line(cells, index === 0, index))
        )
      ])
    ]);
  }
};

const tabs: SketchBlockEntry = {
  id: 'tabs',
  title: 'Tabs',
  what: 'A few views of one thing, one open at a time',
  section: 'Navigation',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width, 960);
    const tab = content >= 600 ? 160 : Math.floor((content - 16) / 3);

    return band(context, 'tabs', [
      column(content, { gap: 0 }, [
        row({ gap: 8, width: content, align: 'end' }, [
          button(palette, 'Lunch', true, tab),
          button(palette, 'Dinner', false, tab),
          button(palette, 'Drinks', false, tab)
        ]),
        object('shape', content, 2, { name: 'rule', look: { fill: palette.line } }),
        column(content, { gap: 12, padding: 24, look: { fill: palette.raised } }, [
          words('heading', 'Lunch, noon to four', content - 48, headingLook(palette, 24)),
          words(
            'text',
            'Three courses that change every week, with what the market brought in that morning.',
            content - 48,
            textLook(palette, 16)
          )
        ])
      ])
    ]);
  }
};

const search: SketchBlockEntry = {
  id: 'search',
  title: 'Search and results',
  what: 'A search box and what it found: each result a link and a line about it',
  section: 'Forms',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width, 800);
    const go = content >= 500 ? 140 : 100;
    const result = (title: string, line: string) =>
      column(content, { gap: 4 }, [
        words('link', title, content, { ...textLook(palette, 18, 'start', false), color: palette.primary }),
        words('text', line, content, textLook(palette, 16))
      ]);

    return band(context, 'search', [
      column(content, { gap: 24 }, [
        row({ gap: 12, width: content, align: 'end' }, [
          fieldOf(palette, 'Search the menu', 'Paella, vegan, gluten free…', content - go - 12),
          button(palette, 'Search', true, go)
        ]),
        result('Family paella', 'Saffron rice, seafood and greens from the garden — for four.'),
        result('Garden plate', 'What the garden gives this week, roasted, raw and pickled.'),
        result('Chef’s dessert', 'Burnt cheesecake with figs, to share.')
      ])
    ]);
  }
};

const steps: SketchBlockEntry = {
  id: 'steps',
  title: 'Steps',
  what: 'How it works, in a few numbered steps',
  section: 'Features',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width);
    const columns = columnsOf(content, 3);
    const cell = cellOf(content, columns);
    const inner = cell - 48;
    const said = [
      ['1 · Choose', 'Pick a menu, or tell us what you feel like.'],
      ['2 · Book', 'A table, a time, and anything we should know.'],
      ['3 · Enjoy', 'Come hungry: the rest is ours.']
    ];

    return band(context, 'steps', [
      column(content, { gap: 32 }, [
        ...intro(palette, content, 'How it works', 'Three steps from craving to table.', 'center'),
        grid(
          content,
          columns,
          { gap: 24 },
          said.map(([title, line]) =>
            card(palette, cell, [
              words('heading', title, inner, headingLook(palette, 22)),
              words('text', line, inner, textLook(palette, 16))
            ])
          )
        )
      ])
    ]);
  }
};

const newsletter: SketchBlockEntry = {
  id: 'newsletter',
  title: 'Newsletter',
  what: 'A line of news by email: an address to leave and a button',
  section: 'Calls to action',
  build: context => {
    const { width, palette } = context;
    const content = contentOf(width, 640);
    const go = content >= 500 ? 160 : 110;

    return band(
      context,
      'newsletter',
      [
        column(content, { gap: 16 }, [
          ...intro(
            palette,
            content,
            'News from the kitchen',
            'One email a month: new dishes, events and the odd recipe.',
            'center'
          ),
          row({ gap: 12, width: content, align: 'end' }, [
            fieldOf(palette, 'Your email', 'ana@example.com', content - go - 12),
            button(palette, 'Subscribe', true, go)
          ])
        ])
      ],
      { fill: palette.raised }
    );
  }
};

export const INTERFACE_BLOCKS: readonly SketchBlockEntry[] = [
  video,
  gallery,
  map,
  team,
  table,
  tabs,
  search,
  steps,
  newsletter
];
