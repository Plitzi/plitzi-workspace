import type { CommentPerson } from './types';

/**
 * What a body names with `@`: the people it mentions, each once in the order it names them, and the words after `@`
 * that are nobody here.
 */
export type CommentMentions = { mentioned: CommentPerson[]; unmatched: string[] };

/** A name ends where a word does: `@ana,` and `@ana.` name ana, `@anabel` does not. */
const WORD = /[\p{L}\p{N}_-]/u;

/** A word after `@` that names nobody, read as far as a name could go: what a reply says was not mentioned. */
const HANDLE = /(?<![\p{L}\p{N}_.-])@([\p{L}\p{N}_.-]*[\p{L}\p{N}_-])/gu;

const endsAt = (body: string, end: number): boolean => end === body.length || !WORD.test(body.charAt(end));

const startsAt = (body: string, at: number): boolean => at === 0 || !/[\p{L}\p{N}_.-]/u.test(body.charAt(at - 1));

/**
 * The people a message names: `@name` of someone who can reach the space, matched without case — the longest name
 * first, so `@ana.maria` is never `@ana` — and never inside an address (`ana@example.com`). Read against the people
 * themselves, not a pattern, so a name holds whatever its account allows.
 */
export const mentionsIn = (body: string, people: readonly CommentPerson[]): CommentMentions => {
  const lower = body.toLowerCase();
  const byLength = [...people].filter(person => person.name).sort((a, b) => b.name.length - a.name.length);
  const taken: [number, number][] = [];
  const firstAt = new Map<number, { person: CommentPerson; at: number }>();
  for (const person of byLength) {
    const handle = `@${person.name.toLowerCase()}`;
    for (let at = lower.indexOf(handle); at !== -1; at = lower.indexOf(handle, at + 1)) {
      const end = at + handle.length;
      const inside = taken.some(([from, to]) => at < to && end > from);
      if (!inside && startsAt(body, at) && endsAt(body, end)) {
        taken.push([at, end]);
        const seen = firstAt.get(person.userId);
        if (!seen || at < seen.at) {
          firstAt.set(person.userId, { person, at });
        }
      }
    }
  }

  const unmatched = [...body.matchAll(HANDLE)]
    .filter(match => !taken.some(([from, to]) => match.index >= from && match.index < to))
    .map(match => `@${match[1]}`);

  const mentioned = [...firstAt.values()].sort((a, b) => a.at - b.at).map(({ person }) => person);

  return { mentioned, unmatched: [...new Set(unmatched)] };
};
