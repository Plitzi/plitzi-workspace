import { describe, expect, it } from 'vitest';

import * as authoring from './index';
import { IDENTITY } from './schema/tests/space';

import type { ElementSpec, StepSpec } from './index';

/**
 * The surface, in the environment it exists for.
 *
 * Every fragment is tested by the package that owns it. What only this package can answer is whether the five of
 * them compose into one import that works in Node, with no browser and nothing React anywhere near it — which is
 * the whole reason it is a package rather than a folder.
 */
describe('the authoring surface', () => {
  it('brings every fragment: elements, style, interactions and the schema that writes them', () => {
    expect(typeof authoring.heading).toBe('function');
    expect(typeof authoring.css).toBe('function');
    expect(typeof authoring.onClick).toBe('function');
    expect(typeof authoring.setState).toBe('function');
    expect(typeof authoring.authorSpace).toBe('function');
    expect(typeof authoring.validateSpace).toBe('function');
    expect(typeof authoring.authorSnippet).toBe('function');
    expect(typeof authoring.validateSnippet).toBe('function');
  });

  it('authors a space end to end, in Node, with no browser anywhere', () => {
    const { schema, style, warnings } = authoring.authorSpace({
      name: 'Smoke',
      settings: IDENTITY,
      permanentUrl: 'smoke',
      classes: { card: { padding: '24px 16px', 'border-radius': '8px' } },
      pages: [
        {
          name: 'Home',
          slug: '',
          body: [authoring.container({ class: 'card', children: [authoring.heading('Hello', { subType: 'h2' })] })]
        }
      ]
    });

    // The page's three, beside the page for an unknown address a space that declares none is given.
    expect(Object.values(schema.flat).filter(element => element.definition.rootId !== 'plitzi-not-found')).toHaveLength(
      3
    );
    expect(schema.flat['plitzi-not-found'].attributes).toMatchObject({ pageType: 'notFound' });
    expect(style.platform.desktop.card.attributes.base.default).toMatchObject({ 'padding-top': '24px' });
    expect(warnings).toEqual([]);
  });

  it('authors a snippet, and it is a manifest a builder can fetch', () => {
    const { snippet, warnings } = authoring.authorSnippet({
      name: 'Pricing card',
      description: 'A price and a call to action.',
      classes: { card: { padding: '24px', 'border-radius': '8px' } },
      root: authoring.container({
        class: 'card',
        children: [authoring.heading('$19', { subType: 'h3' }), authoring.button({ content: 'Start' })]
      })
    });

    expect(warnings).toEqual([]);
    expect(Object.keys(snippet.schema).toSorted()).toEqual(['flat', 'variables']);
    expect(snippet.schema.flat[snippet.definition.baseElementId].definition.parentId).toBeUndefined();
    expect(JSON.parse(JSON.stringify(snippet))).toEqual(snippet);
  });
});

/**
 * The half of a flow no document can check about itself.
 *
 * A step names an action and the module it runs on, and the runtime resolves the pair as
 * `callbacksAvailables[<on>][<action>]`. When it names nothing the control does nothing — silently. This package is
 * where the vocabulary and the writer of documents finally meet, so it is where the pair gets held to something.
 */
