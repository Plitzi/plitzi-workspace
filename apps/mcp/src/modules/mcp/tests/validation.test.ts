import { describe, it, expect } from 'vitest';

import { buildSpace, checkBatch, malformedSpace, spaceWithRoute, varOp } from './helpers';
import { operation } from '../tools';

import type { Operation } from '../tools';

describe('MCP validator (teaching errors)', () => {
  it('rejects camelCase CSS and suggests the kebab key', () => {
    const result = checkBatch(
      { operations: [{ type: 'upsertDefinition', ref: 'btn', desktop: { backgroundColor: '#000' } }] },
      buildSpace()
    );
    expect(result.valid).toBe(false);
    expect(result.errors[0].hint).toContain('background-color');
  });

  it('rejects an unknown style-variable category with validValues', () => {
    const result = checkBatch(
      {
        operations: [
          { type: 'upsertStyleVariable', category: 'typography', name: '--x', value: '1px' } as unknown as Operation
        ]
      },
      buildSpace()
    );
    expect(result.valid).toBe(false);
    expect(result.errors[0].validValues).toEqual(['color', 'spacing', 'shadow', 'custom']);
  });

  // One rule for a token's name, the one the space is held to: `2xl` is a scale's own step, `--gap` is `gap`.
  it('takes a token a digit leads and names the one a refused name was meant as', () => {
    const named = (name: string) =>
      checkBatch(
        { operations: [{ type: 'upsertStyleVariable', category: 'spacing', name, value: '8px' }] },
        buildSpace()
      );

    expect(named('2xl').errors).toEqual([]);
    expect(named('--gap').errors[0].hint).toContain('"gap"');
    expect(named('brand color').errors[0].hint).toContain('"brand-color"');

    // One the space already keeps under such a name is still removed by it.
    const space = buildSpace();
    space.style.variables.spacing = { 'brand color': '8px' };
    const removal: Operation = { type: 'deleteStyleVariable', category: 'spacing', name: 'brand color' };
    expect(checkBatch({ operations: [removal] }, space).errors).toEqual([]);
  });

  it('reads a token a digit leads in a rule as any other', () => {
    const reads = (name: string) =>
      checkBatch(
        {
          operations: [
            { type: 'upsertStyleVariable', category: 'spacing', name: '2xl', value: '48px' },
            { type: 'upsertDefinition', ref: 'btn', desktop: { width: `var(--${name})` } }
          ]
        },
        buildSpace()
      ).warnings.filter(warning => warning.includes('Unknown style variable'));

    expect(reads('2xl')).toEqual([]);
    expect(reads('3xl')).toHaveLength(1);
  });

  it('rejects a non-existent pageRef with the list of valid refs', () => {
    const result = checkBatch({ operations: [{ type: 'deleteElement', pageRef: 'ghost', ref: 'c1' }] }, buildSpace());
    expect(result.valid).toBe(false);
    expect(result.errors[0].validValues).toEqual(['home']);
  });
});

describe('MCP variable-reference validation', () => {
  it('accepts a known space schema variable', () => {
    const r = checkBatch({ operations: [varOp('home', 'text', '{{apiUrl}}/x')] }, buildSpace());
    expect(r.valid).toBe(true);
  });

  // An attribute reading a name nothing answers renders empty, and nothing anywhere says why: refused.
  it('refuses an unknown/hallucinated variable', () => {
    const r = checkBatch({ operations: [varOp('home', 'text', '{{bogusVar}}')] }, buildSpace());
    expect(r.valid).toBe(false);
    expect(r.errors.some(e => e.message.includes('"bogusVar"') && e.message.includes('nothing here answers'))).toBe(
      true
    );
  });

  it('accepts a page route param (from the slug) as a valid {{name}}', () => {
    const r = checkBatch({ operations: [varOp('home', 'text', '{{apiUrl}}/spaces/{{spaceId}}')] }, spaceWithRoute());
    expect(r.valid).toBe(true);
  });

  it('accepts a variable the same batch declares', () => {
    const r = checkBatch(
      {
        operations: [
          { type: 'upsertVariable', name: 'newVar', variableType: 'text', value: 'v' },
          varOp('home', 'text', '{{newVar}}')
        ]
      },
      buildSpace()
    );
    expect(r.valid).toBe(true);
  });

  it('skips {{...}} inside raw-code element types (no false positives on JSX)', () => {
    const r = checkBatch(
      { operations: [varOp('home', 'blockJsx', 'style={{ position: "relative" }} {{bogusVar}}')] },
      buildSpace()
    );
    expect(r.valid).toBe(true);
  });

  it('validates var(--token) in CSS values against the design tokens', () => {
    const known = checkBatch(
      { operations: [{ type: 'upsertDefinition', ref: 'btn', desktop: { color: 'var(--foreground)' } }] },
      buildSpace()
    );
    expect(known.warnings.some(w => w.includes('Unknown style variable'))).toBe(false);

    const unknown = checkBatch(
      { operations: [{ type: 'upsertDefinition', ref: 'btn', desktop: { color: 'var(--nope)' } }] },
      buildSpace()
    );
    expect(unknown.warnings.some(w => w.includes('Unknown style variable var(--nope)'))).toBe(true);
  });

  // A theme and the classes that wear it, written in one batch: the token is the batch's own, not unknown.
  it('takes a token an earlier op of the batch declares as known', () => {
    const r = checkBatch(
      {
        operations: [
          { type: 'upsertStyleVariable', category: 'color', name: 'ink', value: { light: '#2e1f1c', dark: '#0d090a' } },
          { type: 'upsertDefinition', ref: 'btn', desktop: { color: 'var(--ink)' } }
        ]
      },
      buildSpace()
    );

    expect(r.warnings.some(w => w.includes('Unknown style variable'))).toBe(false);
  });
});

