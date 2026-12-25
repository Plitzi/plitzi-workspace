import { debounce } from './debounce';

import type { DebouncedFunction, DebounceOptions } from './debounce';

export function throttle<This, Args extends unknown[], Result>(
  func: (this: This, ...args: Args) => Result,
  wait = 0,
  options: DebounceOptions = {}
): DebouncedFunction<This, Args, Result> {
  const leading = options.leading ?? true;
  const trailing = options.trailing ?? true;

  return debounce(func, wait, { leading, trailing, maxWait: wait });
}