describe('the step vocabulary', () => {
  const spaceWith = (flow: StepSpec[]) => ({
    name: 'Flows',
    settings: IDENTITY,
    permanentUrl: 'flows',
    pages: [
      {
        name: 'Home',
        slug: '',
        body: [authoring.button({ id: 'go', content: 'Go', flows: [flow] })]
      }
    ]
  });

  it('accepts what the step builders write', () => {
    const authored = authoring.authorSpace(
      spaceWith([authoring.onClick(), authoring.authLogin({ mode: 'normal', username: 'ada', password: 'pw' })])
    );

    expect(authored.warnings).toEqual([]);
  });

  /** `mode` is the catalogue's default when left out, as it is everywhere else the step is written. */
  it('signs in with a username and password unless told otherwise', () => {
    expect(authoring.authLogin({ username: 'ada', password: 'pw' }).params).toEqual({
      mode: 'normal',
      username: 'ada',
      password: 'pw'
    });
  });

  /** A sign-in answers `ok`, never a server action's `status`: `whenSucceeded` on it would never run. */
  it('refuses asking a sign-in for a status it never publishes, and accepts asking it what it answered', () => {
    const signIn = authoring.named('signedIn', authoring.authLogin({ username: 'ada', password: 'pw' }));
    const welcome = authoring.addNotification({ content: 'Welcome back' });

    expect(() =>
      authoring.authorSpace(spaceWith([authoring.onClick(), signIn, authoring.whenSucceeded('signedIn', welcome)]))
    ).toThrow(/condition-field-unpublished[\s\S]*field: 'signedIn\.ok'/);
    expect(
      authoring.authorSpace(
        spaceWith([
          authoring.onClick(),
          signIn,
          authoring.when({ field: 'signedIn.ok', operator: '=', value: true }, welcome)
        ])
      ).warnings
    ).toEqual([]);
  });

  /** The exact shape that shipped: a real action, named on a module that never registered it. */
  it('refuses a global callback on the wrong module', () => {
    expect(() =>
      authoring.authorSpace(spaceWith([authoring.onClick(), { type: 'globalCallback', action: 'login', on: 'go' }]))
    ).toThrow(/registered on "auth"/);
  });

  /** As JSON an agent sends says it: the step builders name the module, and no module at all resolves to nothing. */
  it('runs a global callback that names no module on the one that registers it', () => {
    const { schema } = authoring.authorSpace(
      spaceWith([authoring.onClick(), { type: 'globalCallback', action: 'logout', id: 'left' }])
    );

    expect(schema.flat.go.definition.interactions?.left.elementId).toBe('auth');
  });

  it('refuses a utility given a module, which is resolved by action alone', () => {
    expect(() =>
      authoring.authorSpace(spaceWith([authoring.onClick(), { type: 'utility', action: 'delayTime', on: 'go' }]))
    ).toThrow(/takes no module/);
  });

  /**
   * Warned rather than refused, and the difference matters: a plugin may register a module of its own, and a
   * process authoring a space cannot see what a browser will later load.
   */
  it('warns about an action no built-in source declares, and still authors', () => {
    const authored = authoring.authorSpace(
      spaceWith([authoring.onClick(), { type: 'globalCallback', action: 'acmeCheckout', on: 'acme' }])
    );

    expect(authored.warnings).toMatchObject([{ code: 'unknown-global-callback' }]);
    expect(
      Object.values(authored.schema.flat).filter(element => element.definition.rootId !== 'plitzi-not-found')
    ).toHaveLength(2);
  });

  /** An element callback and a task belong to an element type or to a server; neither is knowable here. */
  it('leaves element callbacks alone', () => {
    const authored = authoring.authorSpace(
      spaceWith([authoring.onClick(), authoring.updateElement({ category: 'attribute', key: 'content', value: 'x' })])
    );

    expect(authored.warnings).toEqual([]);
  });

  /**
   * The mistake that read as "forms do not work outside the builder": the submit flow declared on the submit
   * button. The form fires `onSubmit`; the button never does, so the flow was saved and never ran.
   */
  it('refuses a flow starting on a trigger its element never fires, and names the element that does', () => {
    expect(() =>
      authoring.authorSpace(spaceWith([authoring.onSubmit(), authoring.addNotification({ content: 'Saved' })]))
    ).toThrow(/"onSubmit", which a "button" never fires\. It is fired by "form"/);
  });

  it('accepts the triggers a type declares on top of the shared ones', () => {
    const authored = authoring.authorSpace({
      name: 'Triggers',
      settings: IDENTITY,
      permanentUrl: 'triggers',
      pages: [
        {
          name: 'Home',
          slug: '',
          flows: [[authoring.onPageLoad(), authoring.setState({ key: 'ready', type: 'boolean', value: true })]],
          body: [
            authoring.form({
              id: 'signup',
              managedByInteractions: true,
              flows: [[authoring.onSubmit(), authoring.addNotification({ content: 'Saved' })]],
              children: [authoring.formControl({ id: 'email', name: 'email', label: 'Email', subType: 'email' })]
            })
          ]
        }
      ]
    });

    expect(authored.warnings).toEqual([]);
  });

  // A sign-up's hint and the field's own error showed together: nothing an author wrote heard a refused submit.
  it('authors a flow on a form refusing a submit, and a binding to whether one was tried', () => {
    const authored = authoring.authorSpace({
      name: 'Refused',
      settings: IDENTITY,
      permanentUrl: 'refused',
      pages: [
        {
          name: 'Home',
          slug: '',
          body: [
            authoring.form({
              id: 'signup',
              managedByInteractions: true,
              flows: [[authoring.onInvalid(), authoring.addNotification({ content: 'Check the fields' })]],
              children: [
                authoring.formControl({ id: 'password', name: 'password', label: 'Password', subType: 'password' }),
                authoring.text({
                  id: 'password-hint',
                  content: 'At least 8 characters',
                  visible: { source: 'signup', template: '{{ not source.submitted }}' }
                })
              ]
            })
          ]
        }
      ]
    });

    expect(authored.warnings).toEqual([]);
  });

  // The second half of the same trap: on the right element, a form still has to hand its submit to the flow.
  it('warns about a submit flow on a form the browser submits natively', () => {
    const authored = authoring.authorSpace({
      name: 'Triggers',
      settings: IDENTITY,
      permanentUrl: 'triggers',
      pages: [
        {
          name: 'Home',
          slug: '',
          body: [authoring.form({ id: 'signup', flows: [[authoring.onSubmit()]] })]
        }
      ]
    });

    expect(authored.warnings).toMatchObject([{ code: 'FORM_SUBMIT_UNMANAGED', elementId: 'signup' }]);
  });

  // A modal starts open; `visible: false` is where it starts instead, and the step is what opens it.
  it('opens a modal that starts hidden from a button elsewhere on the page', () => {
    const authored = authoring.authorSpace({
      name: 'Modal',
      settings: IDENTITY,
      permanentUrl: 'modal',
      pages: [
        {
          name: 'Home',
          slug: '',
          body: [
            authoring.button({
              id: 'open',
              content: 'Credits',
              flows: [[authoring.onClick(), authoring.openModal('credits')]]
            }),
            authoring.modalContainer({
              id: 'credits',
              visible: false,
              children: [authoring.text({ content: 'Made by us' })]
            })
          ]
        }
      ]
    });

    expect(authored.warnings).toEqual([]);
    expect(authored.schema.flat.credits.definition.initialState).toMatchObject({ visibility: false });
  });

  /** The probe that showed it: `openModal` aimed at a plain container, which renders, saves, and opens nothing. */
  it('refuses an element callback aimed at an element that does not answer to it, and names the one that does', () => {
    expect(() =>
      authoring.authorSpace({
        name: 'Modal',
        settings: IDENTITY,
        permanentUrl: 'modal',
        pages: [
          {
            name: 'Home',
            slug: '',
            body: [
              authoring.button({
                id: 'open',
                content: 'Open',
                flows: [[authoring.onClick(), authoring.openModal('credits')]]
              }),
              authoring.container({ id: 'credits', visible: false })
            ]
          }
        ]
      })
    ).toThrow(
      /sends "openModal" to "credits", a "container" that never answers to it\. It is a callback of "modalContainer"/
    );
  });

  it('lets the callbacks every element answers to reach any of them, and a plugin type its own', () => {
    const authored = authoring.authorSpace(
      {
        name: 'Callbacks',
        settings: IDENTITY,
        permanentUrl: 'callbacks',
        pages: [
          {
            name: 'Home',
            slug: '',
            body: [
              { type: 'acmeWidget', id: 'widget' },
              authoring.container({ id: 'panel' }),
              authoring.button({
                id: 'go',
                content: 'Go',
                flows: [
                  [
                    authoring.onClick(),
                    authoring.toggleElement({ category: 'state', key: 'visibility' }, 'panel'),
                    { type: 'callback', action: 'acmeRefresh', on: 'widget' }
                  ]
                ]
              })
            ]
          }
        ]
      },
      { pluginTypes: ['acmeWidget'] }
    );

    expect(authored.warnings).toEqual([]);
  });

  it('leaves the triggers of a plugin type alone, and a trigger aimed at another element', () => {
    const authored = authoring.authorSpace(
      {
        name: 'Triggers',
        settings: IDENTITY,
        permanentUrl: 'triggers',
        pages: [
          {
            name: 'Home',
            slug: '',
            body: [
              { type: 'acmeWidget', id: 'widget', flows: [[authoring.on('onAcmeTick')]] },
              authoring.button({ id: 'go', content: 'Go', flows: [[{ ...authoring.onSubmit(), on: 'widget' }]] })
            ]
          }
        ]
      },
      { pluginTypes: ['acmeWidget'] }
    );

    expect(authored.warnings).toEqual([]);
  });
});

