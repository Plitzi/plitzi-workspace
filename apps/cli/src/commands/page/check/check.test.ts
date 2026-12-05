// @vitest-environment jsdom
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { authorSpace, container } from '@plitzi/sdk-authoring';

import {
  checkAccount,
  clickedText,
  contestedText,
  inertText,
  landingProblem,
  listText,
  LOOK_PROPERTIES,
  lookChanges,
  looksInPage,
  momentChanges,
  notShownInPage,
  noPageAt,
  pageFor,
  renderedRowsInPage,
  serverErrors,
  meantOnPage,
  copiesOf,
  expectationMissed,
  wrappedLabelsInPage
} from '.';
import { readExpectation } from '../../../options';

const marked = (id: string): string => `[data-plitzi-el="${id}"]`;

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('plitzi page check / a list’s rows', () => {
  it('counts the rows the page draws, one per copy of the row inside the list, and none for a list not on it', () => {
    document.body.innerHTML = `
      <ul data-plitzi-el="feed">
        <li data-plitzi-el="feed-row"><span data-plitzi-el="feed-badge"></span></li>
        <li data-plitzi-el="feed-row"></li>
        <li data-plitzi-el="feed-row"><span data-plitzi-el="feed-badge"></span></li>
      </ul>
      <ul data-plitzi-el="empty"></ul>
      <ol data-plitzi-el="dog-vaccines"><li data-plitzi-el="vaccine-row"></li><li data-plitzi-el="vaccine-row"></li></ol>
      <ol data-plitzi-el="dog-vaccines"><li data-plitzi-el="vaccine-row"></li></ol>`;

    expect(
      renderedRowsInPage([
        { id: 'feed', selector: marked('feed'), row: [marked('feed-badge'), marked('feed-row')] },
        { id: 'empty', selector: marked('empty'), row: [marked('empty-row')] },
        { id: 'hits', selector: marked('hits'), row: [marked('hits-row')] },
        { id: 'dog-vaccines', selector: marked('dog-vaccines'), row: [marked('vaccine-row')] }
      ])
    ).toEqual([
      ['feed', [3]],
      ['empty', [0]],
      ['hits', null],
      // A list inside another's row: its rows in each copy, not only the first's.
      ['dog-vaccines', [2, 1]]
    ]);
  });

  it('says what is drawn beside what the source holds', () => {
    expect(listText('plan-list', { rendered: 3, source: 3 })).toBe('plan-list 3 rows');
    expect(listText('home-writer-list', { rendered: 4, source: 8 })).toBe('home-writer-list 4 of 8 rows');
    // A click added a row after its source was read: "3 of 2 rows" read backwards.
    expect(listText('moderation-log-list', { rendered: 3, source: 2 })).toBe(
      'moderation-log-list 3 rows drawn, more than the 2 its source held when read'
    );
    expect(listText('search-hits', { rendered: null, source: 16 })).toBe('search-hits not rendered (16 in its source)');
    expect(listText('feed', { rendered: 0, source: null })).toBe('feed reads nothing');
    // A source the address names is read by the page, not the check: what it draws is said, never "reads nothing".
    expect(listText('policy-sections', { rendered: 13, source: null })).toBe(
      'policy-sections 13 rows drawn — its source not read here (one the address names)'
    );
    // A list inside another's row, one copy left after a search: fed by its row, with no whole to count.
    expect(listText('faq-questions', { rendered: 1, source: 0 })).toBe('faq-questions 1 row, fed by the row it is in');
    expect(listText('vaccineRows', { rendered: 9, source: 9, copies: [2, 3, 4] })).toBe(
      'vaccineRows 9 rows in 3 copies (2, 3, 4) of 9 in its source'
    );
  });

  // A run read a list of written-out items as "list-1 1 row, fed by the row it is in": its children taken for one row.
  it('counts a list’s written-out children as its rows, each drawn once', () => {
    document.body.innerHTML = `
      <ul data-plitzi-el="steps"><li data-plitzi-el="step-one"></li><li data-plitzi-el="step-two"></li><li data-plitzi-el="step-three"></li></ul>`;

    expect(
      renderedRowsInPage([
        {
          id: 'steps',
          selector: marked('steps'),
          row: [marked('step-one'), marked('step-two'), marked('step-three'), marked('step-four')],
          written: true
        }
      ])
    ).toEqual([['steps', [3]]]);
    expect(listText('steps', { rendered: 3, source: 3, written: true })).toBe('steps 3 rows written out');
    expect(listText('steps', { rendered: 3, source: 4, written: true })).toBe('steps 3 of 4 rows written out');
    expect(listText('steps', { rendered: 6, source: 3, copies: [3, 3], written: true })).toBe(
      'steps 3 rows written out, drawn in 2 copies (3, 3)'
    );
  });
});

