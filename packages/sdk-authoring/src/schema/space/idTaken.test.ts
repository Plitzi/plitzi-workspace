import { afterEach, describe, expect, it, vi } from 'vitest';

import { authorSpace, container, text } from '../../index';

import type { ElementSpec } from '../../index';

/** The spec as if the author's own code wrote it at `line` of `src/space.ts`: a factory keeps where it was called. */
const writtenAtLine = (spec: ElementSpec, line: number): ElementSpec => {
  for (const symbol of Object.getOwnPropertySymbols(spec)) {
    const marker: unknown = Reflect.get(spec, symbol);
    if (marker instanceof Error) {
      marker.stack = ['Error', `    at page (/work/src/space.ts:${String(line)}:3)`].join('\n');
    }
  }

  return spec;
};

const refusalOf = (body: ElementSpec[]): string => {
  try {
    authorSpace({ name: 'Taken', permanentUrl: 'taken', pages: [{ id: 'home', name: 'Home', slug: '', body }] });
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }

  return '';
};

describe('id-taken', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('says two elements named alike — two lines of the code — and asks for a name of its own, never scope()', () => {
    vi.spyOn(process, 'cwd').mockReturnValue('/work');
    const message = refusalOf([
      writtenAtLine(container({ id: 'features', subType: 'section', children: [text('One')] }), 12),
      writtenAtLine(container({ id: 'features', children: [text('Two')] }), 40)
    ]);

    expect(message).toContain(
      'Element "features" (container), written at src/space.ts:40, uses the name of the container written at src/space.ts:12'
    );
    expect(message).toContain('two elements named alike');
    expect(message).toContain('give one of them a name of its own');
    expect(message).not.toContain('scope(');
  });

  it('says a function called twice — one line run twice — and asks for scope()', () => {
    vi.spyOn(process, 'cwd').mockReturnValue('/work');
    const card = () => writtenAtLine(container({ id: 'card', children: [text('Card')] }), 7);
    const message = refusalOf([card(), card()]);

    expect(message).toContain('uses a name already taken at "card", by the same line (src/space.ts:7)');
    expect(message).toContain("scope('<what it is for>', ref => …)");
    expect(message).not.toContain('give one of them a name of its own');
  });

  it('says both, where no line of the code is known', () => {
    const message = refusalOf([container({ id: 'twice' }), container({ id: 'twice' })]);

    expect(message).toContain("scope('<what it is for>', ref => …)");
    expect(message).toContain('two elements named alike: give one of them a name of its own');
  });
});
