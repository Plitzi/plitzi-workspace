import { z } from 'zod';

/**
 * Where a tool reads and writes the space's documents: the draft, or an open branch. The one field every tool that
 * works on the documents carries — `defineTool` knows such a tool by it, and the host loads and saves that environment
 * for the call (`server.ts`). A branch not open on the space is refused, naming the open ones: never read as the draft.
 */
export const environment = z
  .string()
  .optional()
  .describe('"main" (default) or "branch:<name>", an open branch the primer lists; each call names it');
