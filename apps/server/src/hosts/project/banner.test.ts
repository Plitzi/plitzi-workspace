import { describe, expect, it } from 'vitest';

import { startupBanner } from './banner';

import type { StartupFacts } from './banner';

const facts = (given: Partial<StartupFacts> = {}): StartupFacts => ({
  version: '0.39.36',
  space: 'cafe-lumen',
  source: 'local · src/space',
  mode: 'development · served as the draft (main)',
  local: 'http://127.0.0.1:8080',
  network: [],
  host: '127.0.0.1',
  readyMs: 812.4,
  ...given
});

// A self-hosted server said "pages on …" and nothing of which build it was: the first thing asked of one that misbehaves.
describe('what a project server says once it answers', () => {
  it('names its build, the space, the mode and where to open it, then how long it took', () => {
    expect(startupBanner(facts())).toEqual([
      '',
      '  ▲ @plitzi/sdk-server 0.39.36',
      '  - Space:    cafe-lumen',
      '  - Source:   local · src/space',
      '  - Mode:     development · served as the draft (main)',
      '  - Local:    http://127.0.0.1:8080/',
      '',
      '  ✓ Ready in 812ms',
      ''
    ]);
  });

  it('gives the addresses another device opens, and that anyone on that network can', () => {
    const lines = startupBanner(
      facts({ network: ['http://192.168.1.20:8080', 'http://studio.local:8080'], host: '0.0.0.0' })
    );

    expect(lines).toContain(
      '  - Network:  http://192.168.1.20:8080/, http://studio.local:8080/ — anyone on this network can open it (HOST=0.0.0.0)'
    );
  });

  it('says how to open it to the network while only this machine reaches it, and nothing when told nothing', () => {
    const hint = 'only this machine opens it: HOST=0.0.0.0 in .env opens it to your network (a phone on the Wi-Fi)';

    expect(startupBanner(facts({ networkHint: hint }))).toContain(`  - Network:  ${hint}`);
    expect(startupBanner(facts()).some(line => line.includes('Network'))).toBe(false);
  });

  it('counts a slow start in seconds', () => {
    expect(startupBanner(facts({ readyMs: 2345 }))).toContain('  ✓ Ready in 2.3s');
  });
});
