import { describe, expect, expectTypeOf, it } from 'vitest';

import { actionName, validateActionDocument } from '@plitzi/sdk-shared/actions';

import { defineAction, taskAction } from './index';

import type { ActionSpec } from './index';
import type { ActionEntry, CallInputOf, CallOutputOf, ElementInteraction } from '@plitzi/sdk-shared';

const minimal = (over: Partial<ActionSpec> = {}): ActionSpec => ({
  id: 'quote',
  name: 'Quote',
  trigger: { type: 'call', access: 'public', input: { city: { type: 'text', required: true } } },
  steps: [{ id: 'rate', task: 'example.rate' }],
  ...over
});

const nodesOf = (spec: ActionSpec): Record<string, ElementInteraction> => defineAction(spec).document.nodes;

describe('defineAction', () => {
  it('chains the steps it was given, in order', () => {
    const nodes = nodesOf(minimal());

    expect(Object.keys(nodes)).toEqual(['start', 'rate', 'answer']);
    expect([nodes.start.beforeNode, nodes.start.afterNode]).toEqual(['', 'rate']);
    expect([nodes.rate.beforeNode, nodes.rate.afterNode]).toEqual(['start', 'answer']);
    expect([nodes.answer.beforeNode, nodes.answer.afterNode]).toEqual(['rate', '']);
    expect(new Set(Object.values(nodes).map(node => node.flowId))).toEqual(new Set(['start']));
  });

  /** A run that reaches the handler has succeeded and ends there, so what it gives back is written after the answer. */
  it('writes what a failed run gives back after the answer, behind On Failure', () => {
    const entry = defineAction(
      minimal({
        onFailure: [
          {
            id: 'released',
            task: 'example.release',
            params: { city: '{{ input.city }}' },
            when: { combinator: 'and', rules: [{ field: 'rate.value', operator: '!=', value: '' }] }
          }
        ]
      })
    );
    const { nodes } = entry.document;

    expect(Object.keys(nodes)).toEqual(['start', 'rate', 'answer', 'onFailure', 'released']);
    expect([nodes.answer.afterNode, nodes.onFailure.action, nodes.onFailure.afterNode]).toEqual([
      'onFailure',
      'flow.onFailure',
      'released'
    ]);
    expect(nodes.released.when).toBeDefined();
    expect(validateActionDocument(entry.document).errors).toEqual([]);
  });

  it('refuses an undo step that takes the name of a step it undoes', () => {
    expect(() => defineAction(minimal({ onFailure: [{ id: 'rate', task: 'example.release' }] }))).toThrow(
      'names the step "rate" twice'
    );
  });

  /**
   * The duplication this removes, and the reason it is worth removing: the contract and the step that consumes it
   * are the same list of names written twice. A field added to one and not the other is invisible from both ends
   * — the caller's value passes validation, is dropped before the task runs, and the task sees nothing.
   */
  // The trigger's title is what the builder, the run history and the queue call the action. Left at its kind, every
  // rendered action in a workspace read "render".
  it('titles every way in with the action name, which is what the action is called everywhere', () => {
    const entry = defineAction(
      minimal({
        trigger: [
          { type: 'call', access: 'public' },
          { type: 'webhook', access: 'public' }
        ]
      })
    );
    const triggers = Object.values(entry.document.nodes).filter(node => node.type === 'trigger');

    expect(triggers.map(node => node.title)).toEqual(['Quote', 'Quote']);
    expect(actionName(entry.document)).toBe('Quote');
  });

  it('passes the declared input through to a step that names no params', () => {
    const nodes = nodesOf(
      minimal({
        trigger: {
          type: 'call',
          access: 'public',
          input: { city: { type: 'text', required: true }, weightKg: { type: 'number', defaultValue: 1 } }
        }
      })
    );

    expect(nodes.rate.params).toEqual({ city: '{{input.city}}', weightKg: '{{input.weightKg}}' });
  });

  it('leaves a step that names its own params alone', () => {
    const nodes = nodesOf(minimal({ steps: [{ id: 'rate', task: 'example.rate', params: { ratePerKg: 4 } }] }));

    expect(nodes.rate.params).toEqual({ ratePerKg: 4 });
  });

  it('answers with the last step when no output was named', () => {
    expect(nodesOf(minimal()).answer.params).toEqual({ values: '{{ rate }}' });
  });

  it('answers with the template it was given', () => {
    const nodes = nodesOf(minimal({ output: '{"total": {{ rate.total }}}' }));

    expect(nodes.answer.params).toEqual({ values: '{"total": {{ rate.total }}}' });
  });

  it('writes the typed access as the flat pair the runtime reads back', () => {
    const nodes = nodesOf(
      minimal({ trigger: { type: 'call', access: { mode: 'role', permissions: ['postPublish', 'postEdit'] } } })
    );

    expect(nodes.start.params).toMatchObject({ access: 'role', permissions: 'postPublish,postEdit' });
  });

  it('writes the input contract as the JSON the trigger stores', () => {
    expect(nodesOf(minimal()).start.params.input).toBe('{"city":{"type":"text","required":true}}');
  });

  it('names each way in after its kind when there is more than one', () => {
    const nodes = nodesOf(
      minimal({
        trigger: [
          { type: 'call', access: 'public', input: { city: { type: 'text' } } },
          { type: 'webhook', access: 'public', input: { city: { type: 'text' } }, verify: { credential: 'stripe' } }
        ]
      })
    );

    expect(Object.keys(nodes)).toEqual(['call', 'webhook', 'rate', 'answer']);
    expect(nodes.webhook.params).toMatchObject({ signatureCredential: 'stripe' });
  });

  /**
   * The runner walks `afterNode` from the trigger that fired and runs whatever it reaches. Chained one after the
   * other, the second way in was run as a step of every run through the first — found migrating an e2e fixture.
   */
  it('heads the same chain from every way in, never one from another', () => {
    const nodes = nodesOf(
      minimal({
        trigger: [
          { type: 'render', access: 'public' },
          { type: 'call', access: 'public' }
        ]
      })
    );

    expect([nodes.render.beforeNode, nodes.render.afterNode]).toEqual(['', 'rate']);
    expect([nodes.call.beforeNode, nodes.call.afterNode]).toEqual(['', 'rate']);
    expect(nodes.call.flowId).toBe(nodes.render.flowId);
    expect(nodes.rate.beforeNode).toBe('render');
  });

  /**
   * The node map is keyed by id, so a repeated one does not add a step — it REPLACES one, and the flow that runs
   * is shorter than the one that was written with nothing saying so.
   */
  it('refuses two steps under one id', () => {
    expect(() =>
      defineAction(
        minimal({
          steps: [
            { id: 'rate', task: 'a' },
            { id: 'rate', task: 'b' }
          ]
        })
      )
    ).toThrow(/names the step "rate" twice/);
  });

  it('refuses a step that would collide with the way in, or with the answer', () => {
    expect(() => defineAction(minimal({ steps: [{ id: 'start', task: 'a' }] }))).toThrow(/"start" twice/);
    expect(() => defineAction(minimal({ steps: [{ id: 'answer', task: 'a' }] }))).toThrow(/"answer" twice/);
  });

  /** Two ways in taking different things have no single right answer to pass through, so it says so. */
  it('refuses to guess a passthrough when the ways in declare different inputs', () => {
    expect(() =>
      defineAction(
        minimal({
          trigger: [
            { type: 'call', access: 'public', input: { city: { type: 'text' } } },
            { type: 'webhook', access: 'public', input: { event: { type: 'text' } } }
          ]
        })
      )
    ).toThrow(/different inputs/);
  });

  it('refuses an action with no way in and one with no steps', () => {
    expect(() => defineAction(minimal({ trigger: [] }))).toThrow(/no way in/);
    expect(() => defineAction(minimal({ steps: [] }))).toThrow(/no steps/);
  });

  /**
   * The gate everything else goes through, and the point of writing the document from a declaration: what this
   * produces has to pass the validator the builder and the runner share, not merely typecheck here.
   */
  it('produces a document the shared validator accepts', () => {
    const specs: ActionSpec[] = [
      minimal(),
      minimal({ trigger: { type: 'schedule', cron: '0 9 * * 1-5' } }),
      minimal({ trigger: { type: 'later' } }),
      minimal({ trigger: { type: 'custom', access: 'public', name: 'queue' } }),
      minimal({
        trigger: { type: 'webhook', access: 'public', verify: { credential: 'stripe' } },
        steps: [{ id: 'count', task: 'kv.increment', params: { key: 'a', amount: '1' } }],
        output: '{"seen": {{ count.value }}}'
      })
    ];

    for (const spec of specs) {
      const report = validateActionDocument(defineAction(spec).document);

      expect(report.errors).toEqual([]);
      expect(report.valid).toBe(true);
    }
  });

  it('carries the schedule and custom fields each kind needs', () => {
    expect(nodesOf(minimal({ trigger: { type: 'schedule', cron: '0 9 * * 1-5' } })).start.params).toMatchObject({
      cron: '0 9 * * 1-5'
    });
    expect(
      nodesOf(minimal({ trigger: { type: 'custom', access: 'public', name: 'queue' } })).start.params
    ).toMatchObject({ name: 'queue' });
    expect(
      nodesOf(minimal({ trigger: { type: 'render', access: 'public', cacheSeconds: 30 } })).start.params
    ).toMatchObject({ cacheSeconds: '30' });
  });
});

