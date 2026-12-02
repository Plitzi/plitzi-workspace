import type { Migration, MigrationPlace } from '../types';

/** Only in a file that imports the server or its kernel: a project's own `createAuth` is not the server's. */
const importsServer = (text: string): boolean => /from\s*['"]@plitzi\/sdk-(server|kernel)(\/[\w/-]+)?['"]/.test(text);

/** What the server no longer takes, and what it takes instead — said, never written: the accounts are the author's. */
const RETIRED: readonly { pattern: RegExp; what: string }[] = [
  {
    pattern: /\bcreateAuth\s*\(/g,
    what:
      'createAuth takes { users, ...settings } now: who signs in is adapters.users (accounts grouped by flow, sessions, ' +
      'access, providers), how credentials are made is auth — createServer({ adapters: { ...space, users }, auth })'
  },
  {
    pattern: /\bcreateAuthAdapters\b/g,
    what:
      'createAuthAdapters is gone: a deployment’s people are adapters.users — accounts that sign in (verifyCredentials ' +
      'or password) and the server’s own sessions'
  },
  {
    pattern: /\.authAdapters\b/g,
    what: 'createMysqlStore answers users ({ accounts, sessions, grants }), given as adapters.users — mail is its config'
  },
  {
    pattern: /\bspaceAccounts\s*:/g,
    what: 'spaceAccounts is adapters.users.spaces: { usersOf(spaceId, environment) } — each space’s realm is the server’s'
  }
];

/**
 * Who signs in reaches the server as one adapter, `adapters.users` (RFC 0036): `createServer`'s `auth: createAuth(…)`,
 * `access`, `spaceAccounts` and the identity adapters are gone, and an account store is grouped by what each flow needs.
 * No rewrite has one right answer — a flat store's functions move into groups the author names — so each place is said.
 */
export const usersAdapter: Migration = {
  id: 'usersAdapter',
  since: '0.39.29',
  scope: 'always',
  start:
    () =>
    ({ text }) => {
      if (!importsServer(text)) {
        return Promise.resolve([]);
      }

      const places: MigrationPlace[] = RETIRED.flatMap(({ pattern, what }) =>
        [...text.matchAll(pattern)].map(match => ({ line: text.slice(0, match.index).split('\n').length, what }))
      );

      return Promise.resolve(places.sort((a, b) => a.line - b.line));
    }
};
