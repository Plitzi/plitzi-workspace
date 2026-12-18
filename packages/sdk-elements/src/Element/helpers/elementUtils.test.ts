import { afterEach, describe, expect, it, vi } from 'vitest';

import { generatePluginModule } from './elementUtils';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('generatePluginModule', () => {
  // An error page imported as a module failed as a SyntaxError naming a blob: neither the plugin nor the status.
  it('says which plugin could not be loaded and what its server answered', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('<html>Not found</html>', { status: 404 })))
    );
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(generatePluginModule('https://cdn.example.com/plugins/gone.mjs')).resolves.toBeUndefined();

    expect(String(error.mock.calls[0]?.[0])).toContain(
      'the plugin at https://cdn.example.com/plugins/gone.mjs could not be loaded: its server answered 404'
    );
  });
});