describe('plitzi page check / what the page is not showing', () => {
  it('names an element with a condition of its own that has no node, or none the browser draws', () => {
    // jsdom lays nothing out: what the browser draws is said here, by a mark on the node.
    Object.defineProperty(HTMLElement.prototype, 'checkVisibility', {
      configurable: true,
      value(this: HTMLElement) {
        return this.dataset.drawn === 'yes';
      }
    });
    document.body.innerHTML = `
      <div data-plitzi-el="shown" data-drawn="yes"></div>
      <div data-plitzi-el="folded"></div>
      <div data-plitzi-el="slot" style="display: contents"><p data-drawn="yes"></p></div>`;

    expect(notShownInPage(['shown', 'folded', 'slot', 'unmounted'].map(id => ({ id, selector: marked(id) })))).toEqual([
      'folded',
      'unmounted'
    ]);

    Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  });
});

// Two classes set the same property: which one the page shows is the question an agent cannot answer from the code.
describe('the styles an element’s classes contest', () => {
  it('says the value shown, the class it comes from and what the others say — a shorthand’s longhands once', () => {
    const corner = (property: string) => ({
      property,
      declared: [
        { className: 'button-primary', value: '12px' },
        { className: 'ent-cta-pill', value: '999px' }
      ],
      shown: '999px',
      winner: 'ent-cta-pill'
    });

    expect(
      contestedText(
        [
          ...['top-left', 'top-right', 'bottom-right', 'bottom-left'].map(at => corner(`border-${at}-radius`)),
          {
            property: 'color',
            declared: [
              { className: 'a', value: 'red' },
              { className: 'b', value: 'red' }
            ],
            shown: 'rgb(255, 0, 0)'
          }
        ],
        { 'button-primary': ['site-cta', 'write-cta'], 'ent-cta-pill': [], a: [], b: [] }
      )
    ).toEqual([
      'border-top-left-radius and 3 more like it: 999px, from ent-cta-pill (button-primary says 12px) — button-primary is also on site-cta, write-cta: changing the class itself changes them too',
      'color: rgb(255, 0, 0) — a and b all set it so; it stays rgb(255, 0, 0) without any one of them'
    ]);
  });

  // A class that shares one property may set others: only one whose every property stays is said to change nothing.
  it('says a class changes nothing only when every property it sets stays without it, and how far that was measured', () => {
    expect(inertText([{ className: 'ent-cta-pill', properties: 1 }], 1440, { 'ent-cta-pill': ['site-cta'] })).toEqual([
      'ent-cta-pill changes nothing on it at rest at 1440 px: each of the 1 property it sets stays as it is without it (a hover or another width may still need it). To drop it here, take it off this element’s `class`; ent-cta-pill is also on site-cta: changing the class itself changes it too.'
    ]);
  });
});

