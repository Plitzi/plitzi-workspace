import { afterEach, describe, expect, it, vi } from 'vitest';

import { helpItemsOf } from './helpItems';

afterEach(() => vi.restoreAllMocks());

describe('the help in the Plitzi menu', () => {
  it('opens the deployment’s own docs and Academy in a tab of their own, and the shortcuts here', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const shortcuts = vi.fn();
    const items = helpItemsOf('https://docs.example.org', shortcuts);
    items.forEach(item => item.onSelect());

    expect(items.map(item => item.label)).toEqual(['Documentation', 'Academy', 'Keyboard shortcuts']);
    expect(open.mock.calls.map(([url, target]) => [url, target])).toEqual([
      ['https://docs.example.org', '_blank'],
      ['https://docs.example.org/academy', '_blank']
    ]);
    expect(shortcuts).toHaveBeenCalledOnce();
  });

  it('offers no docs where the host says none', () => {
    expect(helpItemsOf('', vi.fn()).map(item => item.label)).toEqual(['Keyboard shortcuts']);
  });
});
