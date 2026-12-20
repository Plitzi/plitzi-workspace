import { describe, expect, it } from 'vitest';

import { SUGGESTIONS_NOTE } from '@plitzi/sdk-authoring';

import { buildSpace, capturing } from '../../tests/helpers';
import { apply } from '../apply';
import { draftBatch } from './draftBatch';

import type { Operation } from '../operations';

// What a dryRun answers is what saving does: an agent that checks first and then saves must never meet a refusal it
// was not shown. Both run the batch through `draftBatch`; these hold them to it.
const batches: Record<string, Operation[]> = {
  'a clean edit': [{ type: 'patchElement', pageRef: 'home', ref: 'c1', props: { subType: 'section' } }],
  'an attribute the element never reads': [
    { type: 'patchElement', pageRef: 'home', ref: 'c1', props: { caption: 'Not read' } }
  ],
  'a flow that does not start with its trigger': [
    {
      type: 'upsertInteractionFlow',
      pageRef: 'home',
      ref: 'c1',
      nodes: [{ nodeType: 'globalCallback', action: 'addNotification', title: 'Notify', params: { content: 'Hi' } }]
    }
  ],
  'a page that does not exist': [{ type: 'deleteElement', pageRef: 'ghost', ref: 'c1' }]
};

describe('draftBatch — a dryRun and a save agree', () => {
  for (const [name, operations] of Object.entries(batches)) {
    it(name, async () => {
      const checked = await apply({ operations, dryRun: true }, buildSpace());
      const saved = await apply({ operations }, buildSpace(), capturing(buildSpace()).persisters);

      expect(saved.errors ?? []).toEqual(checked.errors ?? []);
      expect(saved.applied).toBe((checked.errors ?? []).length === 0);
    });
  }
});

// An old issue on the element a batch changes is fixed on the way; the batch's own mistake, even of the same kind, is
// still refused — a fix must never swallow what the agent asked for.
describe('draftBatch — old issues fixed, new ones refused', () => {
  const withOldTypo = () => {
    const space = buildSpace();
    space.schema.flat.c1.attributes.caption = 'Never read';

    return space;
  };

  it('fixes an old issue on the element it changes, applies the batch, and says what it fixed', async () => {
    const result = await apply(
      {
        operations: [{ type: 'patchElement', pageRef: 'home', ref: 'c1', props: { subType: 'section' } }],
        dryRun: true
      },
      withOldTypo()
    );

    expect(result.errors ?? []).toEqual([]);
    expect(result.warnings?.some(warning => warning.startsWith('Fixed a pre-existing problem in element "c1"'))).toBe(
      true
    );
  });

  it('refuses the batch’s own mistake, of the same kind as the one it fixed', async () => {
    const checked = await apply(
      {
        operations: [{ type: 'patchElement', pageRef: 'home', ref: 'c1', props: { caption: 'Still not read' } }],
        dryRun: true
      },
      withOldTypo()
    );

    expect(checked.dryRun).toBeUndefined();
    expect(checked.errors?.some(error => error.message.includes('"caption"'))).toBe(true);
  });
});

// A page written as one element's `children` — sections, a table of contents, its links — was held to its root alone:
// the sections' anchors written as props and the links to them were saved, and the Space check found 47 problems.
describe('draftBatch — a tree written whole', () => {
  it('refuses what is wrong anywhere in the tree it writes', async () => {
    const result = await apply(
      {
        operations: [
          {
            type: 'upsertElement',
            pageRef: 'home',
            element: {
              ref: 'pp-body',
              type: 'container',
              children: [
                { ref: 'pp-t1', type: 'link', props: { content: 'One', hash: 'policy-1' } },
                { ref: 'pp-s1', type: 'container', props: { anchor: 'policy-1' } },
                { ref: 'pr-lg1', type: 'image', props: { src: '/a.webp', alt: 'A', loading: 'lazy' } }
              ]
            }
          }
        ],
        dryRun: true
      },
      buildSpace()
    );
    const said = (result.errors ?? []).map(error => `${error.path} ${error.message}`).join('\n');

    expect(result.applied).toBe(false);
    expect(said).toContain('element "pp-s1" [unknown-attribute]');
    expect(said).toContain('element "pr-lg1" [unknown-attribute]');
    expect(said).toContain('element "pp-t1" [anchor-missing]');
  });
});

