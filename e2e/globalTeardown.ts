import { LAUNCHER_PORT } from './launchConfig';
import { selectedTargets } from './targets';

/** Fails a run in which a Vite dev server found a dependency late, passing or not: that reload is a spec failing now and
 *  then, on a busy machine more than on an idle one, and never the spec that caused it. */
export default async (): Promise<void> => {
  if (!selectedTargets().length) {
    return;
  }

  const answer = await fetch(`http://127.0.0.1:${String(LAUNCHER_PORT)}`);
  const late = (await answer.json()) as string[];
  if (late.length > 0) {
    throw new Error(
      `A dev server found dependencies once it was serving, and reloaded every page open:\n  ${late.join('\n  ')}\n` +
        "Name the file that imports them in `optimizeDeps.entries` of that server's vite.config.ts, so it bundles them before it listens."
    );
  }
};
