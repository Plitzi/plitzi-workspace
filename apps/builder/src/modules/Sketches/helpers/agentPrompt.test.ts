import { describe, expect, it } from 'vitest';

import { agentPrompt } from './agentPrompt';

describe('a request for an agent', () => {
  it('names the space, the sketch and the page in hand by name and id, and the tools to read and write them', () => {
    const prompt = agentPrompt(
      { space: 'Aurelle', sketch: { id: 's1', title: 'Ideas' }, page: { id: 'p1', title: 'Pricing' } },
      '  three plans for small teams  '
    );

    expect(prompt).toContain(
      'In the Plitzi space "Aurelle", on the page "Pricing" (pageId `p1`) of the sketch "Ideas"'
    );
    expect(prompt).toContain(': three plans for small teams.');
    expect(prompt).toContain('plitzi_sketches { sketchId: "s1", pageId: "p1" }');
  });

  it('asks for a new page when none is in hand, and for what the page needs when nothing is said', () => {
    const prompt = agentPrompt({ space: 'Aurelle', sketch: { id: 's1', title: 'Ideas' } }, '');

    expect(prompt).toContain('a new page of it, clear of the rest: what this page needs next.');
    expect(prompt).not.toContain('pageId');
  });
});