describe('MCP deep validation of when (RuleGroup) and transformers', () => {
  const withWhen = (when: unknown): unknown => ({
    type: 'upsertBinding',
    pageRef: 'home',
    ref: 'c1',
    category: 'attributes',
    binding: { to: 'items', source: 'api.data', when }
  });

  it('accepts a well-formed RuleGroup guard', () => {
    const when = { combinator: 'and', rules: [{ field: 'user.role', operator: '=', value: 'admin' }] };
    expect(operation.safeParse(withWhen(when)).success).toBe(true);
  });

  it('accepts nested groups', () => {
    const when = {
      combinator: 'or',
      rules: [
        { field: 'a', operator: 'notEmpty', value: '' },
        { combinator: 'and', rules: [{ field: 'b', operator: '=', value: 1 }] }
      ]
    };
    expect(operation.safeParse(withWhen(when)).success).toBe(true);
  });

  it('rejects an invalid combinator', () => {
    expect(operation.safeParse(withWhen({ combinator: 'xor', rules: [] })).success).toBe(false);
  });

  it('rejects an invalid operator', () => {
    const when = { combinator: 'and', rules: [{ field: 'a', operator: 'LIKE', value: 'x' }] };
    expect(operation.safeParse(withWhen(when)).success).toBe(false);
  });

  it('rejects a rule missing its field', () => {
    const when = { combinator: 'and', rules: [{ operator: '=', value: 'x' }] };
    expect(operation.safeParse(withWhen(when)).success).toBe(false);
  });

  it('rejects rules that are not an array', () => {
    expect(operation.safeParse(withWhen({ combinator: 'and', rules: {} })).success).toBe(false);
  });

  it('validates the same RuleGroup on an interaction step', () => {
    const flow = (when: unknown): unknown => ({
      type: 'upsertInteractionFlow',
      pageRef: 'home',
      ref: 'c1',
      nodes: [{ nodeType: 'trigger', action: 'onClick', title: 'Click', when }]
    });
    expect(operation.safeParse(flow({ combinator: 'and', rules: [] })).success).toBe(true);
    expect(operation.safeParse(flow({ combinator: 'nope', rules: [] })).success).toBe(false);
  });

  it('rejects a malformed transformer (params must be a string map)', () => {
    const op = {
      type: 'upsertBinding',
      pageRef: 'home',
      ref: 'c1',
      category: 'attributes',
      binding: { to: 'items', source: 'api.data', transformers: [{ action: 'toUpper', params: { x: 5 } }] }
    };
    expect(operation.safeParse(op).success).toBe(false);
  });

  it('rejects a transformer missing its action', () => {
    const op = {
      type: 'upsertBinding',
      pageRef: 'home',
      ref: 'c1',
      category: 'attributes',
      binding: { to: 'items', source: 'api.data', transformers: [{ params: {} }] }
    };
    expect(operation.safeParse(op).success).toBe(false);
  });
});

describe('MCP pre-existing malformation audit (blocks save until fixed)', () => {
  it('blocks an unrelated valid edit while a touched element has a pre-existing malformed transformer', () => {
    const r = checkBatch(
      { operations: [{ type: 'patchElement', pageRef: 'home', ref: 'txt', initialState: { visibility: true } }] },
      malformedSpace()
    );
    expect(r.valid).toBe(false);
    expect(
      r.errors.some(
        e => e.message.includes('Pre-existing malformation in element "txt"') && e.message.includes('template')
      )
    ).toBe(true);
  });

  it('passes when the SAME batch fixes the pre-existing malformation', () => {
    const r = checkBatch(
      {
        operations: [
          {
            type: 'patchBinding',
            pageRef: 'home',
            ref: 'txt',
            category: 'attributes',
            to: 'content',
            transformers: [{ action: 'twigTemplate', params: { template: '{{source}}' } }]
          }
        ]
      },
      malformedSpace()
    );
    expect(r.valid).toBe(true);
  });

  it('does not audit an element the batch never touches', () => {
    const r = checkBatch(
      { operations: [{ type: 'upsertDefinition', ref: 'unrelated', desktop: { color: 'red' } }] },
      malformedSpace()
    );
    expect(r.errors.some(e => e.message.includes('Pre-existing'))).toBe(false);
  });
});