// A button whose flow does nothing looks like one that works, until it is clicked and every change is read off.
describe('what a click changed', () => {
  const moment = { url: '/enterprise', scrolls: { page: 3309 }, shown: ['footer', 'top'], said: [] };

  it('says where the page went, what scrolled, came and went, and the state', () => {
    expect(
      momentChanges(
        moment,
        { url: '/enterprise#plans', scrolls: { page: 0, faq: 120 }, shown: ['top', 'hero'], said: ['Link copied'] },
        { before: { menuOpen: false }, after: { menuOpen: true, faq: 'a' } }
      )
    ).toEqual([
      'went to /enterprise#plans (from /enterprise)',
      'the page scrolled 3309 → 0 px',
      'faq scrolled 0 → 120 px',
      'now shown: hero',
      'no longer shown: footer',
      'said: "Link copied"',
      'state.menuOpen: false → true',
      'state.faq: unset → "a"'
    ]);
  });

  it('says a click that changed nothing, in so many words', () => {
    expect(
      clickedText({ element: 'top', changes: momentChanges(moment, moment, { before: {}, after: {} }), failed: [] })
    ).toEqual([
      '  · clicking top changed nothing: no flow ran, the page went nowhere, nothing scrolled, appeared or went, nothing was said, and the state is as it was'
    ]);
  });

  it('says the fields it filled before the click', () => {
    expect(
      clickedText({
        element: 'send',
        filled: ['news-email = "ana@example.com"'],
        changes: ['state.newsSubscribed: unset → true'],
        failed: []
      })
    ).toEqual([
      '  · filled news-email = "ana@example.com"',
      '  · clicking send:',
      '      state.newsSubscribed: unset → true'
    ]);
  });
});

// A hover changes how things look far more often than what is on the page: its colours, its lift, its shadow.
describe('what a hover changed', () => {
  it('reads how an element and the elements inside it look, and says each property that changed', () => {
    document.body.innerHTML =
      '<a data-plitzi-el="cta" style="color: rgb(0, 0, 0)"><span data-plitzi-el="cta-arrow" style="opacity: 0.5">→</span></a>';
    const before = looksInPage({ selector: marked('cta'), properties: LOOK_PROPERTIES });
    document.querySelector<HTMLElement>(marked('cta'))?.style.setProperty('color', 'rgb(255, 0, 0)');
    document.querySelector<HTMLElement>(marked('cta-arrow'))?.style.setProperty('opacity', '1');

    expect(Object.keys(before)).toEqual(['cta', 'cta-arrow']);
    expect(lookChanges(before, looksInPage({ selector: marked('cta'), properties: LOOK_PROPERTIES }))).toEqual([
      'cta color: rgb(0, 0, 0) → rgb(255, 0, 0)',
      'cta-arrow opacity: 0.5 → 1'
    ]);
    expect(looksInPage({ selector: marked('gone'), properties: LOOK_PROPERTIES })).toEqual({});
  });

  it('says a hover it did not do at a phone’s width, and why', () => {
    expect(
      clickedText({ element: 'cta', hovered: true, skipped: 'not at 390 px — no pointer', changes: [], failed: [] })
    ).toEqual(['  · hovering cta: not at 390 px — no pointer']);
  });

  // The pointer over a button is over its row too: a hover the row carries (li:hover) is the row's, said as such.
  it('reads the elements around the one hovered, and what a hover widens', () => {
    document.body.innerHTML =
      '<li data-plitzi-el="faq-row" style="background-color: rgb(0, 0, 0)"><button data-plitzi-el="faq-question"><span data-plitzi-el="faq-rule" style="width: 32px">—</span></button></li>';
    const read = () => looksInPage({ selector: marked('faq-question'), properties: LOOK_PROPERTIES, ancestors: 3 });
    const before = read();
    document.querySelector<HTMLElement>(marked('faq-row'))?.style.setProperty('background-color', 'rgb(10, 10, 10)');
    document.querySelector<HTMLElement>(marked('faq-rule'))?.style.setProperty('width', '48px');

    expect(Object.keys(before)).toEqual(['faq-row', 'faq-question', 'faq-rule']);
    expect(lookChanges(before, read())).toEqual([
      'faq-row background-color: rgb(0, 0, 0) → rgb(10, 10, 10)',
      'faq-rule width: 32px → 48px'
    ]);
  });

  it('says a hover that changed nothing, its look included', () => {
    expect(clickedText({ element: 'cta', hovered: true, changes: [], failed: [] })).toEqual([
      '  · hovering cta changed nothing: no flow ran, the page went nowhere, nothing scrolled, appeared or went, nothing was said, the state is as it was, and it and its elements look as they did'
    ]);
    expect(
      clickedText({ element: 'cta', hovered: true, problem: 'no element cta is on this page', changes: [], failed: [] })
    ).toEqual(['  - hover: no element cta is on this page']);
  });
});

