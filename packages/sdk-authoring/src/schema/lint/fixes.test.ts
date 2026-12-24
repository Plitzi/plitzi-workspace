import { describe, expect, it } from 'vitest';

import {
  authorSpace,
  BUILTIN_GLOBAL_CALLBACKS,
  container,
  FIXABLE_CODES,
  fixSpace,
  lintSpace,
  list,
  spaceIssues,
  text
} from '../../index';
import { addElement, authored, onClick, setFlow, step, withChange } from './tests/lintFixture';

import type { Documents } from './tests/lintFixture';

const codesOf = (documents: Documents): string[] => {
  const { errors, warnings } = lintSpace(documents);

  return [...errors, ...warnings].map(issue => issue.code);
};

/** A space broken the one way each fixable rule is about — the same breakages the linter's own cases use. */
const broken: Record<string, () => Documents> = {
  'color-variable-not-object': () =>
    withChange(({ style }) => {
      // Written bare, as an agent wrote it before colours were objects: what a document may still hold.
      Reflect.set(style.variables, 'color', { ...style.variables.color, leaf: '#3e6a39' });
    }),
  'server-data-without-rsc': () =>
    withChange(({ schema }) => {
      schema.flat.feed.attributes.query = '/data/plans.json';
      schema.flat.feed.definition.runtime = 'server';
      schema.rsc = { enabled: false };
    }),
  'page-target-url': () =>
    withChange(({ schema }) => {
      schema.flat['to-about'].attributes.href = 'mailto:hello@example.com';
    }),
  'unknown-attribute': () =>
    withChange(({ schema }) => {
      schema.flat.hello.attributes.contnet = 'Typo';
      schema.flat.hello.attributes.caption = 'Never read';
      Reflect.deleteProperty(schema.flat.hello.attributes, 'content');
    }),
  'anchor-invalid': () =>
    withChange(({ schema }) => {
      schema.flat['about-text'].definition.anchor = 'about-us';
      schema.flat['to-about'].attributes.hash = '1-about-us';
    }),
  'image-without-alt': () =>
    withChange(({ schema }) => {
      addElement(schema, { id: 'logo-a', type: 'image', attributes: { src: '/acme.png', alt: 'Acme' } });
      addElement(schema, { id: 'logo-b', type: 'image', attributes: { src: '/acme.png', alt: '' } });
    }),
  'attribute-kind': () =>
    withChange(({ schema }) => {
      schema.flat.go.attributes.disabled = 'true';
    }),
  'step-params': () =>
    withChange(({ schema }) => {
      setFlow(schema, 'go', [
        onClick(),
        step('notify', 'globalCallback', 'addNotification', {
          elementId: BUILTIN_GLOBAL_CALLBACKS.addNotification.source,
          params: { content: 'Hi', appeareance: 'success', autoDismiss: 'false' }
        })
      ]);
    }),
  'global-callback-module': () =>
    withChange(({ schema }) => {
      setFlow(schema, 'go', [
        onClick(),
        step('notify', 'globalCallback', 'addNotification', { elementId: 'go', params: { content: 'Hi' } })
      ]);
    }),
  'utility-module': () =>
    withChange(({ schema }) => {
      setFlow(schema, 'go', [
        onClick(),
        step('wait', 'utility', 'delayTime', { elementId: 'go', params: { time: 1 } })
      ]);
    }),
  'visibility-as-attribute': () =>
    withChange(({ schema }) => {
      schema.flat.hello.definition.bindings = { attributes: [{ id: 'b1', to: 'visibility', source: 'state.open' }] };
    }),
  'binding-target-unknown': () =>
    withChange(({ schema }) => {
      schema.flat.hello.definition.bindings = { attributes: [{ id: 'b1', to: 'data-name', source: 'state.name' }] };
    }),
  'unknown-transformer': () =>
    withChange(({ schema }) => {
      schema.flat.hello.definition.bindings = {
        attributes: [
          {
            id: 'b1',
            to: 'content',
            source: 'state.name',
            transformers: [{ action: 'template', params: { template: '{{ source }}' } }]
          }
        ]
      };
    }),
  'list-items-ignored': () =>
    withChange(({ schema }) => {
      addElement(schema, { id: 'rows', type: 'list', attributes: { source: 'none', items: [{ title: 'One' }] } });
    }),
  'list-row-not-li': () =>
    withChange(({ schema }) => {
      addElement(schema, { id: 'rows', type: 'list', attributes: { source: 'controlled', items: [{ title: 'One' }] } });
      addElement(schema, { id: 'row', type: 'container', attributes: {} });
      const home = schema.flat.rows.definition.rootId;
      schema.flat[home].definition.items = (schema.flat[home].definition.items ?? []).filter(id => id !== 'row');
      schema.flat.row.definition.parentId = 'rows';
      schema.flat.rows.definition.items = ['row'];
    }),
  'overlay-starts-open': () =>
    withChange(({ schema }) => {
      schema.flat.modal.definition.initialState = { visibility: true };
    }),
  'state-key-has-runtime-prefix': () =>
    withChange(({ schema }) => {
      setFlow(schema, 'go', [
        onClick(),
        step('write', 'globalCallback', 'setState', {
          elementId: 'state',
          params: { key: 'state.name', type: 'text', value: 'Ada' }
        })
      ]);
    })
};

