import { isRecord } from '../helpers';

/**
 * Something a server says is worth changing, with what to change: a certificate that names an old address, a policy
 * that would stop a script. Never a failure — those are errors, each a line of its own. Said once however often it is
 * met; a project's server shows the list in its terminal and answers it at `/health` while developing, where
 * `plitzi doctor` reads it.
 */
export type ServerAdvice = {
  /** Stable, kebab-case: what a tool branches on. */
  code: string;
  message: string;
  /** Where it was last met: a script and its line, a page. */
  at?: string;
  /** What to change, in words an agent can follow: the command, or the option and its file. */
  fix: string;
  /** Where the change goes, relative to the project's root, when it is one file. */
  file?: string;
  /** How often it was met since the server started. */
  times: number;
  /** When it was last met (ISO). */
  lastAt: string;
};

const isServerAdvice = (value: unknown): value is ServerAdvice =>
  isRecord(value) &&
  typeof value.code === 'string' &&
  typeof value.message === 'string' &&
  typeof value.fix === 'string' &&
  (value.at === undefined || typeof value.at === 'string') &&
  (value.file === undefined || typeof value.file === 'string') &&
  typeof value.times === 'number' &&
  typeof value.lastAt === 'string';

/** The advice a server's `/health` answers with: none from one that is not developing, or older than this. */
export const adviceOfHealth = (health: unknown): ServerAdvice[] =>
  isRecord(health) && Array.isArray(health.advice) ? health.advice.filter(isServerAdvice) : [];
