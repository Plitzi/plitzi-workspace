import { describe, expect, it } from 'vitest';

import { buildSpace, capturing } from './helpers';
import { apply } from '../tools/apply';

import type { Operation } from '../tools/operations';

/**
 * An element tree in the authoring skill's vocabulary — what `container({ … })` returns, as JSON — and its classes:
 * one vocabulary for an agent in a project and over the MCP.
 */

const card: Operation = {
  type: 'addSpec',
  pageRef: 'home',
  parentRef: 'c1',
  spec: {
    type: 'container',
    id: 'promo',
    attributes: { subType: 'section' },
    class: ['promo-card'],
    children: [
      { type: 'heading', id: 'promo-title', attributes: { content: 'Plans', subType: 'h2' } },
      {
        type: 'button',
        id: 'promo-go',
        attributes: { content: 'Start' },
        flows: [
          [
            { type: 'trigger', action: 'onClick', params: {} },
            {
              type: 'globalCallback',
              action: 'setState',
              on: 'state',
              params: { key: 'started', type: 'boolean', value: true }
            }
          ]
        ]
      }
    ]
  },
  classes: { 'promo-card': { padding: 24, borderRadius: 16 } }
};

describe('an element written as authoring writes one', () => {
  // JSON an agent guessed at — a flow as `{ on, steps }` — answered `steps is not iterable`.
  it('says the shape of its flows when they are another', async () => {
    const flows = [{ on: 'onSubmit', steps: [] }];
    const operation: Operation = { type: 'addSpec', pageRef: 'home', spec: { type: 'form', id: 'booking', flows } };
    const res = await apply({ operations: [operation] }, buildSpace(), capturing(buildSpace()).persisters);

    expect(res.errors?.[0].message).toContain('"type": "trigger", "action": "onClick"');
  });

  it('is added where it is asked, its children and its class with it', async () => {
    const cap = capturing(buildSpace());
    const result = await apply({ operations: [card] }, buildSpace(), cap.persisters);
    const { flat } = cap.saved().schema;

    expect(result.applied, JSON.stringify(result.errors)).toBe(true);
    expect(flat.promo.definition).toMatchObject({ parentId: 'c1', rootId: 'home', type: 'container' });
    expect(flat.promo.definition.items).toEqual(['promo-title', 'promo-go']);
    expect(flat.c1.definition.items).toContain('promo');
    expect(flat['promo-title'].attributes).toMatchObject({ content: 'Plans', subType: 'h2' });
    expect(flat.promo.definition.styleSelectors.base).toContain('promo-card');
    expect(cap.saved().style.platform.desktop['promo-card']).toBeDefined();
  });

  // Only the classes were kept: every rule in `css` was dropped with nothing said, and the page was drawn unstyled.
  it('keeps each element’s own rules — its css, and what it lays over its classes — at every width', async () => {
    const styled = (css: Record<string, unknown>): Operation => ({
      type: 'addSpec',
      pageRef: 'home',
      ...(css.first ? {} : { replaces: 'band' }),
      spec: {
        type: 'container',
        id: 'band',
        css: css.first ?? css,
        children: [{ type: 'text', id: 'band-word', attributes: { content: 'Hi' }, class: ['loud', { color: 'red' }] }]
      },
      classes: { loud: { fontWeight: 700 } }
    });
    const rulesOf = (space: ReturnType<typeof buildSpace>, mode: 'desktop' | 'mobile') => {
      const worn = space.schema.flat.band.definition.styleSelectors.base;

      return Object.entries(space.style.platform[mode]).find(([name]) => name === worn)?.[1].attributes.base.default;
    };

    const cap = capturing(buildSpace());
    const first = styled({ first: { display: 'flex', width: { desktop: '50%', mobile: '100%' } } });
    await apply({ operations: [first] }, buildSpace(), cap.persisters);
    expect(rulesOf(cap.saved(), 'desktop')).toEqual({ display: 'flex', width: '50%' });
    expect(rulesOf(cap.saved(), 'mobile')).toEqual({ width: '100%' });
    expect(cap.saved().style.platform.desktop['band-word--own'].attributes.base.default).toEqual({ color: 'red' });

    // Written again with no word for a phone, it keeps none of what it said for one.
    const again = capturing(cap.saved());
    await apply({ operations: [styled({ display: 'grid' })] }, cap.saved(), again.persisters);
    expect(rulesOf(again.saved(), 'desktop')).toEqual({ display: 'grid' });
    expect(rulesOf(again.saved(), 'mobile')).toBeUndefined();
  });

  it('saves the rules of a tree that declares no class', async () => {
    const cap = capturing(buildSpace());
    const spec = { type: 'container', id: 'band', css: { display: 'grid' } };
    await apply({ operations: [{ type: 'addSpec', pageRef: 'home', spec }] }, buildSpace(), cap.persisters);

    expect(cap.saved().style.cache).toContain('display:grid');
  });

  it('wears a class the space declares as it is, without declaring it again', async () => {
    const space = buildSpace();
    const withCard = capturing(space);
    await apply({ operations: [card] }, space, withCard.persisters);
    const declared = withCard.saved();
    const before = JSON.stringify(declared.style.platform.desktop['promo-card']);
    const cap = capturing(declared);

    const result = await apply(
      {
        operations: [
          {
            type: 'addSpec',
            pageRef: 'home',
            spec: { type: 'container', id: 'again', class: ['promo-card'] }
          }
        ]
      },
      declared,
      cap.persisters
    );

    expect(result.applied, JSON.stringify(result.errors)).toBe(true);
    expect(cap.saved().schema.flat.again.definition.styleSelectors.base).toContain('promo-card');
    expect(JSON.stringify(cap.saved().style.platform.desktop['promo-card'])).toBe(before);
  });

  it('is refused in authoring’s own words for what authoring refuses', async () => {
    const cap = capturing(buildSpace());
    const result = await apply(
      {
        operations: [
          {
            type: 'addSpec',
            pageRef: 'home',
            spec: {
              type: 'heading',
              id: 'bad',
              attributes: { content: 'x' },
              children: [{ type: 'text', id: 'bad-in', attributes: { content: 'y' } }]
            }
          }
        ]
      },
      buildSpace(),
      cap.persisters
    );

    expect(result).toMatchObject({ applied: false, errors: [{ code: 'bad-value', path: 'element "bad"' }] });
    expect(result.errors?.[0]?.message).toMatch(/holds none/);
  });

  // Read apart from the space, a tree could name nothing of it: no flag, no channel, no data around it, no element there.
  it('may lean on what the space declares and holds, and is refused what it does not', async () => {
    const space = buildSpace();
    space.schema.flags = { promo: { value: true, rules: [] } };
    space.schema.settings.channels = { bar: { access: { mode: 'public' } } };
    const room = (flag: string, topic: string): Operation => ({
      type: 'addSpec',
      pageRef: 'home',
      spec: { type: 'channel', id: 'room', flag, attributes: { topic } }
    });
    const said: Operation = {
      type: 'addSpec',
      pageRef: 'home',
      parentRef: 'room',
      spec: {
        type: 'button',
        id: 'say',
        attributes: { content: 'Say' },
        bind: [{ to: 'disabled', source: 'channel_room.connected', transformers: [] }],
        flows: [
          [
            { type: 'trigger', action: 'onClick', params: {} },
            { type: 'callback', action: 'publish', on: 'room', params: { type: 'hi', data: {} } }
          ]
        ]
      }
    };
    const run = (operations: Operation[]) => apply({ operations }, space, capturing(space).persisters);

    const fine = await run([room('promo', 'bar'), said]);
    expect(fine.applied, JSON.stringify(fine.errors)).toBe(true);

    const messages = async (operations: Operation[]) =>
      (await run(operations)).errors?.map(error => error.message).join('\n');
    expect(await messages([room('nope', 'bar')])).toContain('[flag-undeclared]');
    expect(await messages([room('promo', 'kitchen')])).toContain('[channel-topic]');
  });

  it('refuses a name the space already has, naming it', async () => {
    const cap = capturing(buildSpace());
    const result = await apply(
      {
        operations: [
          { type: 'addSpec', pageRef: 'home', spec: { type: 'text', id: 'c1', attributes: { content: 'again' } } }
        ]
      },
      buildSpace(),
      cap.persisters
    );

    expect(result).toMatchObject({
      applied: false,
      errors: [{ code: 'exists', message: 'The space already has "c1"' }]
    });
  });

  // Told by the op and again by the reading of the whole draft, once with a page in it and once without.
  it('says a warning once, with its code', async () => {
    const booking = {
      type: 'form',
      id: 'booking',
      flows: [
        [
          { type: 'trigger', action: 'onSubmit', id: 'sent' },
          { type: 'globalCallback', action: 'runServerAction', id: 'saved', params: { actionId: 'book' } },
          { type: 'globalCallback', action: 'addNotification', params: { content: 'Booked' } }
        ]
      ]
    };
    const result = await apply(
      { operations: [{ type: 'addSpec', pageRef: 'home', spec: booking }] },
      buildSpace(),
      capturing(buildSpace()).persisters
    );

    const about = (words: string) => (result.warnings ?? []).filter(line => line.includes(words));
    expect(about('managedByInteractions')).toEqual([expect.stringContaining('[FORM_SUBMIT_UNMANAGED]')]);
    expect(about('whether or not')).toEqual([expect.stringContaining('[action-outcome-unread]')]);
  });

  it('says what authoring warns of, with the batch', async () => {
    const cap = capturing(buildSpace());
    const result = await apply(
      {
        operations: [
          {
            type: 'addSpec',
            pageRef: 'home',
            spec: {
              type: 'button',
              id: 'go',
              attributes: { content: 'Button' },
              children: [{ type: 'text', id: 'go-in', attributes: { content: 'Launch' } }]
            }
          }
        ]
      },
      buildSpace(),
      cap.persisters
    );

    expect(result.applied).toBe(true);
    expect(result.warnings).toEqual([expect.stringMatching(/^\[[a-z-]+\].*"go"|^\[[a-z-]+\].*\(go\)/)]);
  });

  describe('in the place of an element (`replaces`)', () => {
    const text = (id: string, content: string): Operation => ({
      type: 'addSpec',
      pageRef: 'home',
      parentRef: 'c1',
      spec: { type: 'text', id, attributes: { content } }
    });

    const rewrite: Operation = {
      type: 'addSpec',
      pageRef: 'home',
      replaces: 'promo',
      spec: {
        type: 'container',
        id: 'promo',
        children: [
          { type: 'heading', id: 'promo-title', attributes: { content: 'Pricing', subType: 'h2' } },
          { type: 'text', id: 'promo-note', attributes: { content: 'Monthly or yearly' } }
        ]
      }
    };

    it('takes its place among its siblings, may name its ids again, and drops what the spec leaves out', async () => {
      const cap = capturing(buildSpace());
      const result = await apply(
        { operations: [text('first', 'A'), card, text('last', 'Z'), rewrite] },
        buildSpace(),
        cap.persisters
      );
      const { flat } = cap.saved().schema;

      expect(result.applied, JSON.stringify(result.errors)).toBe(true);
      expect(flat.c1.definition.items).toEqual(['first', 'promo', 'last']);
      expect(flat.promo.definition).toMatchObject({ parentId: 'c1', rootId: 'home' });
      expect(flat.promo.definition.items).toEqual(['promo-title', 'promo-note']);
      expect(flat['promo-title'].attributes).toMatchObject({ content: 'Pricing' });
      expect(flat['promo-go']).toBeUndefined();
    });

    it('goes inside the parent when it was its only child', async () => {
      const cap = capturing(buildSpace());
      const result = await apply({ operations: [card, rewrite] }, buildSpace(), cap.persisters);

      expect(result.applied, JSON.stringify(result.errors)).toBe(true);
      expect(cap.saved().schema.flat.c1.definition.items).toEqual(['promo']);
    });

    it('still refuses a name the space has elsewhere', async () => {
      const cap = capturing(buildSpace());
      const result = await apply(
        {
          operations: [
            card,
            { ...rewrite, spec: { type: 'container', id: 'promo', children: [{ type: 'text', id: 'c1' }] } }
          ]
        },
        buildSpace(),
        cap.persisters
      );

      expect(result).toMatchObject({
        applied: false,
        errors: [{ code: 'exists', message: 'The space already has "c1"' }]
      });
    });

    it('refuses a place said twice, and an element the page does not have', async () => {
      const twice = await apply(
        { operations: [card, { ...rewrite, parentRef: 'c1' }] },
        buildSpace(),
        capturing(buildSpace()).persisters
      );
      const nowhere = await apply(
        { operations: [{ ...rewrite, replaces: 'nope' }] },
        buildSpace(),
        capturing(buildSpace()).persisters
      );

      expect(twice).toMatchObject({ applied: false, errors: [{ code: 'bad-value', path: 'operations[1].replaces' }] });
      expect(nowhere).toMatchObject({ applied: false, errors: [{ code: 'missing', path: 'operations[0].replaces' }] });
    });
  });
});
