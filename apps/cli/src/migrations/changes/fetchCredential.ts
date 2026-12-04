import type { Migration, MigrationPlace } from '../types';

/** A space's documents — an action's `http.request`, a connector — still name a credential and write its tokens. */
const DOCUMENTS = /^src\/(actions|connectors|space)\//;

const OLD_NAME = /\bcredential\s*:\s*(['"`])([^'"`]+)\1/g;
const OLD_TOKEN = /\{\{\s*credential\.[^{}\s]+\s*\}\}/g;

const lineOf = (text: string, index: number): number => text.slice(0, index).split('\n').length;

/**
 * `ctx.fetch` writes a credential only where `credential` says — `{ name, headers, query, form }`, each `{{ <key> }}`
 * one of its values — and never renders the request: a visitor's text in it once received the secret. A function that
 * names a credential alone and writes `{{ credential.<key> }}` in its request is refused until it says where the
 * values go. Which of the three each token is — a header, a query parameter, a form field — is the author's, so each
 * place is said and none written.
 */
export const fetchCredential: Migration = {
  id: 'fetchCredential',
  since: '0.39.29',
  scope: 'always',
  start:
    () =>
    ({ file, text }) => {
      if (DOCUMENTS.test(file) || !/\bfetch\s*\(/.test(text)) {
        return Promise.resolve([]);
      }

      const named: MigrationPlace[] = [...text.matchAll(OLD_NAME)].map(match => ({
        line: lineOf(text, match.index),
        what:
          `ctx.fetch names a credential with where its values go: credential: { name: '${match[2]}', headers: ` +
          "{ authorization: 'Bearer {{ apiKey }}' } } — or query: { key: '{{ apiKey }}' }, or form: { password: " +
          "'{{ password }}' } — never a name alone"
      }));
      const tokens: MigrationPlace[] = [...text.matchAll(OLD_TOKEN)].map(match => ({
        line: lineOf(text, match.index),
        what:
          `${match[0]} is no longer written into the request: move it into credential.headers, .query or .form as ` +
          `${match[0].replace(/credential\./, '')} — the URL, the headers and the body are sent as the code wrote them`
      }));

      return Promise.resolve([...named, ...tokens].sort((a, b) => a.line - b.line));
    }
};
