import module from 'node:module';

import { removedFolder } from './removedFolder';
import { managerAt, setProjectManager } from './scaffold/packageManager';

/**
 * What `plitzi` runs: V8's compile cache turned on, then the CLI. A run's agents start the CLI hundreds of times — a
 * command each — and parsing its bundle was most of a quick command's start; kept compiled on disk (the system's temp
 * folder, Node's default), a start is ~30% shorter.
 */
module.enableCompileCache();

const removed = removedFolder();
if (removed) {
  process.stderr.write(`${removed.text}\n`);
  process.exit(removed.code);
}

// Before the CLI is read: every command its messages name is said the way the project here installs (`managerAt`).
setProjectManager(managerAt(process.cwd()) ?? 'npm');

try {
  await import('./index');
} catch (error) {
  // Left to Node, an error of the CLI's own is printed under the whole line it was thrown from: a module's 80 KB.
  const stack = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`${stack.slice(0, 4000)}\n`);
  process.exitCode = 1;
}