describe('MCP type-aware props (I5)', () => {
  it('refuses a prop a built-in type never reads', () => {
    const r = checkBatch(
      {
        operations: [
          { type: 'upsertElement', pageRef: 'home', element: { ref: 'c2', type: 'container', props: { bogusProp: 1 } } }
        ]
      },
      buildSpace()
    );
    expect(r.valid).toBe(false);
    expect(r.errors.some(e => e.message.includes('"bogusProp"') && e.message.includes('never reads'))).toBe(true);
  });

  it('accepts a prop the type reads', () => {
    const r = checkBatch(
      {
        operations: [
          {
            type: 'upsertElement',
            pageRef: 'home',
            element: { ref: 'c2', type: 'container', props: { subType: 'section' } }
          }
        ]
      },
      buildSpace()
    );
    expect(r.valid).toBe(true);
  });
});

describe('MCP style on a provider with no tag', () => {
  const styled = (props: Record<string, unknown>): Operation[] => [
    { type: 'upsertDefinition', ref: 'stack', desktop: { display: 'flex', 'row-gap': '32px' } },
    {
      type: 'upsertElement',
      pageRef: 'home',
      element: { ref: 'feed', type: 'apiContainer', props, style: { base: ['stack'] } }
    }
  ];

  /** A provider with no tag renders its children and no element, so the gap written on it lands nowhere. */
  it('warns that the style of an untagged apiContainer applies to nothing', () => {
    const r = checkBatch({ operations: styled({ query: 'https://api.example.com/x' }) }, buildSpace());

    expect(r.valid).toBe(true);
    expect(r.warnings.some(w => w.includes('element "feed"') && w.includes('no `subType`'))).toBe(true);
  });

  it('says nothing once the provider has a tag', () => {
    const r = checkBatch({ operations: styled({ query: 'https://api.example.com/x', subType: 'div' }) }, buildSpace());

    expect(r.warnings.some(w => w.includes('no `subType`'))).toBe(false);
  });
});

// A list a batch creates and binds its row to: the source is the list's, and whether it publishes it is the structural
// validator's to say — never "not seen" of every new binding, right or wrong.
describe('MCP binding sources of the batch’s own elements', () => {
  const withObservedSource = () => {
    const space = buildSpace();
    space.schema.flat.c1.definition.bindings = { attributes: [{ id: 'seen', to: 'content', source: 'state.title' }] };

    return space;
  };

  const listWithRow = (source: string): Operation[] => [
    {
      type: 'upsertElement',
      pageRef: 'home',
      element: {
        ref: 'rows',
        type: 'list',
        props: { source: 'controlled', items: [{ name: 'One' }] },
        children: [{ ref: 'row', type: 'listItem', children: [{ ref: 'row-name', type: 'text' }] }]
      }
    },
    {
      type: 'upsertBinding',
      pageRef: 'home',
      ref: 'row-name',
      category: 'attributes',
      binding: { to: 'content', source }
    }
  ];

  it('says nothing of a source a list of the batch publishes', () => {
    const result = checkBatch({ operations: listWithRow('list_rows.item.name') }, withObservedSource());

    expect(result.valid).toBe(true);
    expect(result.warnings.filter(warning => warning.includes('Data source'))).toEqual([]);
  });

  it('refuses a source naming an element that publishes none, saying what it is', () => {
    const result = checkBatch({ operations: listWithRow('list_c1.item.name') }, withObservedSource());

    expect(result.valid).toBe(false);
    expect(result.errors.map(error => error.message).join(' ')).toContain(
      '"c1" is a container, which publishes no source'
    );
  });
});

// A key of the global state is the space's once a flow writes it: read by a binding of the same batch, it is not "not seen".
describe('MCP state keys a flow writes', () => {
  const space = () => {
    const base = buildSpace();
    base.schema.flat.c1.definition.bindings = {
      initialState: [{ id: 'seen', to: 'visibility', source: 'state.title' }]
    };

    return base;
  };

  const readAndWrite = (read: string): Operation[] => [
    {
      type: 'upsertInteractionFlow',
      pageRef: 'home',
      ref: 'c1',
      nodes: [
        { title: 'On click', nodeType: 'trigger', action: 'onClick' },
        {
          title: 'Choose',
          nodeType: 'globalCallback',
          action: 'setState',
          params: { key: 'filter', type: 'text', value: 'All' }
        }
      ]
    },
    {
      type: 'upsertBinding',
      pageRef: 'home',
      ref: 'c1',
      category: 'attributes',
      binding: { to: 'content', source: read }
    }
  ];

  it('says nothing of a key the batch’s own flow writes', () => {
    const result = checkBatch({ operations: readAndWrite('state.filter') }, space());

    expect(result.warnings.filter(warning => warning.includes('Data source'))).toEqual([]);
  });

  it('still says a key nothing writes was not seen', () => {
    const result = checkBatch({ operations: readAndWrite('state.filtre') }, space());

    expect(result.warnings, JSON.stringify(result)).toContainEqual(
      expect.stringContaining('Data source "state.filtre"')
    );
  });
});