describe('the account a check signs in as', () => {
  const projectWith = async (env: string): Promise<string> => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-check-account-'));
    await fs.writeFile(path.join(root, '.env'), env);

    return root;
  };

  it('is the project’s own, from .env, and the one named over it', async () => {
    const root = await projectWith('PLITZI_CHECK_USER=carla\nPLITZI_CHECK_PASSWORD=inkwell\n');

    expect(await checkAccount(root)).toEqual({ username: 'carla', password: 'inkwell' });
    expect(await checkAccount(root, 'maya')).toEqual({ username: 'maya', password: 'inkwell' });
    await fs.rm(root, { recursive: true });
  });

  it('reads the environment over .env, as the project’s scripts do', async () => {
    const root = await projectWith('PLITZI_CHECK_USER=carla\nPLITZI_CHECK_PASSWORD=inkwell\n');
    vi.stubEnv('PLITZI_CHECK_PASSWORD', 'from-the-shell');

    expect(await checkAccount(root)).toEqual({ username: 'carla', password: 'from-the-shell' });
    vi.unstubAllEnvs();
    await fs.rm(root, { recursive: true });
  });

  // An agent in a task's copy had no .env to read the password from, and could not check a page signed in.
  it('reads its project’s account in a task’s copy, which has no .env', async () => {
    const root = await projectWith('PLITZI_CHECK_PASSWORD=acme-demo\n');
    const copy = path.join(root, 'tmp', 'plitzi-runs', 'acme', 'tasks', 't-room', 'cache', 'work');
    await fs.mkdir(copy, { recursive: true });

    expect(await checkAccount(copy, 'mika')).toEqual({ username: 'mika', password: 'acme-demo' });
    await fs.rm(root, { recursive: true });
  });

  it('is none when nothing names one, and says the password it lacks', async () => {
    const root = await projectWith('PLITZI_CHECK_USER=carla\n');

    const lacking = await checkAccount(root);

    expect(lacking && 'problem' in lacking ? lacking.problem : lacking).toContain(
      "carla signs in with the password in PLITZI_CHECK_PASSWORD: set it in the project's .env"
    );
    await fs.writeFile(path.join(root, '.env'), '');
    expect(await checkAccount(root)).toBeUndefined();
    await fs.rm(root, { recursive: true });
  });
});

