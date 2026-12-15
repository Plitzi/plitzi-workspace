import { z } from 'zod';

/**
 * Where a tool reads and writes the space's documents: an environment — the draft, `main` — and, apart from it, a
 * branch of that environment. Two fields, as the builder says them: a branch is made from an environment (from `main`
 * today), never one of them. Every tool that works on the documents carries both — `defineTool` knows such a tool by
 * `environment` — and the host loads and saves what they name for the call (`server.ts`). A branch not open on the
 * space is refused, naming the open ones: never read as the draft.
 */
export const environment = z.string().optional().describe('"main" (default)');

export const branch = z
  .string()
  .optional()
  .describe('An open branch of it, by name (primer `branches`)');
