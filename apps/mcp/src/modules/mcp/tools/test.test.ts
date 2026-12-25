import { describe, expect, it } from 'vitest';

import { authorSpace, e2e, text, unit } from '@plitzi/sdk-authoring';

import { test as spaceTest } from './test';

import type { ToolContext } from './shared/tool';
import type { Schema } from '@plitzi/sdk-shared';

const { schema } = authorSpace({
  name: 'Tested',
  permanentUrl: 'tested',
  pages: [{ name: 'Home', slug: '', body: [text('Hi', { id: 'hello' })] }]
});

const contextOf = (document: Schema, saved: Schema[] = [], runE2eTests?: ToolContext['runE2eTests']): ToolContext =>
  ({
    space: { schema: document },
    env: { environment: 'main' },
    persisters: { tests: (next: Schema) => Promise.resolve(void saved.push(next)) },
    ...(runE2eTests ? { runE2eTests } : {})
  }) as unknown as ToolContext;

// An agent writes the space's tests as a person does in the builder: saved whole in the document, refused when not tests.
describe('plitzi_test', () => {
  it('saves the tests whole, and answers how they stand', async () => {
    const saved: Schema[] = [];
    const answer = await spaceTest(
      {
        action: 'set',
        tests: { unit: [unit.test({ id: 'shows', title: 'Shows', element: 'hello', expect: [unit.visible()] })] }
      },
      contextOf(schema, saved)
    );

    expect(answer).toMatchObject({ saved: true, problems: [], unit: { passed: 1, failed: 0 } });
    expect(saved[0]?.tests?.unit?.map(test => test.id)).toEqual(['shows']);
    expect(await spaceTest({ action: 'set', tests: { unit: [{ id: 'x' }] } }, contextOf(schema))).toMatchObject({
      saved: false,
      problems: expect.arrayContaining(['tests.unit[0].title: words']) as unknown
    });
  });

  it('runs the unit tests here, and the e2e ones where the deployment plays them — said as not run where it does not', async () => {
    const document: Schema = {
      ...schema,
      tests: {
        unit: [unit.test({ id: 'hidden', title: 'Hidden', element: 'hello', expect: [unit.visible(false)] })],
        e2e: [e2e.test({ id: 'opens', title: 'Opens', page: '/', steps: [e2e.expectShown('hello')] })]
      }
    };

    expect(await spaceTest({ action: 'run' }, contextOf(document))).toMatchObject({
      unit: { passed: 0, failed: 1 },
      e2e: { notRun: 'this deployment plays no e2e tests' }
    });
    const played = await spaceTest(
      { action: 'run', ids: ['opens'] },
      contextOf(document, [], ids => Promise.resolve({ results: ids.map(id => ({ id, ok: true })) }))
    );
    expect(played).toMatchObject({ e2e: { results: [{ id: 'opens', ok: true }] } });
  });

  it('suggests the tests the space lacks, whole, and none once it has them', async () => {
    const answer = await spaceTest({ action: 'suggest' }, contextOf(schema));
    expect(answer).toMatchObject({
      suggested: [{ about: 'pages', test: { id: 'pages-open', page: '/', steps: [{ kind: 'expectPage', path: '/' }] } }]
    });

    const kept: Schema = {
      ...schema,
      tests: { e2e: [e2e.test({ id: 'opens', title: 'Opens', page: '/', steps: [e2e.expectShown('hello')] })] }
    };
    expect(await spaceTest({ action: 'suggest' }, contextOf(kept))).toMatchObject({ suggested: [] });
  });

  it('says nothing ran, and why, rather than an empty run that reads as a pass', async () => {
    const kept: Schema = {
      ...schema,
      tests: { e2e: [e2e.test({ id: 'opens', title: 'Opens', page: '/', steps: [e2e.expectShown('hello')] })] }
    };

    expect(await spaceTest({ action: 'run' }, contextOf(schema))).toMatchObject({
      nothingRan: "This space keeps no tests: write them with action 'set'."
    });
    expect(await spaceTest({ action: 'run', ids: ['open'] }, contextOf(kept))).toMatchObject({
      nothingRan: 'None of its tests is named so. It keeps: opens.',
      unknown: ['open']
    });
  });

  // A long list run a part at a time: the journeys of one area, by their tags.
  it('runs only the journeys tagged as asked, and no element check, which has no tags', async () => {
    const document: Schema = {
      ...schema,
      tests: {
        unit: [unit.test({ id: 'shows', title: 'Shows', element: 'hello', expect: [unit.visible()] })],
        e2e: [
          e2e.test({ id: 'opens', title: 'Opens', page: '/', tags: ['home'], steps: [e2e.expectShown('hello')] }),
          e2e.test({ id: 'phone', title: 'Phone', page: '/', tags: ['phone'], steps: [e2e.expectShown('hello')] })
        ]
      }
    };

    const played = await spaceTest(
      { action: 'run', tags: ['phone'] },
      contextOf(document, [], ids => Promise.resolve({ results: ids.map(id => ({ id, ok: true })) }))
    );
    expect(played).toEqual({
      unit: { passed: 0, failed: 0, failing: [] },
      e2e: { results: [{ id: 'phone', ok: true }] }
    });
  });
});