describe('the page an address is answered by', () => {
  // The router's own answer (`pageAt`): the space authored, never handles made up beside it.
  const handles = authorSpace({
    name: 'Routes',
    permanentUrl: 'routes',
    pageFolders: [{ id: 'docs' }],
    pages: [
      { name: 'Home', id: 'home', slug: '', isDefault: true, body: [container({ id: 'home-box' })] },
      { name: 'Post', id: 'post', slug: 'p/{{slug}}', body: [container({ id: 'post-box' })] },
      { name: 'Lost', id: 'lost', type: 'notFound' as const, body: [container({ id: 'lost-box' })] },
      {
        name: 'Docs lost',
        id: 'docsLost',
        type: 'notFound' as const,
        folder: 'docs',
        body: [container({ id: 'docs-lost-box' })]
      },
      { name: 'Docs', id: 'docs', slug: 'intro', folder: 'docs', body: [container({ id: 'docs-box' })] },
      // A page of its own that answers a whole subtree: not a "not found" page.
      { name: 'Editor', id: 'editor', slug: 'spaces/{{spaceId}}/update/*', body: [container({ id: 'editor-box' })] }
    ]
  });

  it('is a page with a path of its own before any "not found" page — `/*` would answer `/` too', () => {
    expect(pageFor(handles, '/')).toBe('home');
    expect(pageFor(handles, '/p/hello')).toBe('post');
    expect(pageFor(handles, '/docs/intro')).toBe('docs');
  });

  it('is the page of the path alone: a query or a hash names none', () => {
    expect(pageFor(handles, '/?__pt=weather')).toBe('home');
    expect(pageFor(handles, '/p/hello?ref=mail#comments')).toBe('post');
  });

  // A scout measured /explore, the page being /rooms, and read "not drawn here" of every element.
  it('says a path no page answers, its not-found page read in its place', () => {
    expect(noPageAt(handles, '/explore')).toBe(true);
    expect(noPageAt(handles, '/p/hello')).toBe(false);
    expect(noPageAt(handles, '/')).toBe(false);
  });

  it('is a page answering a subtree by its own `*`, never the "not found" page', () => {
    expect(pageFor(handles, '/spaces/7/update/pages/home')).toBe('editor');
  });

  /** The router answers every page at its own id too: `/post` is the post page, whatever its route says. */
  it('is a page by its own id before a "not found" page, after every route', () => {
    expect(pageFor(handles, '/post')).toBe('post');
    expect(pageFor(handles, '/home')).toBe('home');
    expect(pageFor(handles, '/nope')).toBe('lost');
  });

  it('is the deepest folder’s "not found" page, then the space’s', () => {
    expect(pageFor(handles, '/docs/nope')).toBe('docsLost');
    expect(pageFor(handles, '/nope/at/all')).toBe('lost');
  });
});

/** A service of somebody else's failing for a second is looked at again; a request that is wrong fails the same way. */
describe('what a page check looks at again', () => {
  it('is what the server failed, never what it refused', () => {
    expect(
      serverErrors({
        path: '/',
        width: 1440,
        ok: false,
        checked: 1,
        problems: [],
        issues: [],
        hiddenAtWidth: [],
        outOfUse: [],
        empty: [],
        consoleErrors: [],
        failedRequests: ['500 /fn/aiko/weather', '404 /missing.png', '503 /fn/aiko/news'],
        devTools: false,
        lists: {}
      })
    ).toEqual(['500 /fn/aiko/weather', '503 /fn/aiko/news']);
  });
});