// What a batch breaks beyond what it touched: a link elsewhere left pointing at a section it renamed or removed.
describe('draftBatch — what a batch breaks elsewhere', () => {
  const linked = async () => {
    const cap = capturing(buildSpace());
    const result = await apply(
      {
        operations: [
          { type: 'upsertElement', pageRef: 'home', element: { ref: 'plans', type: 'container', anchor: 'plans' } },
          {
            type: 'upsertElement',
            pageRef: 'home',
            element: { ref: 'go', type: 'link', props: { content: 'Plans', hash: 'plans' } }
          }
        ]
      },
      buildSpace(),
      cap.persisters
    );
    expect(result.errors ?? []).toEqual([]);

    return cap.saved();
  };

  it.each([
    ['renames the anchor', { type: 'patchElement', pageRef: 'home', ref: 'plans', anchor: 'pricing' }],
    ['removes the section', { type: 'deleteElement', pageRef: 'home', ref: 'plans' }]
  ] as const)('refuses a batch that %s a link elsewhere points at, naming the link', async (_, operation) => {
    const result = await apply({ operations: [operation], dryRun: true }, await linked());

    expect(result.applied).toBe(false);
    expect(result.errors?.map(error => error.message)).toEqual([
      expect.stringMatching(/^Your change breaks element "go", which the batch did not touch: \[anchor-missing\]/)
    ]);
  });
});

// A shorter way to the same page is said once, when the batch opens it up — never a refusal, and never again on the
// next batch that leaves it as it was.
describe('draftBatch — suggestions', () => {
  const labelledButton: Operation[] = [
    {
      type: 'upsertElement',
      pageRef: 'home',
      parentRef: 'c1',
      element: {
        ref: 'save',
        type: 'button',
        children: [{ ref: 'save-label', type: 'text', props: { content: 'Save' } }]
      }
    }
  ];

  it('says what the batch could have written shorter, in a dryRun and a save alike', async () => {
    const checked = await apply({ operations: labelledButton, dryRun: true }, buildSpace());
    const saved = await apply({ operations: labelledButton }, buildSpace(), capturing(buildSpace()).persisters);

    expect(checked.errors).toBeUndefined();
    expect(checked.suggestions?.some(line => line.startsWith('[content-attribute]'))).toBe(true);
    expect(saved.suggestions).toEqual(checked.suggestions);
  });

  // None is what the person asked for: beside them, what to do with them — the agent's call, asking before a reshape.
  it('says beside them that they are not what was asked, and when to ask first', async () => {
    const checked = await apply({ operations: labelledButton, dryRun: true }, buildSpace());
    const quiet = await apply(
      {
        operations: [{ type: 'patchElement', pageRef: 'home', ref: 'c1', props: { subType: 'section' } }],
        dryRun: true
      },
      buildSpace()
    );

    expect(checked.suggestionsNote).toBe(SUGGESTIONS_NOTE);
    expect(checked.suggestionsNote).toContain('ask before making it');
    expect(quiet.suggestionsNote).toBeUndefined();
  });

  it('says nothing of what the space already held', async () => {
    const cap = capturing(buildSpace());
    await apply({ operations: labelledButton }, buildSpace(), cap.persisters);
    const checked = await apply(
      {
        operations: [{ type: 'patchElement', pageRef: 'home', ref: 'c1', props: { subType: 'section' } }],
        dryRun: true
      },
      cap.saved()
    );

    expect(checked.suggestions ?? []).toEqual([]);
  });
});

// `compact` is sugar: what is stored, validated and read back is the same rules under tablet and under mobile.
describe('draftBatch — compact', () => {
  it('writes a class’s compact rules for tablet and mobile, each own rule winning', () => {
    const result = draftBatch(buildSpace(), { environment: 'main' }, [
      {
        type: 'upsertDefinition',
        ref: 'cards',
        desktop: { display: 'grid', 'grid-template-columns': 'repeat(3, minmax(0, 1fr))' },
        compact: { 'grid-template-columns': '1fr' },
        mobile: { gap: '8px' }
      }
    ]);
    if (!result.ok) {
      throw new Error(JSON.stringify(result.errors));
    }

    const at = (mode: 'tablet' | 'mobile') => result.draft.style.platform[mode].cards.attributes.base.default;
    expect(at('tablet')).toEqual({ 'grid-template-columns': '1fr' });
    expect(at('mobile')).toEqual({ 'grid-template-columns': '1fr', 'row-gap': '8px', 'column-gap': '8px' });
    expect(result.warnings.some(warning => warning.includes('tablet-rule-skips-mobile'))).toBe(false);
  });

  it('patches both with one compact, keeping what it does not name', () => {
    const space = buildSpace();
    const first = draftBatch(space, { environment: 'main' }, [
      { type: 'upsertDefinition', ref: 'cards', desktop: { display: 'grid' }, compact: { gap: '12px', padding: '8px' } }
    ]);
    if (!first.ok) {
      throw new Error(JSON.stringify(first.errors));
    }

    const patched = draftBatch(first.draft, { environment: 'main' }, [
      { type: 'patchDefinition', ref: 'cards', compact: { gap: '4px', padding: null } }
    ]);
    if (!patched.ok) {
      throw new Error(JSON.stringify(patched.errors));
    }

    expect(patched.draft.style.platform.mobile.cards.attributes.base.default).toEqual({
      'row-gap': '4px',
      'column-gap': '4px'
    });
    expect(patched.draft.style.platform.tablet.cards.attributes.base.default).toEqual({
      'row-gap': '4px',
      'column-gap': '4px'
    });
  });
});
