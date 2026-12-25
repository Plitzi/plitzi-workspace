import type { AnsweredRoute } from '../answerAction';
import type { PageWindow } from '../e2e';
import type { SettlingEvent, SettlingRequest } from '../settle';

/**
 * What the pages of a frame ask the server: told as a browser driver tells it, so a journey waits for the answers, and
 * answered in the server's place where a journey says so (`answers`).
 */

type Listener = (request: SettlingRequest) => void;

type Route = { pattern: RegExp; handler: (route: AnsweredRoute) => Promise<void> };

/** An address pattern as Playwright writes one: `**` anything, `*` anything but a slash. */
const patternOf = (glob: string): RegExp =>
  new RegExp(
    `^${glob
      .split(/(\*\*|\*)/)
      .map(part =>
        part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[.+?^${}()|[\]\\]/g, String.raw`\$&`)
      )
      .join('')}$`
  );

const requestOf = (url: string, type: string, headers: Record<string, string> = {}): SettlingRequest => ({
  url: () => url,
  resourceType: () => type,
  headers: () => headers
});

export const createFrameNetwork = () => {
  const listeners = new Map<SettlingEvent, Set<Listener>>();
  const routes: Route[] = [];
  const tell = (event: SettlingEvent, request: SettlingRequest): void =>
    listeners.get(event)?.forEach(listener => listener(request));

  /** The answer a journey gives in the server's place, or none: the last said first, as Playwright asks them. */
  const answeredHere = async (view: PageWindow, asked: Request): Promise<Response | undefined> => {
    const matching = routes.filter(({ pattern }) => pattern.test(asked.url)).reverse();
    if (matching.length === 0) {
      return undefined;
    }

    const body = await asked.clone().text();
    for (const { handler } of matching) {
      let answer: Response | undefined;
      await handler({
        request: () => ({
          method: () => asked.method,
          postData: () => body || null,
          headers: () => Object.fromEntries(asked.headers)
        }),
        fulfill: ({ status = 200, contentType, body: text }) => {
          answer = new view.Response(text, { status, headers: contentType ? { 'content-type': contentType } : {} });

          return Promise.resolve();
        },
        fallback: () => Promise.resolve()
      });
      if (answer) {
        return answer;
      }
    }

    return undefined;
  };

  const watchFetch = (view: PageWindow): void => {
    const browsers = view.fetch.bind(view);
    view.fetch = async (input, init) => {
      const asked = new view.Request(input, init);
      const request = requestOf(asked.url, 'fetch', Object.fromEntries(asked.headers));
      tell('request', request);
      try {
        const response = (await answeredHere(view, asked)) ?? (await browsers(asked));
        // Finished once its body is in, as a driver tells it: the page draws what it reads of it, not its headers.
        void response
          .clone()
          .arrayBuffer()
          .then(
            () => tell('requestfinished', request),
            () => tell('requestfailed', request)
          );

        return response;
      } catch (error) {
        tell('requestfailed', request);
        throw error;
      }
    };
  };

  const watchXhr = (view: PageWindow): void => {
    const { prototype } = view.XMLHttpRequest;
    const open: unknown = Reflect.get(prototype, 'open');
    const send: unknown = Reflect.get(prototype, 'send');
    if (typeof open !== 'function' || typeof send !== 'function') {
      return;
    }

    const asked = new WeakMap<XMLHttpRequest, string>();
    Object.assign(prototype, {
      open(this: XMLHttpRequest, ...args: [string, string | URL, ...unknown[]]) {
        asked.set(this, new URL(args[1], view.location.href).href);
        Reflect.apply(open, this, args);
      },
      send(this: XMLHttpRequest, body?: unknown) {
        const request = requestOf(asked.get(this) ?? '', 'xhr');
        tell('request', request);
        this.addEventListener('loadend', () => tell('requestfinished', request), { once: true });
        Reflect.apply(send, this, [body]);
      }
    });
  };

  return {
    on: (event: SettlingEvent, listener: Listener): void => {
      listeners.set(event, (listeners.get(event) ?? new Set()).add(listener));
    },
    off: (event: SettlingEvent, listener: Listener): void => {
      listeners.get(event)?.delete(listener);
    },
    route: (url: string, handler: Route['handler']): Promise<void> => {
      routes.push({ pattern: patternOf(url), handler });

      return Promise.resolve();
    },
    /** What the page of a window just made asks, from its first script on — and the page itself, until it has loaded. */
    watch: (view: PageWindow): void => {
      watchFetch(view);
      watchXhr(view);
      const page = requestOf(view.location.href, 'document');
      tell('request', page);
      view.addEventListener('load', () => tell('requestfinished', page), { once: true });
    }
  };
};
