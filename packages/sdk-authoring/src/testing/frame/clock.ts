import type { PageWindow } from '../e2e';

/**
 * The clock of the pages of a frame, held from an instant: the time a page reads starts there and goes on as time does,
 * and a journey moves it on (`tick`) with every timer due by then fired in its order. Kept from page to page: one that
 * loads again reads the time where the journey left it.
 */

interface Timer {
  due: number;
  every?: number;
  run: () => void;
  handle: number;
}

/**
 * How long, of a time moved on, the page is let answer each timer before the next: a flow an interval starts reads what
 * the one before it wrote. Past it the timers go on with no more than a turn between them — a second's interval moved a
 * day is 86,400 of them.
 */
const PATIENT_MS = 3000;
const ANSWER_MS = 5;

/** The least an interval waits: at none it would never let the time moved to come. */
const LEAST_MS = 1;

/** The page's next turn: what it queued runs, and nothing is waited for. */
const nextTurn = (): Promise<void> =>
  new Promise(resolve => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(undefined);
  });

export const createFrameClock = () => {
  let held: { from: number; since: number } | undefined;
  let moved = 0;
  let window: { view: PageWindow; timers: Map<number, Timer>; arm: (id: number, timer: Timer) => void } | undefined;
  const gone = (): number => (held ? performance.now() - held.since + moved : 0);
  const now = (): number => (held ? held.from + gone() : Date.now());

  const holdDate = (view: PageWindow): void => {
    const Real = view.Date;
    const Held = new Proxy(Real, {
      construct: (target, args, made) => {
        const date: unknown = Reflect.construct(target, args.length === 0 ? [now()] : args, made);

        return date instanceof Real ? date : new Real(now());
      },
      apply: () => new Real(now()).toString(),
      get: (target, key): unknown => (key === 'now' ? now : Reflect.get(target, key))
    });
    Object.defineProperty(Real.prototype, 'constructor', { value: Held, configurable: true, writable: true });
    Reflect.set(view, 'Date', Held);
    const browsers = view.performance.now.bind(view.performance);
    Object.defineProperty(view.performance, 'now', { value: () => browsers() + moved, configurable: true });
    const frame = view.requestAnimationFrame.bind(view);
    view.requestAnimationFrame = callback => frame(at => callback(at + moved));
  };

  const holdTimers = (view: PageWindow): void => {
    const timers = new Map<number, Timer>();
    const start = view.setTimeout.bind(view);
    const stop = view.clearTimeout.bind(view);
    // Apart from the browser's own ids, which a timer set before the clock was held may still have.
    let last = 1_000_000;

    const arm = (id: number, timer: Timer): void => {
      stop(timer.handle);
      timer.handle = start(() => fire(id, timer), Math.max(0, timer.due - gone()));
    };
    const fire = (id: number, timer: Timer): void => {
      if (timers.get(id) !== timer) {
        return;
      }

      if (timer.every === undefined) {
        timers.delete(id);
      } else {
        timer.due += timer.every;
        arm(id, timer);
      }

      timer.run();
    };
    const set =
      (repeats: boolean) =>
      (handler: TimerHandler, delay = 0, ...args: unknown[]): number => {
        const wait = Math.max(repeats ? LEAST_MS : 0, delay || 0);
        const id = (last += 1);
        const timer: Timer = {
          due: gone() + wait,
          ...(repeats ? { every: wait } : {}),
          run: () => {
            try {
              if (typeof handler === 'function') {
                Reflect.apply(handler, view, args);
              }
            } catch (error) {
              // The page's own failure, said where a browser says one of a timer's.
              view.reportError(error);
            }
          },
          handle: 0
        };
        timers.set(id, timer);
        arm(id, timer);

        return id;
      };
    const clear = (id?: number): void => {
      const timer = id === undefined ? undefined : timers.get(id);
      if (id === undefined || !timer) {
        stop(id);

        return;
      }

      stop(timer.handle);
      timers.delete(id);
    };
    Object.assign(view, {
      setTimeout: set(false),
      setInterval: set(true),
      clearTimeout: clear,
      clearInterval: clear
    });
    window = { view, timers, arm };
  };

  /** The clock held on a window just made, before any script of its page runs. */
  const hold = (view: PageWindow): void => {
    if (held && window?.view !== view) {
      holdDate(view);
      holdTimers(view);
    }
  };

  return {
    hold,
    install: ({ time }: { time: number }): Promise<void> => {
      held = { from: time, since: performance.now() };
      moved = 0;

      return Promise.resolve();
    },
    runFor: async (ms: number): Promise<void> => {
      const until = gone() + ms;
      const patient = Date.now() + PATIENT_MS;
      for (;;) {
        const next = [...(window?.timers ?? [])].reduce<[number, Timer] | undefined>(
          (first, each) => (each[1].due <= until && (!first || each[1].due < first[1].due) ? each : first),
          undefined
        );
        if (!next) {
          break;
        }

        const [id, timer] = next;
        moved += Math.max(0, timer.due - gone());
        if (timer.every === undefined) {
          window?.timers.delete(id);
        } else {
          timer.due += timer.every;
        }

        timer.run();
        await (Date.now() < patient ? new Promise(resolve => setTimeout(resolve, ANSWER_MS)) : nextTurn());
      }

      moved += Math.max(0, until - gone());
      window?.timers.forEach((timer, id) => window?.arm(id, timer));
    }
  };
};