describe('a short label the page breaks onto two lines', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('is said with its lines — a long one, one on one line, blocks stacked on purpose or a lone title, is not', () => {
    document.body.innerHTML = [
      '<a data-plitzi-el="site-nav-digest" href="/digest">This week</a>',
      '<a data-plitzi-el="site-nav-home" href="/">Home</a>',
      '<a data-plitzi-el="site-brand" href="/"><i class="fa-paw"></i>Pet Friends</a>',
      '<a data-plitzi-el="home-lede" href="/about">A whole sentence that wraps as text does</a>',
      // An eyebrow over a name, two blocks stacked on purpose: two lines of one each, no label broken.
      '<a data-plitzi-el="artist-prev-card" href="/artistas/juanes"><div>Artista anterior</div><div>Juanes</div></a>',
      // A tile's title over its call — four words read apart, never "GRÁFICASCompra": no label.
      '<a data-plitzi-el="tile-gpu" href="/c/gpu"><div>TARJETAS GRÁFICAS</div><div>Compra ahora</div></a>',
      // Three words in two blocks, the title wrapping: the label said is the block that wraps.
      '<a data-plitzi-el="tile-pc" href="/c/pc"><div>PC GAMER</div><div>Ver</div></a>',
      // A track's title alone across its card column wraps as text does: a title, no label.
      '<div data-plitzi-el="track-card"><a data-plitzi-el="track-title" href="/t/1">Limitless — Elektronomia</a></div>'
    ].join('');
    // Where each sits: the menu's two entries share a row, and so do the two tiles; the rest are rows of their own.
    const rows: Record<string, [top: number, left: number, right: number]> = {
      'site-nav-digest': [0, 0, 80],
      'site-nav-home': [0, 90, 140],
      'tile-gpu': [100, 0, 200],
      'tile-pc': [100, 210, 410]
    };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const id = this.getAttribute('data-plitzi-el') ?? '';
      const order = Array.from(document.querySelectorAll('[data-plitzi-el]')).indexOf(this);
      const [top, left, right] = rows[id] ?? [200 + order * 40, 0, 210];

      return DOMRect.fromRect({ x: left, y: top, width: right - left, height: 40 });
    });
    // jsdom lays nothing out: what the browser draws is said here — two lines for the menu's squeezed label.
    vi.spyOn(HTMLElement.prototype, 'offsetParent', 'get').mockReturnValue(document.body);
    Object.defineProperty(Range.prototype, 'getClientRects', {
      configurable: true,
      value(this: Range) {
        const text = this.startContainer.textContent;

        const wraps =
          text === 'This week' ||
          text === 'TARJETAS GRÁFICAS' ||
          text === 'PC GAMER' ||
          text === 'Limitless — Elektronomia';

        return (wraps ? [0, 20] : text === 'Juanes' ? [20] : [0]).map(top => ({ top, height: 18 }));
      }
    });

    try {
      expect(wrappedLabelsInPage('a[data-plitzi-el]')).toEqual([
        { id: 'site-nav-digest', label: 'This week', lines: 2 },
        { id: 'tile-pc', label: 'PC GAMER', lines: 2 }
      ]);
    } finally {
      Reflect.deleteProperty(Range.prototype, 'getClientRects');
    }
  });
});

describe('an expected element that is not on the page', () => {
  it('says the row id a per-row name meant, or the nearest id, or nothing', () => {
    const onPage = ['summary-title', 'summary-trend', 'summary-trend', 'summary-trend', 'summary-lede'];

    expect(meantOnPage('summary-trend-luna', onPage)).toBe(
      ' — summary-trend is, 3 times: a list’s row has the same ids in every row, so none is named per row; --expect summary-trend~<text> holds when any row shows it'
    );
    expect(meantOnPage('summary-titel', onPage)).toBe(' — did you mean summary-title?');
    expect(meantOnPage('walks-filter', onPage)).toBe('');
  });
});

