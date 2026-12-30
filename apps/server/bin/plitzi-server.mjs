#!/usr/bin/env node
// `plitzi-server`: a project's server run (`start`, `dev`, `build`, `author` — `src/launch.ts`), and a deployment's release steps:
// maintenance on and off, the schemas migrated (`src/operate.ts`).
import { createInterface } from 'node:readline/promises';

import { launch } from '../dist/launch.js';

const argv = process.argv.slice(2);

const operate = async () => {
  // Only for a release step: a server started by `launch` holds none of what these load.
  const { operate: run } = await import('../dist/operate.js');
  // A person at a terminal can be asked (`plitzi-server maintenance` with no action); a pipeline is told instead.
  const terminal = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : undefined;

  try {
    process.exitCode = await run(argv, {
      out: line => process.stdout.write(`${line}\n`),
      err: line => process.stderr.write(`${line}\n`),
      env: process.env,
      ...(terminal ? { ask: question => terminal.question(question) } : {})
    });
  } finally {
    terminal?.close();
  }
};

if (!(await launch(argv, new URL('../dist/env.js', import.meta.url).href))) {
  await operate();
}
