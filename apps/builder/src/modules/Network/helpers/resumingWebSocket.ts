import { CloseCode } from 'graphql-ws';

/** What a server that is restarting says, and graphql-ws opens the stream again after. */
const SERVICE_RESTART = 1012;

/**
 * The closes graphql-ws takes for the end, and are only a server in trouble: its own error while it opened the stream
 * (a store away for a moment), and a proxy's or the platform's (`1011`).
 */
const TROUBLE = new Set<number>([CloseCode.InternalServerError, 1011]);

/**
 * The browser's socket, a server in trouble said as one that restarts. Taken for the end, the builder went on with no
 * live edits until it was reloaded, and nothing said so; this way it opens again, waiting longer each time.
 */
export const resumingWebSocket = (Socket: typeof WebSocket = WebSocket): typeof WebSocket =>
  class extends Socket {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      let heard: ((event: CloseEvent) => void) | null = null;
      // Set on the socket itself: graphql-ws listens by its property alone.
      Object.defineProperty(this, 'onclose', {
        configurable: true,
        get: () => heard,
        set: (listener: ((event: CloseEvent) => void) | null) => {
          heard = listener;
        }
      });
      this.addEventListener('close', event => {
        heard?.(
          TROUBLE.has(event.code)
            ? new CloseEvent('close', { code: SERVICE_RESTART, reason: event.reason, wasClean: event.wasClean })
            : event
        );
      });
    }
  };