/** A task of the space's own, as `functions/` declares it: what `taskAction` derives a way in from. */
const saveDraft = {
  namespace: 'inkwell',
  action: 'saveDraft',
  title: 'Save draft',
  description: 'Keeps the draft as it is typed.',
  params: {
    title: { type: 'text', canBind: true, defaultValue: '', label: 'Title', required: true, maxLength: 80 },
    words: { type: 'number', canBind: true, label: 'Words', min: 1, max: 5000 },
    blocks: { type: 'codemirror-json', canBind: true, label: 'Blocks' },
    pick: { type: (): string => 'text', label: 'Computed' }
  }
};

describe('taskAction', () => {
  it('is the action that runs the task and answers its result, written from the task — limits and all', () => {
    const derived = taskAction(saveDraft, { trigger: { type: 'call', access: 'public' } });
    const written = defineAction({
      id: 'inkwell-save-draft',
      name: 'Save draft',
      description: 'Keeps the draft as it is typed.',
      trigger: {
        type: 'call',
        access: 'public',
        input: {
          title: { type: 'text', label: 'Title', defaultValue: '', required: true, maxLength: 80 },
          words: { type: 'number', label: 'Words', min: 1, max: 5000 },
          blocks: { type: 'json', label: 'Blocks' },
          pick: { type: 'text', label: 'Computed' }
        }
      },
      steps: [{ id: 'result', task: 'inkwell.saveDraft' }]
    });

    expect(derived).toEqual(written);
  });

  it('takes what is written over what it derives, and every way in the action has', () => {
    const derived = taskAction(saveDraft, {
      id: 'draft',
      name: 'Draft',
      output: '{{ result.saved }}',
      trigger: [
        { type: 'render', access: 'session', cacheSeconds: 5 },
        { type: 'call', access: 'session' }
      ]
    });
    const narrowed = taskAction(saveDraft, {
      trigger: { type: 'call', access: 'public', input: { title: { type: 'text', required: true } } }
    });

    expect(derived.id).toBe('draft');
    expect(derived.document.name).toBe('Draft');
    expect(derived.document.nodes.answer.params).toEqual({ values: '{{ result.saved }}' });
    expect(Object.values(derived.document.nodes).filter(node => node.type === 'trigger')).toHaveLength(2);
    expect(narrowed.document.nodes.result.params).toEqual({ title: '{{input.title}}' });
  });
});

