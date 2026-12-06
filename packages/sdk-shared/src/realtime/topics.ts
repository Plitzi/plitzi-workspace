import { isRecord } from '../helpers/isRecord';

import type { ChannelDeclaration, ChannelDeclarations } from '../types/RealtimeTypes';

/** A topic, as a page may name one: letters, digits and `:_-.`, at most 128 characters. */
const TOPIC = /^[A-Za-z0-9:_.-]{1,128}$/;

/** What a `{name}` in a pattern stands for: one segment of a topic, never a `:`. */
const PARAMETER = '[A-Za-z0-9_.-]{1,64}';

export const isValidTopic = (topic: string): boolean => TOPIC.test(topic);

/**
 * Where a job of the space's functions says how it goes: `$job:<id>`. The platform's, never declared by a space — the
 * `$` no topic of a space may start with — and opened to whoever the job lets watch it.
 */
const JOB_TOPIC = /^\$job:([A-Za-z0-9:_.-]{1,128})$/;

export const jobTopic = (jobId: string): string => `$job:${jobId}`;

/** The job a topic is about, or `undefined` when it is not a job's. */
export const jobOfTopic = (topic: string): string | undefined => JOB_TOPIC.exec(topic)?.[1];

/** The type every message on a job's topic carries: the job as it is now (`FunctionJobView`). */
export const JOB_TYPE = 'job';

/** A pattern (`board:{id}`) as the expression every topic of it matches. */
const patternExpression = (pattern: string): RegExp =>
  new RegExp(
    `^${pattern
      .split(/(\{[A-Za-z0-9_]+\})/)
      .map(part => (/^\{[A-Za-z0-9_]+\}$/.test(part) ? PARAMETER : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
      .join('')}$`
  );

export type ChannelMatch = { pattern: string; declaration: ChannelDeclaration };

/**
 * The declaration a topic falls under — the first pattern that matches it — or `undefined` when none does.
 *
 * One function for the server that authorises a subscription, the linter that checks a page's topic and the client
 * that opens it, so the three cannot disagree about what `board:{id}` covers.
 */
export const matchChannel = (
  topic: string,
  declarations: ChannelDeclarations | undefined
): ChannelMatch | undefined => {
  if (!declarations || !isValidTopic(topic)) {
    return undefined;
  }

  const pattern = Object.keys(declarations).find(candidate => patternExpression(candidate).test(topic));

  return pattern === undefined ? undefined : { pattern, declaration: declarations[pattern] };
};

/** A pattern as a space declares one: a topic's characters, with `{name}` for each part a page fills in. */
const PATTERN = /^(?=.)[A-Za-z0-9:_.-]*(\{[A-Za-z0-9_]+\}[A-Za-z0-9:_.-]*)*$/;

const ACCESS_MODES = new Set(['public', 'session', 'role']);

/**
 * What is wrong with one channel of a space, each as a sentence that says how to write it — empty when nothing is.
 *
 * One check for every writer: authoring refuses the first, `lintSpace` reports them all for what the builder and an
 * agent write, and the server never has to guess what a malformed declaration meant. Read as `unknown`, because a
 * space from JSON or from an agent has no type to hold it.
 */
export const channelProblems = (pattern: string, declaration: unknown): string[] => {
  const problems: string[] = [];
  if (!PATTERN.test(pattern)) {
    problems.push('a pattern is letters, digits and `:_.-`, with `{name}` for the part a page fills in — `board:{id}`');
  }

  if (!isRecord(declaration)) {
    return [...problems, 'a channel is an object: `{ access: { mode: "public" } }`'];
  }

  const { access, publish, presence, grant, retain, maxMessageBytes, messagesPerSecond } = declaration;
  const mode = isRecord(access) ? access.mode : undefined;
  if (typeof mode !== 'string' || !ACCESS_MODES.has(mode)) {
    problems.push('`access` is { mode: "public" }, { mode: "session" } or { mode: "role", permissions: […] }');
  } else if (
    mode === 'role' &&
    !(
      isRecord(access) &&
      Array.isArray(access.permissions) &&
      access.permissions.every(entry => typeof entry === 'string')
    )
  ) {
    problems.push('`access: { mode: "role" }` names the permissions it needs: `permissions: ["boardEdit"]`');
  }

  if (publish !== undefined && publish !== 'clients' && publish !== 'server') {
    problems.push('`publish` is "clients" (pages send) or "server" (only a flow\'s realtime.publish)');
  }

  if (presence !== undefined && typeof presence !== 'boolean') {
    problems.push('`presence` is true or false');
  }

  if (grant !== undefined && typeof grant !== 'boolean') {
    problems.push('`grant` is true (a page needs a grant from `realtime.grant` to open a topic) or false');
  }

  if (retain !== undefined && typeof retain !== 'boolean') {
    problems.push('`retain` is true (the server keeps the latest message of each type for pages that join) or false');
  } else if (retain === true && publish !== 'server') {
    problems.push(
      '`retain: true` keeps what the server says, so only the server may speak: add `publish: "server"` — a page changes it through an action'
    );
  }

  for (const [name, value] of [
    ['maxMessageBytes', maxMessageBytes],
    ['messagesPerSecond', messagesPerSecond]
  ] as const) {
    if (value !== undefined && (typeof value !== 'number' || !Number.isInteger(value) || value <= 0)) {
      problems.push(`\`${name}\` is a whole number above zero`);
    }
  }

  return problems;
};

/** Channel limits, with the defaults a declaration leaves out. */
export const channelLimits = (
  declaration: ChannelDeclaration
): { maxMessageBytes: number; messagesPerSecond: number } => ({
  maxMessageBytes: declaration.maxMessageBytes ?? 4096,
  messagesPerSecond: declaration.messagesPerSecond ?? 30
});

/** The types a channel keeps for itself: a member's state, a member gone, a member arrived. */
export const PRESENCE_TYPE = '$presence';
export const LEAVE_TYPE = '$leave';
/** A member arrived: the others answer with their `$presence`, so the newcomer sees everyone at once. */
export const JOIN_TYPE = '$join';
/**
 * The code a page's socket is closed in when its space went under maintenance: never a drop to reconnect from — the
 * page loads its maintenance page (`reportSpaceMaintenance`). In the range a WebSocket leaves to applications.
 */
export const MAINTENANCE_CLOSE_CODE = 4503;
/**
 * What a page hears on a topic when the grant it opened it with is revoked (`realtime.revoke`): it is let go of the
 * topic, and hears nothing more on it until a new grant opens it again.
 */
export const REVOKED_TYPE = '$revoked';

/**
 * A page that watches its channels without taking part: what `plitzi page check` and `page shot` load pages with. It
 * hears every topic it may open, and says nothing on any — no arrival, no presence, nothing it publishes — so a check
 * of a live site is never a visitor walking into somebody's room. Anyone may set it; it silences only that page.
 */
export const OBSERVER_COOKIE_NAME = 'plitzi-observer';
