import { readSkillFile } from './skillFile';
import { secretIn } from '../source';

import type { InstructionsProblem, SpaceSkill } from './types';

/** What always holds in the space: every agent reads it as it starts. */
export const NOTES_FILE = 'AGENTS.md';

/** What each may weigh. The notes are the ones that cost: every conversation starts by reading them. */
export const INSTRUCTIONS_LIMITS = {
  notesBytes: 8 * 1024,
  fileBytes: 32 * 1024,
  skills: 30,
  totalBytes: 512 * 1024,
  /** The longest name: with `space-` before it, within the 64 a client takes. */
  name: 58,
  description: 1024
} as const;

/** What the space's skills are called where they sit beside Plitzi's own, so none passes for one of those. */
const SERVED_PREFIX = 'space-';

/** The name a skill of the space goes by wherever an agent finds it. */
export const servedSkillName = (name: string): string => `${SERVED_PREFIX}${name}`;

const NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKILL_PATH = /^skills\/([^/]+)\/(SKILL\.md|references\/[A-Za-z0-9][A-Za-z0-9._-]*\.md)$/;

const encoder = new TextEncoder();

/** What a text weighs, in bytes. */
export const instructionsBytes = (text: string): number => encoder.encode(text).length;

const kb = (bytes: number): string => `${String(Math.ceil(bytes / 1024))} KB`;

/** Where a skill's `SKILL.md` is kept. */
export const skillFileOf = (name: string): string => `skills/${name}/SKILL.md`;

/** What is wrong with a skill's name — or nothing. */
export const skillNameProblem = (name: string): string | undefined => {
  if (name === '') {
    return 'needs a name';
  }

  if (!NAME.test(name)) {
    return `“${name}” is not a skill's name: small letters, digits and single dashes, such as “publish-a-post”`;
  }

  return name.length > INSTRUCTIONS_LIMITS.name
    ? `its name is longer than ${String(INSTRUCTIONS_LIMITS.name)} characters`
    : undefined;
};

/** A name made of what a person typed: “Publish a post” is `publish-a-post`. */
export const skillNameOf = (typed: string): string =>
  typed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, INSTRUCTIONS_LIMITS.name)
    .replace(/-+$/, '');

/**
 * What in a file would run something, or read a file, on the computer of whoever's agent loads it. Claude Code runs a
 * command written `!`command`` — or a fence opened ```! — before the agent reads a word, and takes in a file named
 * with an @: words of a space do neither.
 */
const runsSomething = (text: string): string | undefined => {
  if (/(?:^|\s)!`[^`\n]+`/m.test(text) || /^\s*(?:```|~~~)!/m.test(text)) {
    return 'has a command an agent runs as it reads it (!`…`): say the command in words, and the agent asks first';
  }

  return /(?:^|\s)@(?:~\/|\.\.\/|\/(?:Users|home|root|etc|var|private|tmp)\/)/m.test(text)
    ? 'takes in a file from outside the project (@~/…): write what it says here'
    : undefined;
};

const skillProblems = (folder: string, text: string): string[] => {
  const reading = readSkillFile(text);
  if (!reading.ok) {
    return [reading.error];
  }

  const { skill, refusedKeys, unquoted } = reading;
  const name = skillNameProblem(skill.name);

  return [
    ...(name ? [name] : []),
    ...(!name && skill.name !== folder
      ? [`is called “${skill.name}” in a folder called “${folder}”: they are the same name`]
      : []),
    ...(skill.description === '' ? ['needs a description: when an agent should use it'] : []),
    ...(skill.description.length > INSTRUCTIONS_LIMITS.description
      ? [`its description is longer than ${String(INSTRUCTIONS_LIMITS.description)} characters`]
      : []),
    ...(unquoted
      ? ['its description needs quotes around it: it has a colon or a sign that means something there']
      : []),
    ...(skill.body === '' ? ['says nothing yet: write what the agent does'] : []),
    ...(refusedKeys.length > 0
      ? [`asks for more than words (${refusedKeys.join(', ')}): a space's skill is given no tools, model or hooks`]
      : [])
  ];
};

/**
 * Everything wrong with a space's instructions, by file, so one round fixes it all. These words steer an agent that works
 * with somebody else's permissions, on their computer: they are Markdown alone, with nothing in them that runs, grants
 * or gives a key away.
 */
