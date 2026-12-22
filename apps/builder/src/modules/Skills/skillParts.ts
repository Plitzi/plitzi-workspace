/**
 * What a skill says, in the parts an agent follows best: what to end up with, the steps, the rules, one good example and
 * what to check before it says it is done. In the file they are Markdown headings, so it is a skill like any other.
 */
export const SKILL_PARTS = ['goal', 'steps', 'rules', 'example', 'checks'] as const;

export type SkillPart = (typeof SKILL_PARTS)[number];

export type SkillParts = Record<SkillPart, string>;

const HEADINGS: Record<SkillPart, string> = {
  goal: 'Goal',
  steps: 'Steps',
  rules: 'Rules',
  example: 'Example',
  checks: 'Before you finish'
};

export const NO_PARTS: SkillParts = { goal: '', steps: '', rules: '', example: '', checks: '' };

type Line = { text: string; code: boolean };

/** The lines of a text, each knowing whether it is inside a fence: a `##` in an example's code is no heading. */
const linesOf = (text: string): Line[] => {
  let fence = '';
  // A carriage return is a line's end as Windows writes it, never part of what it says.
  return text
    .split('\r\n')
    .join('\n')
    .split('\n')
    .map(line => {
      const mark = /^\s*(```|~~~)/.exec(line)?.[1] ?? '';
      const code = fence !== '' || mark !== '';
      if (fence === '') {
        fence = mark;
      } else if (mark === fence) {
        fence = '';
      }

      return { text: line, code };
    });
};

/** A part's own headings, one level under the part's: left at its level, one would end the part. */
const nested = (text: string): string =>
  linesOf(text)
    .map(line => (line.code ? line.text : line.text.replace(/^#{1,2}(?=\s)/, '###')))
    .join('\n')
    .trim();

/** The parts as the skill's text. Steps alone need no heading: they are what the skill says. */
export const writeParts = (parts: SkillParts): string => {
  const filled = SKILL_PARTS.filter(part => parts[part].trim() !== '');

  return filled.length === 1 && filled[0] === 'steps'
    ? nested(parts.steps)
    : filled.map(part => `## ${HEADINGS[part]}\n\n${nested(parts[part])}`).join('\n\n');
};

/** A text in its parts, whatever it has: what is under none of their headings is taken for steps. */
export const partsFrom = (body: string): SkillParts => {
  const found: Record<SkillPart, string[]> = { goal: [], steps: [], rules: [], example: [], checks: [] };
  let part: SkillPart = 'steps';
  for (const { text, code } of linesOf(body)) {
    const heading = code ? undefined : /^##\s+(.+?)\s*$/.exec(text)?.[1].toLowerCase();
    const named = SKILL_PARTS.find(each => HEADINGS[each].toLowerCase() === heading);
    // Another heading of the same level starts something else, which no part of theirs holds.
    part = named ?? (heading === undefined ? part : 'steps');
    if (named === undefined) {
      found[part].push(text);
    }
  }

  return {
    goal: nested(found.goal.join('\n')),
    steps: nested(found.steps.join('\n')),
    rules: nested(found.rules.join('\n')),
    example: nested(found.example.join('\n')),
    checks: nested(found.checks.join('\n'))
  };
};

/** The parts of a text that is written in them, or nothing when saving it by parts would change what it says. */
export const readParts = (body: string): SkillParts | undefined => {
  const parts = partsFrom(body);
  const wordsOf = (text: string) => text.split('\r\n').join('\n').trim();

  return writeParts(parts) === wordsOf(body) ? parts : undefined;
};

/** What a template leaves for its writer to say: `[our currency]` — not a link, nor a box to tick. */
export const blanksIn = (...texts: string[]): string[] => [
  ...new Set(
    texts.flatMap(text =>
      linesOf(text)
        .filter(line => !line.code)
        .flatMap(line => [...line.text.matchAll(/\[([^[\]\n]{2,})\](?![[(:])/g)].map(match => match[0]))
    )
  )
];

const BLANKS_SHOWN = 4;

/** The first of them, and how many more: a skill from nothing has a dozen. */
export const someOf = (blanks: string[]): string =>
  blanks.length > BLANKS_SHOWN + 1
    ? `${blanks.slice(0, BLANKS_SHOWN).join(', ')} and ${String(blanks.length - BLANKS_SHOWN)} more`
    : blanks.join(', ');

/** How a part stands: `unfinished` still has something in brackets that only its writer knows. */
export type PartStanding = 'empty' | 'unfinished' | 'written';

export const standingOf = (text: string): PartStanding => {
  if (text.trim() === '') {
    return 'empty';
  }

  return blanksIn(text).length > 0 ? 'unfinished' : 'written';
};

export const PART_LABELS: Record<SkillPart, string> = HEADINGS;

export type SkillOutline = {
  /** Every part, and how it stands — none for a skill that is one text. */
  parts: { label: string; standing: PartStanding }[];
};

/** What a kept skill has and lacks, as its list says it. */
export const outlineOf = (body: string): SkillOutline => {
  const parts = readParts(body);

  return {
    parts: parts ? SKILL_PARTS.map(part => ({ label: PART_LABELS[part], standing: standingOf(parts[part]) })) : []
  };
};
