import { describe, expect, it } from 'vitest';

import { compareSpaces } from '../decompile/compareSpaces';
import { specFromSpace } from '../decompile/specFromSpace';
import {
  apiContainer,
  authorSpace,
  blockHtml,
  button,
  component,
  container,
  fixSpace,
  heading,
  link,
  lintSpace,
  list,
  markdown,
  tabContainer,
  tabContainerBody,
  tabContainerHeader,
  tabContainerItem,
  text
} from '../index';

import type { ComponentSpec, ElementSpec, SpaceSpec } from './types';

const shell: NonNullable<SpaceSpec['layouts']>[number] = {
  id: 'main-layout',
  label: 'Main',
  body: [container({ id: 'top', anchor: 'top' }), container({ id: 'main-slot' })]
};

const space = (home: ElementSpec[], extra: Partial<SpaceSpec> = {}): SpaceSpec => ({
  name: 'Anchors',
  permanentUrl: 'anchors',
  layouts: [shell],
  pages: [
    { id: 'home', name: 'Home', slug: '', layout: { id: 'main-layout', slot: 'main-slot' }, body: home },
    {
      id: 'about',
      name: 'About',
      slug: 'about',
      body: [link({ id: 'back', href: 'home', mode: 'page', hash: 'plans', children: [text('Plans')] })]
    }
  ],
  ...extra
});

const plans = container({ id: 'plans-section', anchor: 'plans', children: [heading('Plans')] });

describe('anchor', () => {
  it('is the element’s id in the DOM, and a link to it lands on it', () => {
    const { schema, warnings } = authorSpace(space([plans]));

    expect(schema.flat['plans-section'].definition.anchor).toBe('plans');
    expect(schema.flat.back.attributes).toMatchObject({ href: 'home', hash: 'plans' });
    expect(warnings.filter(warning => warning.code.startsWith('anchor'))).toEqual([]);
  });

  it('comes back from the document as it was written', () => {
    const authored = authorSpace(space([plans]));
    const { spec, corrections } = specFromSpace(authored);

    expect(corrections).toEqual([]);
    expect(compareSpaces(authored, authorSpace(spec))).toEqual([]);
  });

  it('is refused when it is not a fragment a URL can carry, with the one it meant', () => {
    expect(() => authorSpace(space([container({ id: 'a', anchor: 'Our Plans' })]))).toThrow(
      /anchor "Our Plans"[^]*"our-plans"/
    );
  });

  it('is refused twice on one page, counting the layouts around it', () => {
    expect(() => authorSpace(space([plans, container({ id: 'top-again', anchor: 'top' })]))).toThrow(
      /\[anchor-duplicate\][^]*"top"/
    );
  });

  it('is each row’s own in a list’s rows — a button of the row controls its own — and refused in a component', () => {
    const rows = (controlsFrom: 'row' | 'page'): ElementSpec[] => [
      plans,
      list({
        id: 'questions',
        items: [{ id: 'luna' }, { id: 'kira' }],
        children: [
          container({
            id: 'question',
            children: [
              ...(controlsFrom === 'row' ? [button({ id: 'toggle', content: 'Show', controls: 'answer' })] : []),
              container({ id: 'answer', children: [text('Because')] })
            ]
          })
        ]
      }),
      ...(controlsFrom === 'page' ? [button({ id: 'toggle', content: 'Show', controls: 'answer' })] : [])
    ];
    const { schema } = authorSpace(space(rows('row')));
    expect(schema.flat.answer.definition.anchor).toBe('answer');
    expect(schema.flat.toggle.attributes).toMatchObject({ controls: 'answer', controlsInRow: true });
    expect(() => authorSpace(space(rows('page')))).toThrow(/\[controls-other-row\][^]*"questions" draws once per row/);

    const card: ComponentSpec = { id: 'card', root: container({ id: 'card-root', anchor: 'card' }) };
    expect(() => authorSpace(space([plans], { components: [card] }))).toThrow(
      /\[anchor-repeated\][^]*once per instance/
    );
  });

  it('is refused on an element with no tag of its own', () => {
    expect(() => authorSpace(space([plans, apiContainer({ id: 'data', anchor: 'data', query: '/x.json' })]))).toThrow(
      /\[anchor-no-tag\]/
    );
  });

  it('counts every heading a Markdown element renders as a section a link can go to', () => {
    const prose = markdown('## Plans\n\nText.\n\n```md\n## Not a heading\n```', { id: 'prose' });

    expect(() => authorSpace(space([prose]))).not.toThrow();
    expect(() =>
      authorSpace(
        space([prose], {
          pages: [
            { id: 'home', name: 'Home', slug: '', layout: { id: 'main-layout', slot: 'main-slot' }, body: [prose] },
            {
              id: 'about',
              name: 'About',
              slug: 'about',
              body: [link({ id: 'back', href: 'home', mode: 'page', hash: 'not-a-heading', children: [text('No')] })]
            }
          ]
        })
      )
    ).toThrow(/\[anchor-missing\][^]*"plans"/);
  });

  it('refuses a link to a section the page does not have, naming the ones it does', () => {
    expect(() => authorSpace(space([container({ id: 'pricing', anchor: 'pricing' })]))).toThrow(
      /\[anchor-missing\][^]*"home#plans"[^]*"pricing"/
    );
  });
});

