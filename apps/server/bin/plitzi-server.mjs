#!/usr/bin/env node
// `plitzi-server`: a deployment's release steps — maintenance on and off, the schemas migrated (`src/operate.ts`).
import { createInterface } from 'node:readline/promises';

import { operate } from '../dist/operate.js';

// A person at a terminal can be asked (`plitzi-server maintenance` with no action); a pipeline is told instead.
const terminal = process.stdin.isTTY ? createInterface({ input: process.stdin, output: process.stdout }) : undefined;

try {
  process.exitCode = await operate(process.argv.slice(2), {
    out: line => process.stdout.write(`${line}\n`),
    err: line => process.stderr.write(`${line}\n`),
    env: process.env,
    ...(terminal ? { ask: question => terminal.question(question) } : {})
  });
} finally {
  terminal?.close();
}
