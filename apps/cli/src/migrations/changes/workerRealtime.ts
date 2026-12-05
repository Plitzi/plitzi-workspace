import type { Migration, MigrationPlace } from '../types';

const lineOf = (text: string, index: number): number => text.slice(0, index).split('\n').length;

/** Each `createWorker(…)` call's arguments as written: from its `(` to the `)` that closes it. */
const workerCalls = (text: string): { start: number; body: string }[] =>
  [...text.matchAll(/\bcreateWorker\s*\(/g)].map(match => {
    const start = match.index + match[0].length;
    let depth = 1;
    let at = start;
    while (at < text.length && depth > 0) {
      depth += text[at] === '(' ? 1 : text[at] === ')' ? -1 : 0;
      at += 1;
    }

    return { start, body: text.slice(start, at - 1) };
  });

/** `realtime:` or a shorthand `realtime` among the options. */
const REALTIME = /\brealtime\s*(?::|,|\})/g;

/**
 * The channels are the page servers': a worker takes no `realtime` and publishes through its `redis`, and
 * `createWorker` refuses one. Whether the deployment's page servers already serve them — and with what `pubsub` — is
 * the author's, so each place is said and none written.
 */
export const workerRealtime: Migration = {
  id: 'workerRealtime',
  since: '0.39.29',
  scope: 'always',
  start:
    () =>
    ({ text }) => {
      if (!/\bcreateWorker\s*\(/.test(text)) {
        return Promise.resolve([]);
      }

      const places: MigrationPlace[] = workerCalls(text).flatMap(({ start, body }) =>
        [...body.matchAll(REALTIME)].map(match => ({
          line: lineOf(text, start + match.index),
          what: "createWorker takes no realtime: the page servers serve the channels (createServer, createPlatform, or engineOnWorker({ adapters, redis })), and the worker publishes through its redis — remove it, give the worker the page servers' redis, and route /_realtime to them"
        }))
      );

      return Promise.resolve(places);
    }
};