// A lead's "the list holds Juno" read the first row's Nova, and "a guest sees no band" could not be written: !id was an id.
describe('an expectation held to every copy of its element', () => {
  const rows = { present: 3, shown: ['Nova', 'Juno'], cut: [] };

  it('is met by any row that shows the text, and missed with what the rows show', () => {
    expect(expectationMissed({ element: 'follow-list-name', text: 'juno' }, rows, [])).toBeUndefined();
    // Written in mixed case, read as written: a display name "Juno" over a username "juno" could not be proved.
    const why = { present: 1, shown: ['juno does not get messages.'], cut: [] };
    expect(expectationMissed({ element: 'thread-why', text: 'Juno does not' }, why, [])).toBe(
      '--expect thread-why~Juno does not: thread-why shows "juno does not get messages." — in another case: a text written in mixed case is read as written (all one case to read any)'
    );
    expect(expectationMissed({ element: 'thread-why', text: 'JUNO DOES NOT' }, why, [])).toBeUndefined();
    // A stylesheet's capitals change no word written: a run's label written "Events", shown "EVENTS", failed only at the
    // finish once a later task set it in capitals.
    const capitals = { present: 1, shown: ['EVENTS'], written: ['Events'], cut: [] };
    expect(expectationMissed({ element: 'stat-events-label', text: 'Events' }, capitals, [])).toBeUndefined();
    expect(expectationMissed({ element: 'stat-events-label', text: 'Event Log' }, capitals, [])).toContain(
      'stat-events-label shows "EVENTS"'
    );
    expect(expectationMissed({ element: 'follow-list-name', text: 'Vega' }, rows, [])).toBe(
      `--expect follow-list-name~Vega: none of follow-list-name's 2 copies shows it — "Nova", "Juno"`
    );
    expect(expectationMissed({ element: 'band', text: '' }, { present: 1, shown: [], cut: [] }, [])).toBe(
      '--expect band: band is on the page, hidden'
    );
  });

  // A run's lead could not hold a singular — "1 contact" passed on "1 contacts" — and piped page play --json into jq.
  it('reads <id>=<text> as the whole text, and <id>~<text> as a part of it', () => {
    const count = { present: 1, shown: ['1 contacts'], cut: [] };

    expect(readExpectation('log-count=1 contact')).toEqual({ element: 'log-count', text: '1 contact', whole: true });
    expect(readExpectation('[data-kind="quake"]~M6')).toEqual({ element: '[data-kind="quake"]', text: 'M6' });
    expect(expectationMissed({ element: 'log-count', text: '1 contact' }, count, [])).toBeUndefined();
    expect(expectationMissed({ element: 'log-count', text: '1 contact', whole: true }, count, [])).toBe(
      '--expect log-count=1 contact: log-count shows "1 contacts"'
    );
    expect(
      expectationMissed(
        { element: 'log-count', text: '1 contact', whole: true },
        { ...count, shown: [' 1  contact '] },
        []
      )
    ).toBeUndefined();
  });

  // A run's show plate read "ROOFTOP SESSIO…" and its line held: the words were in the page, cut by an ellipsis.
  it('is met only by a copy that shows the text whole — one its box cuts reads part of it', () => {
    const plates = { present: 2, shown: ['Rooftop Sessions', 'Night Drive'], cut: [0] };
    expect(expectationMissed({ element: 'show-plate-room', text: 'Rooftop Sessions' }, plates, [])).toBe(
      '--expect show-plate-room~Rooftop Sessions: show-plate-room holds it, and a visitor reads it cut short — its text runs past a box that cuts it (an ellipsis, a clipped overflow): give it room, or let it wrap'
    );
    expect(expectationMissed({ element: 'show-plate-room', text: 'Night Drive' }, plates, [])).toBeUndefined();
    // Shown at all is shown: a cut copy is there to see.
    expect(expectationMissed({ element: 'show-plate-room', text: '' }, plates, [])).toBeUndefined();
  });

  // A run's cyclone panel, clipped by its 495 px column and under the legend, passed --expect storm-name~ARNAB: a copy
  // drawn is not one seen.
  it('is met by a copy a visitor sees, and says what keeps one drawn out of sight', () => {
    const drawn = {
      present: 2,
      drawn: [
        { id: 'storm-name', text: 'ARNAB', written: 'Arnab', cut: false, index: 0 },
        { id: 'storm-name', text: 'VANCE', written: 'Vance', cut: false, index: 1 }
      ]
    };
    const copies = copiesOf(
      drawn,
      new Map([
        [0, { seen: false as const, why: 'covered' as const, by: 'legend-area' }],
        [1, { seen: true as const, scrolled: 'left-column' }]
      ])
    );

    expect(copies).toEqual({
      present: 2,
      shown: ['VANCE'],
      written: ['Vance'],
      cut: [],
      scrolled: { 0: 'left-column' },
      unseen: [{ text: 'ARNAB', why: 'under legend-area, drawn over every part of it in sight' }]
    });
    expect(expectationMissed({ element: 'storm-name', text: 'ARNAB' }, copies, [])).toBe(
      '--expect storm-name~ARNAB: storm-name holds it, and no visitor sees it — under legend-area, drawn over every part of it in sight'
    );
    expect(expectationMissed({ element: 'storm-name', text: 'VANCE' }, copies, [])).toBeUndefined();
    // None seen is none shown: a guest's "!" holds over a copy no visitor sees.
    expect(expectationMissed({ element: 'storm-name', text: 'ARNAB', absent: true }, copies, [])).toBeUndefined();
  });

  // A scout could not hold a guest's Sign in to its `?next=`: page check read words alone, page play never failed.
  it('reads <id>[attribute]~<text> as what an attribute of it holds', () => {
    expect(readExpectation('site-sign-in[href]~next=/rooms')).toEqual({
      element: 'site-sign-in',
      attribute: 'href',
      text: 'next=/rooms'
    });
    const links = { present: 2, shown: ['/sign-in?next=%2Frooms'], cut: [] };
    expect(expectationMissed({ element: 'site-sign-in[href]', text: 'next=%2Frooms' }, links, [])).toBeUndefined();
    expect(expectationMissed({ element: 'site-sign-in[href]', text: 'next=/r/' }, links, [])).toBe(
      '--expect site-sign-in[href]~next=/r/: site-sign-in[href] shows "/sign-in?next=%2Frooms"'
    );
  });

  it('reads !<id> as none shown, and !<id>~<text> as none showing it', () => {
    expect(readExpectation('/ !home-following')).toEqual({
      element: 'home-following',
      text: '',
      absent: true,
      path: '/'
    });
    expect(readExpectation('!a b')).toBeUndefined();
    expect(
      expectationMissed({ element: 'home-following', text: '', absent: true }, { present: 1, shown: [], cut: [] }, [])
    ).toBeUndefined();
    expect(
      expectationMissed(
        { element: 'home-following', text: '', absent: true },
        { present: 1, shown: ['Ana'], cut: [] },
        []
      )
    ).toBe('--expect !home-following: home-following is shown');
    expect(expectationMissed({ element: 'follow-list-name', text: 'Juno', absent: true }, rows, [])).toBe(
      '--expect !follow-list-name~Juno: follow-list-name shows "Juno" (1 of its 2 copies)'
    );
  });
});