describe('sources read inside a flow', () => {
  /** A list of jobs, each row with a button that acts on its own job — the shape where the short name bites. */
  const listWith = (flow: StepSpec[]) => ({
    name: 'Rows',
    settings: IDENTITY,
    permanentUrl: 'rows',
    // The board is resolved on the server, which the space has to turn on.
    rsc: { enabled: true },
    pages: [
      {
        name: 'Home',
        slug: '',
        body: [
          authoring.apiContainer({
            id: 'board',
            runtime: 'server',
            action: 'queue-board',
            children: [
              authoring.list({
                id: 'jobRows',
                source: 'controlled',
                bind: { items: 'board.jobs' },
                children: [authoring.listItem({ children: [authoring.button({ content: 'Retry', flows: [flow] })] })]
              })
            ]
          })
        ]
      }
    ]
  });

  const retry = (jobId: string) =>
    authoring.named('ran', authoring.runServerAction({ actionId: 'job-retry', input: { jobId } }));

  // The binding form is completed for the author; the same short name inside a template resolves to nothing.
  // A list's row is named as a binding names it, `r.item`, in a step too: completed as the space is authored.
  it('completes a list’s row named the way a binding names it', () => {
    const authored = authoring.authorSpace(listWith([authoring.onClick(), retry('{{ jobRows.item.id }}')]));

    expect(authored.warnings).toEqual([]);
    expect(JSON.stringify(authored.schema)).toContain('{{ list_jobRows.item.id }}');
  });

  it('finds it wherever it sits in the template', () => {
    expect(() =>
      authoring.authorSpace(listWith([authoring.onClick(), retry('{{ board.ready ? jobRows.item.id : "" }}')]))
    ).toThrow(/write "apiContainer_board" where it says "board"/);
  });

  it('accepts the source named in full', () => {
    const authored = authoring.authorSpace(listWith([authoring.onClick(), retry('{{ list_jobRows.item.id }}')]));

    expect(authored.warnings).toEqual([]);
  });

  // A step of the same flow is read by its own id, and may share a name with an element elsewhere on the page.
  it('leaves a root alone when it is a step of the same flow', () => {
    const flow = [
      authoring.named('board', authoring.onClick()),
      authoring.setState({ key: 'clicked', type: 'text', value: '{{ board.event }}' })
    ];

    expect(() => authoring.authorSpace(listWith(flow))).not.toThrow();
  });
});

