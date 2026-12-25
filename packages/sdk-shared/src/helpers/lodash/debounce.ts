export type DebounceOptions = {
  leading?: boolean;
  trailing?: boolean;
  maxWait?: number;
};

export type DebouncedFunction<This, Args extends unknown[], Result> = {
  (this: This, ...args: Args): Result | undefined;
  cancel: () => void;
  flush: () => Result | undefined;
  pending: () => boolean;
};

export function debounce<This, Args extends unknown[], Result>(
  func: (this: This, ...args: Args) => Result,
  wait = 0,
  options: DebounceOptions = {}
): DebouncedFunction<This, Args, Result> {
  let lastCall: { self: This; args: Args } | undefined;
  let result: Result | undefined;

  let timerId: ReturnType<typeof setTimeout> | undefined;
  let lastCallTime: number | undefined;
  let lastInvokeTime = 0;

  const leading = options.leading ?? false;
  const trailing = options.trailing ?? true;
  const maxWait = options.maxWait;

  const now = () => Date.now();

  function invoke(time: number) {
    if (!lastCall) {
      return result;
    }

    lastInvokeTime = time;
    const { self, args } = lastCall;
    lastCall = undefined;
    result = func.apply(self, args);

    return result;
  }

  function startTimer(pendingWait: number) {
    timerId = setTimeout(timerExpired, pendingWait);
  }

  function remainingWait(time: number) {
    const timeSinceLastCall = time - (lastCallTime ?? 0);
    const timeSinceLastInvoke = time - lastInvokeTime;
    const timeWaiting = wait - timeSinceLastCall;

    return maxWait !== undefined ? Math.min(timeWaiting, maxWait - timeSinceLastInvoke) : timeWaiting;
  }

  function shouldInvoke(time: number) {
    if (lastCallTime === undefined) {
      return true;
    }

    const timeSinceLastCall = time - lastCallTime;
    const timeSinceLastInvoke = time - lastInvokeTime;

    return (
      timeSinceLastCall >= wait || timeSinceLastCall < 0 || (maxWait !== undefined && timeSinceLastInvoke >= maxWait)
    );
  }

  function timerExpired() {
    const time = now();
    if (shouldInvoke(time)) {
      return trailingEdge(time);
    }

    startTimer(remainingWait(time));
  }

  function leadingEdge(time: number) {
    lastInvokeTime = time;
    startTimer(wait);

    return leading ? invoke(time) : result;
  }

  function trailingEdge(time: number) {
    timerId = undefined;

    if (trailing && lastCall) {
      return invoke(time);
    }

    lastCall = undefined;

    return result;
  }

  function debounced(this: This, ...args: Args): Result | undefined {
    const time = now();
    const isInvoking = shouldInvoke(time);

    lastCall = { self: this, args };
    lastCallTime = time;

    if (isInvoking) {
      if (!timerId) {
        return leadingEdge(time);
      }

      if (maxWait !== undefined) {
        clearTimeout(timerId);
        startTimer(wait);

        return invoke(time);
      }
    }

    if (!timerId) {
      startTimer(wait);
    }

    return result;
  }

  debounced.cancel = () => {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }

    lastInvokeTime = 0;
    lastCall = lastCallTime = timerId = undefined;
  };

  debounced.flush = () => {
    return timerId === undefined ? result : trailingEdge(now());
  };

  debounced.pending = () => timerId !== undefined;

  return debounced;
}
