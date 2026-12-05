#!/usr/bin/env node
// `plitzi-server`: a deployment's release steps — maintenance on and off, the schemas migrated (`src/operate.ts`).
import { operate } from '../dist/operate.js';

process.exitCode = await operate(process.argv.slice(2), {
  out: line => process.stdout.write(`${line}\n`),
  err: line => process.stderr.write(`${line}\n`),
  env: process.env
});
