import { describe, expect, it } from 'vitest';

import { createPagesVisited } from './pagesVisited';

describe('the pages a play goes through', () => {
  it('are those since the test opened its own, each once, and none where an address leads to no page', () => {
    const visited = createPagesVisited();
    visited.at('left by the test before');
    visited.begin(undefined);
    ['guard', 'login', '', undefined, 'guard'].forEach(visited.at);

    expect(visited.all()).toEqual(['guard', 'login']);
  });

  it('begin with the page it opens on when the canvas is there already', () => {
    const visited = createPagesVisited();
    visited.begin('home');
    visited.at('cart');

    expect(visited.all()).toEqual(['home', 'cart']);
  });
});