/** What a page runs an action with is typed by the action: `useServerAction<typeof action>` reads these. */
describe('the types of an action a page calls', () => {
  it('takes the fields its call way in declares, the required ones required', () => {
    const save = defineAction({
      id: 'save-habit',
      name: 'Save a habit',
      trigger: [
        { type: 'call', access: 'session', input: { id: { type: 'text', required: true }, days: { type: 'number' } } },
        { type: 'schedule', cron: '0 * * * *' }
      ],
      steps: [{ id: 'saved', task: 'habits.save', params: { id: '{{ input.id }}' } }]
    });

    expect(save.id).toBe('save-habit');
    expectTypeOf<CallInputOf<typeof save>>().toEqualTypeOf<{ id: string } & { days?: number }>();
  });

  it('takes the params of the task it runs, and answers what the task returns', () => {
    const task = {
      namespace: 'habits',
      action: 'done',
      title: 'Done',
      params: { id: { type: 'text', required: true } },
      run: (params: { id: string }) => Promise.resolve({ streak: params.id.length })
    };
    const done = taskAction(task, { trigger: { type: 'call', access: 'session' } });

    expect(done.id).toBe('habits-done');
    expectTypeOf<CallInputOf<typeof done>>().toEqualTypeOf<{ id: string }>();
    expectTypeOf<CallOutputOf<typeof done>>().toEqualTypeOf<{ streak: number }>();
  });

  it('says nothing it does not know', () => {
    expectTypeOf<CallInputOf<ActionEntry>>().toEqualTypeOf<Record<string, unknown>>();
    expectTypeOf<CallOutputOf<ActionEntry>>().toEqualTypeOf<unknown>();
  });
});

// A check written with `matches` read false on every run, and nothing said so: the template is refused where it is written.
describe('defineAction — its templates', () => {
  it('refuses a template the interpreter cannot read, naming the step', () => {
    expect(() =>
      defineAction({
        id: 'check-day',
        name: 'Check a day',
        trigger: { type: 'call', access: 'public', input: { day: { type: 'text' } } },
        steps: [
          {
            id: 'checked',
            task: 'transform.template',
            params: { template: '{{ input.day matches "/^[0-9]{4}$/" ? "ok" : "no" }}' }
          }
        ]
      })
    ).toThrow(/Action "check-day", step "checked", template: the template cannot be read as written — `matches`/);
  });
});
