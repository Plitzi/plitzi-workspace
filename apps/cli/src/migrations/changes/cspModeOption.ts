import type { Migration, MigrationPlace } from '../types';

/** Only in a file that imports the server or its kernel: a project's own `scriptPolicy` is not the server's option. */
const importsServer = (text: string): boolean => /from\s*['"]@plitzi\/sdk-(server|kernel)(\/[\w/-]+)?['"]/.test(text);

// A whole word: `scriptPolicyReport` (the metering adapter) keeps its name.
const everyWord = /\bscriptPolicy\b/g;

/**
 * The server's `security.scriptPolicy`, and a host's `SSRDeploymentSecurity.scriptPolicy`, are `cspMode`: the mode of
 * the page's whole Content-Security-Policy — its scripts and every kind of content listed (`contentSecurity`) —
 * reported, enforced or off. A rename with no alias, written where the file imports `@plitzi/sdk-server` or
 * `@plitzi/sdk-kernel`; a value set keeps its meaning.
 */
export const cspModeOption: Migration = {
  id: 'cspModeOption',
  since: '0.40.3',
  scope: 'always',
  start:
    () =>
    ({ text }) => {
      if (!importsServer(text)) {
        return Promise.resolve([]);
      }

      const places: MigrationPlace[] = [...text.matchAll(everyWord)].map(match => ({
        line: text.slice(0, match.index).split('\n').length,
        what: 'security.scriptPolicy of @plitzi/sdk-server is security.cspMode, the mode of the whole Content-Security-Policy — renamed with no alias',
        edit: { start: match.index, end: match.index + 'scriptPolicy'.length, text: 'cspMode' }
      }));

      return Promise.resolve(places);
    }
};
