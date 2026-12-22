import type { SkillText } from './types';

/** The keys a skill's frontmatter may hold: who it is. The rest give it tools, a model or hooks — and are refused. */
const KEPT_KEYS: readonly string[] = ['name', 'description', 'license', 'compatibility', 'version', 'metadata'];

export type SkillReading =
  | {
      ok: true;
      skill: SkillText;
      /** Keys that grant a skill something (`allowed-tools`, `hooks`): none is kept. */
      refusedKeys: string[];
      /** Its description is plain text a YAML reader takes for something else (`Use it: always`): it has to be quoted. */
      unquoted: boolean;
    }
  | { ok: false; error: string };

const FRONTMATTER = /^---\n([\s\S]*?)\n?---[\t ]*(?:\n|$)/;
const KEY = /^([A-Za-z][\w-]*):(?:$|[\t ](.*)$)/;
const BLOCK = /^([>|])[+-]?[\t ]*$/;

const unquote = (value: string): string | undefined => {
  if (value.startsWith("'")) {
    return value.length > 1 && value.endsWith("'") ? value.slice(1, -1).split("''").join("'") : undefined;
  }

  try {
    const read: unknown = JSON.parse(value);

    return typeof read === 'string' ? read : undefined;
  } catch {
    return undefined;
  }
};

/** The top-level keys of the frontmatter, each with the lines under it. */
const entriesOf = (yaml: string): { key: string; value: string; under: string[] }[] | undefined => {
  const entries: { key: string; value: string; under: string[] }[] = [];
  for (const line of yaml.split('\n')) {
    const last = entries.at(-1);
    if (line.trim() === '' || /^\s/.test(line)) {
      last?.under.push(line);
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    const match = KEY.exec(line);
    if (!match) {
      return undefined;
    }

    entries.push({ key: match[1], value: line.slice(match[1].length + 1).trim(), under: [] });
  }

  return entries;
};

/** A scalar's text: quoted, in a block (`>`, `|`), or plain, over one line or several. */
const textOf = ({ value, under }: { value: string; under: string[] }): { text: string; unquoted: boolean } => {
  const lines = under.map(line => line.trim());
  const block = BLOCK.exec(value);
  if (block) {
    return { text: lines.join(block[1] === '|' ? '\n' : ' ').trim(), unquoted: false };
  }

  if (/^["']/.test(value)) {
    const text = unquote(value);

    return text === undefined ? { text: value, unquoted: true } : { text, unquoted: false };
  }

  const text = [value, ...lines].join(' ').trim();

  return { text, unquoted: /:\s|:$|\s#/.test(text) || /^[[\]{}&*!|>%@`,?-]/.test(text) };
};

/**
 * A `SKILL.md` read: its name and description, from the frontmatter it starts with, and what it says. Read as people
 * write them — a description never quoted is still understood, and said (`unquoted`), since a client's own reader may
 * not take it.
 */
export const readSkillFile = (markdown: string): SkillReading => {
  const text = markdown
    .replace(/^\uFEFF/, '')
    .split('\r\n')
    .join('\n');
  const match = FRONTMATTER.exec(text);
  if (!match) {
    return {
      ok: false,
      error: 'does not start as a skill does: a line “---”, its name and description, and another “---”'
    };
  }

  const entries = entriesOf(match[1]);
  if (!entries) {
    return { ok: false, error: 'has a line between its “---” that is not “key: value”' };
  }

  const name = entries.find(({ key }) => key === 'name');
  const description = entries.find(({ key }) => key === 'description');
  const said = description ? textOf(description) : { text: '', unquoted: false };

  return {
    ok: true,
    skill: { name: name ? textOf(name).text : '', description: said.text, body: text.slice(match[0].length).trim() },
    refusedKeys: entries.map(({ key }) => key).filter(key => !KEPT_KEYS.includes(key)),
    unquoted: said.unquoted
  };
};

/** What a skill's frontmatter says besides its name and description, of what it may: its license, its version. */
const othersIn = (markdown: string): string[] => {
  const match = FRONTMATTER.exec(markdown.split('\r\n').join('\n'));

  return (match ? (entriesOf(match[1]) ?? []) : [])
    .filter(({ key }) => key !== 'name' && key !== 'description' && KEPT_KEYS.includes(key))
    .flatMap(({ key, value, under }) => [`${key}: ${value}`.trimEnd(), ...under.filter(line => line.trim() !== '')]);
};

/**
 * The skill written as its `SKILL.md`: the description quoted, or a colon in it would make another YAML of it. Written
 * over the file it `was`, whatever else that said of itself is kept — its license, never tools or hooks.
 */
export const writeSkillFile = ({ name, description, body }: SkillText, was = ''): string =>
  [
    '---',
    `name: ${name}`,
    `description: ${JSON.stringify(description.trim().replace(/\s+/g, ' '))}`,
    ...othersIn(was),
    '---',
    '',
    body.trim(),
    ''
  ].join('\n');