describe('sources read inside a binding template', () => {
  /** A card that joins its row to the stats around it — the lookup where the short name looked right and was not. */
  const cardReading = (template: string) => ({
    name: 'Cards',
    settings: IDENTITY,
    permanentUrl: 'cards',
    pages: [
      {
        name: 'Home',
        slug: '',
        body: [
          authoring.apiContainer({
            id: 'stats',
            children: [
              authoring.text('', {
                id: 'views',
                bind: [
                  {
                    to: 'content',
                    source: 'stats.data.total',
                    transformers: [{ action: 'twigTemplate', params: { template } }]
                  }
                ]
              })
            ]
          })
        ]
      }
    ]
  });

  it('refuses a source named the way a binding names it, and says the name it should have', () => {
    expect(() => authoring.authorSpace(cardReading('{{ stats.data.total }} views'))).toThrow(
      /write "apiContainer_stats" where it says "stats"/
    );
  });

  it('finds it inside a tag too', () => {
    expect(() =>
      authoring.authorSpace(cardReading("{% set s = stats.data.rows|first %}{{ s ? s.views : '—' }}"))
    ).toThrow(/write "apiContainer_stats"/);
  });

  it('accepts the source named in full, and the `source` of the binding itself', () => {
    expect(() =>
      authoring.authorSpace(cardReading('{{ source }} of {{ apiContainer_stats.data.limit }}'))
    ).not.toThrow();
  });
});