/**
 * A link to a section of the page it is on — a `hash` with no `href`, or an `href` of `#plans` — was held to nothing: the
 * same typo beside a page's `href` was refused.
 */
describe('a link to a section of its own page', () => {
  const to = (attributes: Record<string, unknown>) => link({ id: 'jump', children: [text('Jump')], ...attributes });

  it.each([
    ['a hash alone', { hash: 'plnas' }],
    ['a hash beside the `#` a link is declared with', { href: '#', hash: 'plnas' }],
    ['a hash alone, in internal mode', { mode: 'internal', hash: 'plnas' }],
    ['an href of the section', { href: '#plnas' }],
    ['an href of the section, in internal mode', { mode: 'internal', href: '#plnas' }],
    ['an href of the section, whatever its hash', { href: '#plnas', hash: 'plans' }]
  ])('is refused when the page does not carry it: %s', (_, attributes) => {
    expect(() => authorSpace(space([plans, to(attributes)]))).toThrow(
      /\[anchor-missing\][^]*"home#plnas"[^]*it would go nowhere[^]*"plans"/
    );
  });

  it.each([
    ['a hash alone', { hash: 'plans' }],
    ['a hash in internal mode', { mode: 'internal', hash: 'plans' }],
    ['an href', { href: '#plans' }],
    ['an anchor of the layout around it', { hash: 'top' }],
    ['the top of the page, called so or not', { href: '#Top' }],
    ['a path written out, whose page is not known here', { mode: 'internal', href: '/about', hash: 'team' }],
    ['a link to nowhere yet', { href: '#' }]
  ])('is taken when it does: %s', (_, attributes) => {
    expect(() => authorSpace(space([plans, to(attributes)]))).not.toThrow();
  });

  it('is not held to a page the data names', () => {
    expect(() => authorSpace(space([plans, to({ hash: 'responses', bind: { href: 'state.path' } })]))).not.toThrow();
  });

  it('is taken for what the page draws without an anchor: a tab, a block’s markup, a component’s headings', () => {
    const tabs = tabContainer({
      id: 'tabs',
      children: [
        tabContainerHeader({
          id: 'tabs-head',
          children: [tabContainerItem({ id: 'tab-a', hash: 'billing', children: [text('Billing')] })]
        }),
        tabContainerBody({
          id: 'tabs-body',
          children: [tabContainerItem({ id: 'panel-a', children: [text('Bills')] })]
        })
      ]
    });
    const notes: ComponentSpec = {
      id: 'notes',
      root: container({ id: 'notes-root', children: [markdown('## Terms')] })
    };

    expect(() => authorSpace(space([plans, tabs, to({ hash: 'billing' })]))).not.toThrow();
    expect(() =>
      authorSpace(
        space([plans, blockHtml({ id: 'raw', content: '<p id="Fine_print">…</p>' }), to({ href: '#Fine_print' })])
      )
    ).not.toThrow();
    expect(() =>
      authorSpace(space([plans, component('notes', { id: 'n' }), to({ hash: 'terms' })], { components: [notes] }))
    ).not.toThrow();
    expect(() =>
      authorSpace(space([plans, component('notes', { id: 'n' }), to({ hash: 'temrs' })], { components: [notes] }))
    ).toThrow(/anchor-missing/);
  });

  describe('in a layout', () => {
    const withMenu = (hash: string): SpaceSpec =>
      space([plans], {
        layouts: [{ ...shell, body: [...shell.body, link({ id: 'jump', hash, children: [text('Jump')] })] }]
      });

    it('is taken when any page shown in it carries the section', () => {
      expect(() => authorSpace(withMenu('plans'))).not.toThrow();
    });

    it('is refused when none does, naming the layout', () => {
      expect(() => authorSpace(withMenu('plnas'))).toThrow(
        /\[anchor-missing\][^]*"#plnas"[^]*any page shown in layout "main-layout"[^]*"plans"/
      );
    });

    it('is held to nothing when no page is shown in it', () => {
      const spare = { id: 'spare', label: 'Spare', body: [link({ id: 'far', hash: 'x', children: [text('X')] })] };

      expect(() => authorSpace(space([plans], { layouts: [shell, spare] }))).not.toThrow();
    });
  });

  // The refusal and its fix read one link the same way: what the message says to write is what the fix writes.
  it('written with a heading’s number is pointed at the anchor, in the attribute that names it', () => {
    const broken = (attributes: Record<string, unknown>) => {
      const documents = authorSpace(space([plans, to({ hash: 'plans' })]));
      Object.assign(documents.schema.flat.jump.attributes, attributes);

      return documents;
    };

    for (const [attributes, fixed] of [
      [{ hash: '1-plans' }, { hash: 'plans' }],
      [
        { href: '#1-plans', hash: '' },
        { href: '#plans', hash: '' }
      ]
    ]) {
      const documents = broken(attributes);
      const [issue] = lintSpace(documents).errors;
      const [[attribute, value]] = Object.entries(fixed);

      expect(issue.code).toBe('anchor-invalid');
      expect(issue.message).toContain(`\`${attribute}: '${value}'\``);
      const { schema, style } = fixSpace(documents);
      expect(schema.flat.jump.attributes).toMatchObject(fixed);
      expect(lintSpace({ schema, style }).errors).toEqual([]);
    }
  });
});