describe('fixSpace', () => {
  for (const [code, breakage] of Object.entries(broken)) {
    it(`settles ${code}, says so, and leaves nothing new behind`, () => {
      const documents = breakage();
      const before = codesOf(documents);
      expect(before).toContain(code);

      const { schema, style, applied } = fixSpace(documents);
      const after = codesOf({ schema, style });

      expect(after).not.toContain(code);
      expect(applied.some(fix => fix.code === code && fix.message !== '')).toBe(true);
      expect(after.filter(remaining => !before.includes(remaining))).toEqual([]);
    });
  }

  it('renames a typo to the attribute it was meant to be, and drops what nothing reads', () => {
    const { schema } = fixSpace(broken['unknown-attribute']());

    expect(schema.flat.hello.attributes).toEqual({ content: 'Typo' });
  });

  it('works on a copy: the documents handed in are left as they were', () => {
    const documents = broken['page-target-url']();
    const snapshot = structuredClone(documents);

    fixSpace(documents);

    expect(documents).toEqual(snapshot);
  });

  it('changes nothing in a space with nothing to fix', () => {
    const documents = authored();

    expect(fixSpace(documents)).toEqual({ ...documents, applied: [] });
  });

  it('fixes only the codes asked for', () => {
    const documents = withChange(({ schema }) => {
      schema.flat['to-about'].attributes.href = 'mailto:hello@example.com';
      addElement(schema, { id: 'extra', type: 'text', attributes: { content: 'x', caption: 'Never read' } });
    });

    const { applied } = fixSpace(documents, {}, ['page-target-url']);

    expect(applied.map(fix => fix.code)).toEqual(['page-target-url']);
  });

  it('fixes only the elements asked for, and leaves the rest as it found them', () => {
    const documents = withChange(({ schema }) => {
      addElement(schema, { id: 'mine', type: 'text', attributes: { content: 'x', caption: 'Never read' } });
      addElement(schema, { id: 'theirs', type: 'text', attributes: { content: 'y', caption: 'Never read' } });
    });

    const { schema, applied } = fixSpace(documents, {}, undefined, ['mine']);

    expect(applied.map(fix => fix.elementId)).toEqual(['mine']);
    expect(schema.flat.mine.attributes).toEqual({ content: 'x' });
    expect(schema.flat.theirs.attributes).toEqual({ content: 'y', caption: 'Never read' });
  });

  it('offers to turn server data back on, on the provider left without it', () => {
    const { warnings } = spaceIssues(broken['server-data-without-rsc']());

    expect(warnings.filter(({ code }) => code === 'server-data-without-rsc')).toEqual([
      expect.objectContaining({ elementId: 'feed', fixable: true })
    ]);
  });

  it('has a case for every code it can fix', () => {
    expect([...FIXABLE_CODES].filter(code => !Object.hasOwn(broken, code))).toEqual([]);
  });
});

describe('fixSpace on component instances', () => {
  it('leaves a prop the instance is bound to: an instance reads its props as well as its type', () => {
    const { schema, style } = authorSpace({
      name: 'Rows',
      permanentUrl: 'rows',
      components: [
        {
          id: 'card',
          props: { item: { type: 'json', description: 'The row' } },
          root: container({ id: 'card-root', children: [text({ id: 'card-title', from: 'props.item.title' })] })
        }
      ],
      pages: [
        { id: 'home', name: 'Home', slug: '', body: [list({ id: 'rows', items: [{ title: 'a' }], row: 'card' })] }
      ]
    });

    expect(fixSpace({ schema, style }).applied).toEqual([]);
  });
});
