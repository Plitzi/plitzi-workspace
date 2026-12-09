import { createContext, createElement as h, Suspense, use } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { prerenderShell, resumeBranches, spliceBranches } from './postponed';

import type { ReactNode } from 'react';

type Answers = Record<string, string[] | 'postponed'>;

const NEVER = new Promise<never>(() => undefined);
const AnswersContext = createContext<Answers>({});

/** A provider as the SDK draws one: in a boundary of its own, suspending on the server while it is postponed. */
const Provider = ({ id, children }: { id: string; children?: ReactNode }) => {
  const answer = use(AnswersContext)[id];
  if (answer === 'postponed') {
    use(NEVER);
  }

  return h('ul', { id }, ...(Array.isArray(answer) ? answer : []).map(item => h('li', { key: item }, item)), children);
};

const branch = (id: string, children?: ReactNode) => h(Suspense, { fallback: null }, h(Provider, { id }, children));

const page = (answers: Answers) =>
  h(
    AnswersContext,
    { value: answers },
    h('main', null, h('h1', null, 'Menu'), branch('dishes', branch('sides')), h('p', null, 'Between'), branch('drinks'))
  );

// A shell and its branches put together are the page React draws in one pass, byte for byte: what the browser
// hydrates is a page like any other, with no branch streamed after it for a script to move.
describe('a kept shell, drawn for a visit', () => {
  it('is, its branches put in place, what one render of the page draws', async () => {
    const answers: Answers = { dishes: ['soup'], sides: ['bread'], drinks: ['water', 'wine'] };
    const { shell, state } = await prerenderShell(
      page({ dishes: 'postponed', sides: 'postponed', drinks: 'postponed' }),
      undefined
    );

    expect(shell).not.toContain('requestAnimationFrame');
    expect(state).toBeDefined();

    const resumed = await resumeBranches(page(answers), state ?? '', undefined);

    expect(spliceBranches(shell, resumed)).toBe(renderToString(page(answers)));
  });

  it('is nothing when what was drawn is not what it reads: the page is drawn whole instead', () => {
    expect(
      spliceBranches('<main><!--$?--><template id="B:0"></template><!--/$--></main>', '<p>other</p>')
    ).toBeUndefined();
    expect(
      spliceBranches('<main></main>', '<div hidden id="S:0">x</div><script>$RC("B:0","S:0")</script>')
    ).toBeUndefined();
  });
});