describe('a condition written as a binding', () => {
  const spaceWith = (element: ElementSpec) => ({
    name: 'Cond',
    settings: IDENTITY,
    permanentUrl: 'cond',
    pages: [{ name: 'Home', slug: '', body: [authoring.apiContainer({ id: 'stats', children: [element] })] }]
  });

  const computed = {
    to: 'visibility',
    source: 'stats.data',
    category: 'initialState' as const,
    transformers: [{ action: 'twigTemplate', params: { template: "{{ source ? 'true' : 'false' }}" } }]
  };

  const flag = { to: 'visibility', source: 'state.layout.sidebarVisible', category: 'initialState' as const };

  const warned = (element: ElementSpec) =>
    authoring.authorSpace(spaceWith(element)).warnings.filter(warning => warning.code === 'condition-starts-visible');

  /**
   * Computed from data and drawn until the data answers: the flash of an empty state on every load. Warned rather than
   * hidden by default, because an element shown until a flag says otherwise is a shape spaces rely on.
   */
  it('warns when a computed condition starts on screen', () => {
    expect(warned(authoring.container({ id: 'empty', bind: [computed] }))).toHaveLength(1);
  });

  it('is quiet once it starts hidden, for a plain flag, and for a source known on the first render', () => {
    expect(warned(authoring.container({ id: 'empty', visible: false, bind: [computed] }))).toEqual([]);
    expect(warned(authoring.container({ id: 'logo', bind: [flag] }))).toEqual([]);
    expect(warned(authoring.container({ id: 'done', bind: [{ ...computed, source: 'state.tasks' }] }))).toEqual([]);
  });

  it('keeps an element with a plain flag on screen until the flag answers', () => {
    const authored = authoring.authorSpace(spaceWith(authoring.container({ id: 'logo', bind: [flag] })));

    expect(authored.schema.flat.logo.definition.initialState).toMatchObject({ visibility: true });
    expect(authored.handles.element('logo').conditional).toBe(true);
  });
});

describe('a template the runtime never resolves', () => {
  const pageWith = (element: ElementSpec) => ({
    name: 'Tpl',
    settings: IDENTITY,
    permanentUrl: 'tpl',
    pages: [{ name: 'Home', slug: '', body: [element] }]
  });

  const codes = (element: ElementSpec) =>
    authoring.authorSpace(pageWith(element)).warnings.filter(warning => warning.code === 'template-never-resolved');

  // An attribute resolves a name with filters, not an expression: a condition there is used as written.
  it('warns about a condition in an attribute', () => {
    expect(codes(authoring.link({ href: "/x/{{ state.on ? 'a' : 'b' }}", mode: 'internal' }))).toHaveLength(1);
  });

  it('leaves a token alone, and prose that shows one', () => {
    expect(codes(authoring.link({ href: '/x/{{ state.slug|url_encode }}', mode: 'internal' }))).toEqual([]);
    expect(codes(authoring.markdown("Write `{{ on ? 'a' : 'b' }}` in a binding."))).toEqual([]);
  });
});

