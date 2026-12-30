import { describe, expect, it } from 'vitest';

import { launcherScript } from './launcherScripts';

describe('a script carrying the flags the CLI once wrote', () => {
  it.each([
    ['node --env-file-if-exists=.env src/main.ts', 'plitzi-server start'],
    ['NODE_ENV=production node --env-file-if-exists=.env dist/main.js', 'plitzi-server start --production'],
    ['node --env-file-if-exists=.env .plitzi/author.ts', 'plitzi-server author'],
    ['node .plitzi/build.ts', 'plitzi-server build'],
    [
      'node --import @plitzi/sdk-server/env --watch-path=./src/main.ts --watch-path=./src/config --watch-path=./src/actions --watch-path=./src/functions --watch-path=./src/adapters src/main.ts',
      'plitzi-server dev'
    ],
    [
      'node --import @plitzi/sdk-server/env --inspect --watch-path=./src/main.ts --watch-path=./src/config src/main.ts',
      'plitzi-server dev --inspect'
    ]
  ])('is the command that knows them: %s', (command, launcher) => {
    expect(launcherScript(command)).toBe(launcher);
  });

  it('keeps the folders the project added to the watch', () => {
    expect(
      launcherScript(
        'node --import @plitzi/sdk-server/env --watch-path=./src/main.ts --watch-path=./src/panels --watch-path=./src/config src/main.ts'
      )
    ).toBe('plitzi-server dev --watch src/panels');
  });

  it.each([
    ['a flag of its own', 'node --env-file-if-exists=.env --max-old-space-size=4096 src/main.ts'],
    ['a file of its own', 'node --env-file-if-exists=.env src/server.ts'],
    ['an argument of its own', 'node --env-file-if-exists=.env src/main.ts --mine'],
    ['more than one command', 'npm run author && node --env-file-if-exists=.env src/main.ts'],
    ['.env unread', 'node src/main.ts'],
    ['a build served as a development server', 'node --env-file-if-exists=.env dist/main.js'],
    ['the command already', 'plitzi-server dev']
  ])('is left as it is with %s', (_why, command) => {
    expect(launcherScript(command)).toBeUndefined();
  });
});
