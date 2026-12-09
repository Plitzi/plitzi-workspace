import { createContext, createElement as h, Suspense, use } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { prerenderShell, resumeBranches, spliceBranches } from './postponed';

import type { ReactNode } from 'react';

type Answers = Record<string, string[] | 'postponed'>;

const NEVER = new Promise<never>(() => undefined);
const AnswersContext = createContext<Answers>({});
/** Whether the page server draws its providers apart, as the SDK's `drawnApart`; and whether inside one already. */
const ApartContext = createContext<'apart' | 'whole' | 'within'>('whole');

/** A provider as the SDK draws one: in a boundary of its own, suspending on the server while it is postponed. */
const Provider = ({ id, children }: { id: string; children?: ReactNode }) => {
  const answer = use(AnswersContext)[id];
  if (answer === 'postponed') {
    use(NEVER);
  }

  return h('ul', { id }, ...(Array.isArray(answer) ? answer : []).map(item => h('li', { key: item }, item)), children);
};

/** A provider in the page: in a boundary of its own while drawn apart — the outermost only, as `drawItems` does. */
const Branch = ({ id, children }: { id: string; children?: ReactNode }) =>
  use(ApartContext) === 'apart'
    ? h(Suspense, { fallback: null }, h(ApartContext, { value: 'within' }, h(Provider, { id }, children)))
    : h(Provider, { id }, children);

const branch = (id: string, children?: ReactNode) => h(Branch, { id }, children);

const page = (answers: Answers, drawn: 'apart' | 'whole' = 'apart') =>
  h(
    ApartContext,
    { value: drawn },
    h(
      AnswersContext,
      { value: answers },
      h(
        'main',
        null,
        h('h1', null, 'Menu'),
        branch('dishes', branch('sides')),
        h('p', null, 'Between'),
        branch('drinks')
      )
    )
  );

// A shell and its branches put together are the page React draws in one pass with no boundary, byte for byte: what the
// browser hydrates is a page like any other — no branch streamed after it for a script to move, and no boundary whose
// content it would hydrate after the rest (Meridian's live word, moved by then by the channel above it).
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

    const drawn = spliceBranches(shell, resumed);

    expect(drawn).toBe(renderToString(page(answers, 'whole')));
    expect(drawn).not.toContain('<!--$');
  });

  it('is nothing when what was drawn is not what it reads: the page is drawn whole instead', () => {
    expect(
      spliceBranches('<main><!--$?--><template id="B:0"></template><!--/$--></main>', '<p>other</p>')
    ).toBeUndefined();
    expect(
      spliceBranches('<main></main>', '<div hidden id="S:0">x</div><script>$RC("B:0","S:0")</script>')
    ).toBeUndefined();
  });

  // An image in a branch: React asks the browser to fetch it early (`<link rel="preload" as="image">`), beside the
  // branch — read as something it did not know, the shell was given up on, and the page drawn whole every time.
  it('puts the hints React writes for a branch in the head, and the branch in its place', async () => {
    const withPicture = (answers: Answers) =>
      h(
        AnswersContext,
        { value: answers },
        h('main', null, h(ApartContext, { value: 'apart' }, branch('gallery', h('img', { src: '/a.png' }))))
      );
    const { shell, state } = await prerenderShell(withPicture({ gallery: 'postponed' }), undefined);
    const resumed = await resumeBranches(withPicture({ gallery: ['one'] }), state ?? '', undefined);
    const page = spliceBranches(`<html><head></head><body>${shell}`, resumed);

    expect(page).toBeDefined();
    expect(page).toContain('<img src="/a.png"/>');
    expect(page).not.toContain('<template id="B:');
    expect(page?.indexOf('rel="preload"') ?? -1).toBeLessThan(page?.indexOf('</head>') ?? -1);
  });
});
