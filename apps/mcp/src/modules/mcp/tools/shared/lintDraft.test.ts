import { describe, expect, it } from 'vitest';

import { fixTouched, lintDraft } from './lintDraft';
import { cloneSpace } from '../../helpers';
import { buildSpace } from '../../tests/helpers';

import type { Space } from '../../helpers';
import type { Operation } from '../operations';
import type { ElementBinding } from '@plitzi/sdk-shared';

/** The fixture with a text beside the container, so an edit can touch one element and leave the other alone. */
const space = (): Space => {
  const base = buildSpace();
  base.schema.flat.label = {
    id: 'label',
    attributes: { content: 'Hello' },
    definition: {
      rootId: 'home',
      parentId: 'home',
      label: 'Text',
      type: 'text',
      items: [],
      styleSelectors: { base: '' }
    }
  };
  base.schema.flat.home.definition.items = [...(base.schema.flat.home.definition.items ?? []), 'label'];

  return base;
};

const patch = (ref: string): Operation => ({ type: 'patchElement', pageRef: 'home', ref, props: {} });

/** `before` changed by `change`, as a batch would leave it. */
const drafted = (before: Space, change: (draft: Space) => void): Space => {
  const draft = cloneSpace(before);
  change(draft);

  return draft;
};

describe('lintDraft', () => {
  it('passes a batch that leaves what it touched whole', () => {
    const before = space();
    const draft = drafted(before, next => {
      next.schema.flat.label.attributes.content = 'Changed';
    });

    expect(lintDraft(draft, [patch('label')], before)).toEqual({ valid: true, errors: [], warnings: [] });
  });

  it('blocks what the batch got wrong in an element it touched', () => {
    const before = space();
    const draft = drafted(before, next => {
      next.schema.flat.label.attributes.caption = 'Not read';
    });

    const result = lintDraft(draft, [patch('label')], before);

    expect(result.valid).toBe(false);
    expect(result.errors.map(error => error.path)).toEqual(['element "label"']);
    expect(result.errors[0].message).toContain('"caption"');
  });

  // An agent over MCP has no skill page to look a code up in: the row of the table comes with the problem.
  it('says each problem with its code, and what to write instead', () => {
    const before = space();
    const draft = drafted(before, next => {
      next.schema.flat.label.attributes.caption = 'Not read';
    });

    const [error] = lintDraft(draft, [patch('label')], before).errors;

    expect(error.message).toMatch(/^\[unknown-attribute\] /);
    expect(error.hint).toMatch(/^Write instead: one it lists/);
  });

  // Every warning of the structure read as "Pre-existing issue", on an element the batch had just made.
  it('never says of a warning the batch brought that it was already there', () => {
    const before = space();
    const draft = drafted(before, next => {
      const { label } = next.schema.flat;
      label.definition.type = 'form';
      label.attributes = {};
      label.definition.interactions = {
        sent: {
          id: 'sent',
          title: 'onSubmit',
          type: 'trigger',
          action: 'onSubmit',
          params: {},
          preview: {},
          elementId: 'label',
          beforeNode: '',
          afterNode: '',
          flowId: 'sent',
          enabled: true
        }
      };
    });

    const unmanaged = lintDraft(draft, [patch('label')], before).warnings.filter(line => line.includes('managedBy'));
    expect(unmanaged).toHaveLength(1);
    expect(unmanaged[0]).toMatch(/^\[FORM_SUBMIT_UNMANAGED\]/);
    expect(lintDraft(draft, [patch('label')], draft).warnings.join()).toContain(
      'Pre-existing issue in element "label"'
    );
  });

  // The agent never takes it for its own change, and cannot save over it without fixing it.
  it('blocks what was already wrong in an element it touched, and says it was already there', () => {
    const broken = drafted(space(), next => {
      next.schema.flat.label.attributes.caption = 'Not read';
    });
    const draft = drafted(broken, next => {
      next.schema.flat.label.attributes.content = 'Changed';
    });

    const [error] = lintDraft(draft, [patch('label')], broken).errors;

    expect(error.message).toMatch(/^Pre-existing malformation in element "label"/);
    expect(error.hint).toContain('NOT caused by your change');
  });

  // A whole tree written as one element's `children`: the ops name its root alone, and the rest was saved unchecked.
  it('blocks what the batch got wrong in an element it made inside another, whatever the ops named', () => {
    const before = space();
    const draft = drafted(before, next => {
      next.schema.flat.section = {
        id: 'section',
        attributes: { anchor: 'policy-1' },
        definition: {
          rootId: 'home',
          parentId: 'c1',
          label: 'Container',
          type: 'container',
          items: [],
          styleSelectors: { base: '' }
        }
      };
      next.schema.flat.c1.definition.items = [...(next.schema.flat.c1.definition.items ?? []), 'section'];
    });

    const result = lintDraft(draft, [patch('c1')], before);

    expect(result.valid).toBe(false);
    expect(result.errors.map(error => error.path)).toContain('element "section"');
    expect(result.errors.find(error => error.path === 'element "section"')?.message).toContain('"anchor"');
  });

  // A child put under a parent is no change to what the parent says: an old problem of the parent's is not the batch's.
  it('does not hold a parent’s old problem against a batch that only put a child under it', () => {
    const broken = drafted(space(), next => {
      next.schema.flat.c1.attributes.caption = 'Not read';
    });
    const draft = drafted(broken, next => {
      next.schema.flat.kid = {
        id: 'kid',
        attributes: { content: 'Fine' },
        definition: {
          rootId: 'home',
          parentId: 'c1',
          label: 'Text',
          type: 'text',
          items: [],
          styleSelectors: { base: '' }
        }
      };
      next.schema.flat.c1.definition.items = [...(next.schema.flat.c1.definition.items ?? []), 'kid'];
    });

    expect(lintDraft(draft, [patch('kid')], broken).valid).toBe(true);
  });

  it('does not hold an element it never touched against it', () => {
    const broken = drafted(space(), next => {
      next.schema.flat.label.attributes.caption = 'Not read';
    });
    const draft = drafted(broken, next => {
      next.schema.flat.c1.attributes.subType = 'article';
    });

    expect(lintDraft(draft, [patch('c1')], broken).valid).toBe(true);
  });

  // A delete can orphan an element the batch never named: a broken tree is refused wherever it landed.
  it('blocks a structural error the batch introduced, even outside what it touched', () => {
    const before = space();
    const draft = drafted(before, next => {
      next.schema.flat.home.definition.items = ['c1'];
    });

    const result = lintDraft(draft, [patch('c1')], before);

    expect(result.valid).toBe(false);
    expect(result.errors.some(error => error.message.includes('label'))).toBe(true);
  });

  /** A binding onto a provider nothing on the page publishes — a structural error, on `label`. */
  const dangling = (id: string, source: string): ElementBinding => ({ id, to: 'content', source, enabled: true });

  // The message says what the issue might have meant, which a batch elsewhere can change: the issue is the same.
  it('knows an old issue in other words, on an element it never touched', () => {
    const before = space();
    before.schema.flat.label.definition.bindings = { attributes: [dangling('b1', 'apiContainer_ghost.data')] };
    const draft = drafted(before, next => {
      next.schema.flat.label.definition.bindings = { attributes: [dangling('b1', 'apiContainer_ghosts.data')] };
    });

    expect(lintDraft(draft, [patch('c1')], before).valid).toBe(true);
  });

  it('still blocks one more of the same issue than the space had, on an element it never touched', () => {
    const before = space();
    before.schema.flat.label.definition.bindings = { attributes: [dangling('b1', 'apiContainer_ghost.data')] };
    const draft = drafted(before, next => {
      next.schema.flat.label.definition.bindings = {
        attributes: [dangling('b1', 'apiContainer_ghost.data'), dangling('b2', 'apiContainer_phantom.data')]
      };
    });

    expect(lintDraft(draft, [patch('c1')], before).valid).toBe(false);
  });

  // A class's tablet rule phones never get is about no element: the builder's problems panel says it, and so does the
  // batch that wrote it — said once, never again by the batches after it.
  it('says a warning about the space itself that the batch brought, and only that batch', () => {
    const before = space();
    const draft = drafted(before, next => {
      next.style.platform.tablet.grid = {
        name: 'grid',
        type: 'class',
        attributes: { base: { default: { 'grid-template-columns': '1fr' } } },
        cache: ''
      };
    });
    const write: Operation = { type: 'upsertDefinition', ref: 'grid', tablet: { 'grid-template-columns': '1fr' } };

    const brought = lintDraft(draft, [write], before);
    const after = lintDraft(draft, [patch('label')], draft);

    expect(brought.valid).toBe(true);
    expect(brought.warnings).toEqual([expect.stringMatching(/^\[tablet-rule-skips-mobile\] Class "grid"/)]);
    expect(after.warnings).toEqual([]);
  });

  it('reads a plugin installed on the space as a type, not a typo', () => {
    const before: Space = {
      ...space(),
      catalog: { weatherCard: { custom: true, attributes: ['city'], styleSelectors: ['base'] } }
    };
    const draft = drafted(before, next => {
      next.schema.flat.label.definition.type = 'weatherCard';
      next.schema.flat.label.attributes = { city: 'Lima' };
    });

    expect(lintDraft(draft, [patch('label')], before)).toEqual({ valid: true, errors: [], warnings: [] });
  });
});