describe('a name used twice', () => {
  // Ids are one namespace for the whole space; a helper called once per page is where it bites.
  // A provider's id is its source's name: `scope()` renamed every template reading it, the layout reads it as it was.
  it('points a provider declared on two pages at the layout they share', () => {
    const pool = () => authoring.apiContainer({ id: 'pool', query: '/data/pool.json' });

    expect(() =>
      authoring.authorSpace({
        name: 'Twice',
        settings: IDENTITY,
        permanentUrl: 'twice',
        pages: [
          { name: 'One', slug: '', body: [pool()] },
          { name: 'Two', slug: 'two', body: [pool()] }
        ]
      })
    ).toThrow(/Provider "pool" .* is declared again .* put it once in the layout those pages share/);
  });

  it('says where the name was taken first', () => {
    const foot = () => authoring.container({ id: 'foot' });

    expect(() =>
      authoring.authorSpace({
        name: 'Twice',
        settings: IDENTITY,
        permanentUrl: 'twice',
        pages: [
          { name: 'One', slug: '', body: [foot()] },
          { name: 'Two', slug: 'two', body: [foot()] }
        ]
      })
    ).toThrow(/uses a name already taken at .*scope\('<what it is for>'/);
  });

  /** A page holding the name is not a helper called twice: `scope()` would not help, a name of its own does. */
  it('names the page it collides with, and asks for a name rather than a scope', () => {
    expect(() =>
      authoring.authorSpace({
        name: 'Clash',
        settings: IDENTITY,
        permanentUrl: 'clash',
        pages: [
          { id: 'home', name: 'Home', slug: '', body: [authoring.apiContainer({ id: 'home', query: '/x.json' })] }
        ]
      })
    ).toThrow(/uses the name of the page at .*Give the element a name of its own: `id: 'home-apicontainer'`/);
  });
});

describe('the element catalogs', () => {
  const page = (body: ReturnType<typeof authoring.container>[]) => ({
    name: 'Menu',
    settings: IDENTITY,
    permanentUrl: 'menu',
    pages: [{ name: 'Home', slug: '', body }]
  });

  // A dropdown's panel reads the dropdown's state from context; anywhere else it throws on its first render.
  it('refuses a sub-element outside the element it only works inside', () => {
    expect(() => authoring.authorSpace(page([authoring.dropdownPopup({ id: 'panel' })]))).toThrow(
      /only works inside a "dropdown"/
    );
  });

  it('accepts it anywhere inside that element, and names the label as a child', () => {
    const authored = authoring.authorSpace(
      page([
        authoring.dropdown({
          id: 'menu',
          children: [
            authoring.button({ content: 'Menu' }),
            authoring.container({ children: [authoring.dropdownPopup({ id: 'panel' })] })
          ]
        })
      ])
    );

    expect(authored.warnings).toEqual([]);
  });

  /**
   * A space dresses a TYPE through `elements: { modalContainer: { slots: … } }`, and that style addresses the class each
   * element carries per slot. Written only for the slots an element styled itself, a modal that styled none stayed the
   * SDK's white default while the modal beside it followed the space's theme.
   */
  it('gives every element the class for each slot its type dresses', () => {
    const { schema } = authoring.authorSpace(
      page([authoring.modalContainer({ id: 'credits', visible: false, children: [authoring.text({ content: 'Hi' })] })])
    );

    expect(schema.flat.credits.definition.styleSelectors).toMatchObject({
      rootContainer: '',
      headerContainer: '',
      bodyContainer: ''
    });
  });

  it('refuses an attribute a built-in element never reads, and says what it does read', () => {
    expect(() =>
      authoring.authorSpace(
        page([{ type: 'dropdown', id: 'menu', attributes: { content: 'Menu' }, children: [authoring.dropdownPopup()] }])
      )
    ).toThrow(/sets "content", which a "dropdown" never reads\. It reads .*popupPlacement/);
  });

  it('tells an event written as an attribute to be a flow', () => {
    expect(() =>
      authoring.authorSpace(page([{ type: 'button', id: 'go', attributes: { content: 'Go', onClick: 'save' } }]))
    ).toThrow(/flows: \[\[onClick\(\)/);
  });
});