describe('a list drawn in every row of another', () => {
  it('says each copy is fed by its row when its source is the row’s', () => {
    expect(listText('faq-questions', { rendered: 16, source: 0, copies: [4, 4, 4, 4] })).toBe(
      'faq-questions 16 rows in 4 copies (4, 4, 4, 4), each fed by the row it is in'
    );
  });
});

describe('where a checked page landed', () => {
  const at = (path: string): string => `http://localhost:3000${path}`;

  it('is fine on the page asked, a trailing slash or a query apart', () => {
    expect(landingProblem(at('/rooms/?x=1'), '/rooms', undefined, undefined)).toBeUndefined();
  });

  it('says a page that sent a guest elsewhere, and both ways on: signing in, or saying it is meant', () => {
    const problem = landingProblem(at('/sign-in'), '/settings', undefined, undefined);

    expect(problem).toContain('/settings sent the browser to /sign-in');
    expect(problem).toContain('--as <username>');
    expect(problem).toContain('--redirects-to /sign-in');
  });

  it('is fine where --redirects-to meant it to land, and says where it went or that it stayed otherwise', () => {
    expect(landingProblem(at('/sign-in?next=%2Fsettings'), '/settings', '/sign-in', undefined)).toBeUndefined();
    expect(landingProblem(at('/'), '/settings', '/sign-in', undefined)).toBe(
      '/settings was meant to send the browser to /sign-in (--redirects-to), and it went to /'
    );
    expect(landingProblem(at('/settings'), '/settings', '/sign-in', undefined)).toBe(
      '/settings was meant to send the browser to /sign-in (--redirects-to), and it stayed'
    );
  });
});