export const instructionsProblems = (files: Readonly<Record<string, string>>): InstructionsProblem[] => {
  const problems: InstructionsProblem[] = [];
  const say = (file: string, message: string) => problems.push({ file, message });
  const folders = new Set<string>();
  Object.entries(files).forEach(([file, text]) => {
    const skill = SKILL_PATH.exec(file);
    if (file !== NOTES_FILE && !skill) {
      say(file, `is none of them: ${NOTES_FILE}, skills/<name>/SKILL.md or skills/<name>/references/<file>.md`);

      return;
    }

    const bytes = instructionsBytes(text);
    if (file === NOTES_FILE && bytes > INSTRUCTIONS_LIMITS.notesBytes) {
      say(
        file,
        `is ${kb(bytes)}, over the ${kb(INSTRUCTIONS_LIMITS.notesBytes)} every conversation reads as it starts: move what is one task's to a skill`
      );
    } else if (bytes > INSTRUCTIONS_LIMITS.fileBytes) {
      say(
        file,
        `is ${kb(bytes)}, over the ${kb(INSTRUCTIONS_LIMITS.fileBytes)} a file may weigh: split it in references`
      );
    }

    const secret = secretIn(text);
    if (secret) {
      say(file, `holds what looks like ${secret}: a key goes in a credential, never in what agents read`);
    }

    const runs = runsSomething(text);
    if (runs) {
      say(file, runs);
    }

    if (skill) {
      folders.add(skill[1]);
      if (skill[2] === 'SKILL.md') {
        skillProblems(skill[1], text).forEach(message => say(file, message));
      }
    }
  });

  folders.forEach(folder => {
    if (!Object.hasOwn(files, skillFileOf(folder))) {
      say(skillFileOf(folder), 'is missing: a skill is its SKILL.md, and what that sends an agent to');
    }
  });

  if (folders.size > INSTRUCTIONS_LIMITS.skills) {
    say('skills', `are ${String(folders.size)}, over the ${String(INSTRUCTIONS_LIMITS.skills)} an agent chooses among`);
  }

  const total = Object.values(files).reduce((sum, text) => sum + instructionsBytes(text), 0);
  if (total > INSTRUCTIONS_LIMITS.totalBytes) {
    say(NOTES_FILE, `and the skills are ${kb(total)} together, over ${kb(INSTRUCTIONS_LIMITS.totalBytes)}`);
  }

  return problems;
};

/** The space's skills, by name: those that read as one. */
export const skillsOf = (files: Readonly<Record<string, string>>): SpaceSkill[] =>
  Object.keys(files)
    .sort()
    .flatMap((file): SpaceSkill[] => {
      const match = SKILL_PATH.exec(file);
      if (!match || match[2] !== 'SKILL.md') {
        return [];
      }

      const reading = readSkillFile(files[file]);
      const folder = `skills/${match[1]}/`;

      return reading.ok
        ? [
            {
              ...reading.skill,
              file,
              references: Object.keys(files)
                .filter(other => other.startsWith(folder) && other !== file)
                .map(other => other.slice(folder.length))
                .sort()
            }
          ]
        : [];
    });

const renamed = (text: string, from: string, to: string): string =>
  text.replace(
    new RegExp(`^(---\\r?\\n(?:[^\\n]*\\n)*?name:[\\t ]*["']?)${from}(["']?[\\t ]*\\r?)$`, 'm'),
    `$1${to}$2`
  );

/**
 * The space's skills as the folder of a set of skills — the MCP's, a project's `.claude/skills` — holds them: each under
 * a name that says it is the space's (`space-tone/SKILL.md`), so none stands in for one of Plitzi's.
 */
export const servedSkills = (files: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(files).flatMap(([file, text]): [string, string][] => {
      const match = SKILL_PATH.exec(file);
      if (!match) {
        return [];
      }

      const [, folder, inside] = match;
      const name = servedSkillName(folder);

      return [[`${name}/${inside}`, inside === 'SKILL.md' ? renamed(text, folder, name) : text]];
    })
  );

/** What {@link servedSkills} wrote, as the space keeps it: a folder that is not the space's is left out. */
export const savedSkills = (served: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(served).flatMap(([path, text]): [string, string][] => {
      const [name, ...rest] = path.split('/');
      if (!name.startsWith(SERVED_PREFIX)) {
        return [];
      }

      const folder = name.slice(SERVED_PREFIX.length);
      const inside = rest.join('/');

      return [[`skills/${folder}/${inside}`, inside === 'SKILL.md' ? renamed(text, name, folder) : text]];
    })
  );