/**
 * What was already wrong with an element a batch is about to change is fixed first, where it has one reading — on the
 * space before the batch, so the batch's own mistakes are still refused rather than quietly "fixed".
 */
describe('fixTouched', () => {
  it('fixes an old issue on an element the batch touches, and says so', () => {
    const before = space();
    before.schema.flat.label.attributes.caption = 'Never read';

    const { space: fixed, fixed: said } = fixTouched(before, [patch('label')]);

    expect(fixed.schema.flat.label.attributes).toEqual({ content: 'Hello' });
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^Fixed a pre-existing problem in element "label" while changing it: .*"caption"/);
    expect(before.schema.flat.label.attributes.caption).toBe('Never read');
  });

  it('leaves an element the batch does not touch as it found it', () => {
    const before = space();
    before.schema.flat.label.attributes.caption = 'Never read';

    const result = fixTouched(before, [patch('c1')]);

    expect(result.fixed).toEqual([]);
    expect(result.space).toBe(before);
  });

  it('answers the space itself when there is nothing to fix', () => {
    const before = space();

    expect(fixTouched(before, [patch('label')]).space).toBe(before);
  });

  it('says a test of the space the batch leaves unreadable — and only the ones it broke', () => {
    const before = space();
    before.schema.tests = {
      e2e: [{ id: 'reads', title: 'Reads the label', page: '/', steps: [{ kind: 'expectShown', element: 'label' }] }]
    };
    const draft = drafted(before, next => {
      delete next.schema.flat.label;
      next.schema.flat.home.definition.items = (next.schema.flat.home.definition.items ?? []).filter(
        id => id !== 'label'
      );
    });

    const { warnings } = lintDraft(draft, [patch('home')], before);

    expect(warnings.filter(warning => warning.startsWith('This change leaves a test'))).toEqual([
      'This change leaves a test of the space unreadable — a snapshot waits until it is fixed: e2e test "reads", step 1 (expectShown): no element "label" in the space — name one by its id'
    ]);
  });
});
