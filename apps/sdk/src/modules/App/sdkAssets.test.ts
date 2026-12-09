import { describe, expect, it } from 'vitest';

import { addressBeside } from './sdkAssets';

describe('the SDK’s own files, beside it', () => {
  it('are beside the module that loads them, wherever a bundler put it', () => {
    expect(addressBeside('plitzi-sdk.css', 'https://cdn.example.com/sdk/1.2.3/plitzi-sdk.js')).toBe(
      'https://cdn.example.com/sdk/1.2.3/plitzi-sdk.css'
    );
  });

  // The MCP's widget runs the SDK in a sandboxed document whose scripts have no address a file can be beside.
  it('are at the page’s root where the module has no address, rather than keeping the SDK from starting', () => {
    expect(addressBeside('plitzi-sdk.css', 'about:srcdoc')).toBe('/plitzi-sdk.css');
    expect(addressBeside('plitzi-sdk.css', 'blob:https://host.example.com/5f1c')).toBe('/plitzi-sdk.css');
  });
});
