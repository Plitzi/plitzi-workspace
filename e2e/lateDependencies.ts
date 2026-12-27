// eslint-disable-next-line no-control-regex -- the escape character is what a colour starts with
const COLOURS = /\x1b\[[0-9;]*m/g;
const FOUND = /dependencies optimized: (.+)$/;
const RELOADED = /optimized dependencies changed\. reloading/;

/** Reads a Vite dev server's log, in whatever pieces it arrives, and tells of every dependency it found once it was
 *  serving: Vite pre-bundles it and reloads every open page, so it lands on whichever spec was running, not on the one
 *  that asked for it. */
export const lateDependencies = (tell: (found: string) => void): ((chunk: string) => void) => {
  let pending = '';
  let found = '';

  return chunk => {
    const lines = `${pending}${chunk}`.split('\n');
    pending = lines.pop() ?? '';

    for (const line of lines.map(raw => raw.replace(COLOURS, '').trimEnd())) {
      found = FOUND.exec(line)?.[1] ?? found;
      if (RELOADED.test(line)) {
        tell(found);
        found = '';
      }
    }
  };
};
