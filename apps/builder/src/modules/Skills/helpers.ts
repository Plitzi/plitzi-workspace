import {
  INSTRUCTIONS_LIMITS,
  instructionsProblems,
  NOTES_FILE,
  readSkillFile,
  skillFileOf,
  skillNameOf,
  writeSkillFile
} from '@plitzi/sdk-shared/instructions';

import type { SkillText } from '@plitzi/sdk-shared/instructions';

export type InstructionsFiles = Readonly<Record<string, string>>;

/** A skill as the editor holds it: its words, and its other files by their path inside it (`references/prices.md`). */
export type SkillDraft = SkillText & { references: Record<string, string> };

export const NEW_SKILL: SkillDraft = { name: '', description: '', body: '', references: {} };

/** Ideas to start from, each a whole skill to change: an empty form says little about what one is. */
export const STARTERS: { icon: string; label: string; skill: SkillText }[] = [
  {
    icon: 'fa-solid fa-pen-nib',
    label: 'Write in our voice',
    skill: {
      name: 'Our voice',
      description: 'Use it before you write or change any text of the site: titles, buttons, messages, emails.',
      body: '- Short sentences, and words our customers use.\n- Speak to one person: “you”, never “users”.\n- A button says what it does: “Book a table”, not “Submit”.\n- No exclamation marks, and no promises we cannot keep.'
    }
  },
  {
    icon: 'fa-solid fa-file-circle-plus',
    label: 'Add a page our way',
    skill: {
      name: 'Add a page',
      description: 'Use it when somebody asks for a new page.',
      body: '1. Use the main layout, so the page has our header and footer.\n2. Reuse the components the space already has before you make a new one.\n3. Use our colors and fonts from the variables, never new ones.\n4. Give the page a title and a description for search engines.\n5. Look at it on a phone width before you say it is done.'
    }
  },
  {
    icon: 'fa-solid fa-list-check',
    label: 'Check before publishing',
    skill: {
      name: 'Check before publishing',
      description: 'Use it before you say that a change is ready to publish.',
      body: '1. Read every page you changed and correct the spelling.\n2. Open every link and button you added.\n3. Check that images have a description and that the page works in dark mode.\n4. Say what you changed, page by page, and what is left to do.'
    }
  }
];

const folderOf = (name: string): string => `skills/${name}/`;

/** The files of one skill, or of none when it is new. */
export const skillPart =
  (...names: string[]) =>
  (file: string): boolean =>
    names.some(name => name !== '' && file.startsWith(folderOf(name)));

export const isNotes = (file: string): boolean => file === NOTES_FILE;

const partOf = (files: InstructionsFiles, isPart: (file: string) => boolean): string =>
  JSON.stringify(
    Object.entries(files)
      .filter(([file]) => isPart(file))
      .sort(([a], [b]) => a.localeCompare(b))
  );

/** Whether a part of the instructions — the notes, a skill — says the same in both. */
export const samePart = (a: InstructionsFiles, b: InstructionsFiles, isPart: (file: string) => boolean): boolean =>
  partOf(a, isPart) === partOf(b, isPart);

/** The skill kept under `name`, for the editor. */
export const draftOf = (files: InstructionsFiles, name: string): SkillDraft => {
  const reading = readSkillFile(files[skillFileOf(name)] ?? '');
  const folder = folderOf(name);

  return {
    ...(reading.ok ? reading.skill : { description: '', body: files[skillFileOf(name)] ?? '' }),
    name,
    references: Object.fromEntries(
      Object.entries(files)
        .filter(([file]) => file.startsWith(folder) && file !== skillFileOf(name))
        .map(([file, text]) => [file.slice(folder.length), text])
    )
  };
};

/** The instructions without a skill. */
export const withoutSkill = (files: InstructionsFiles, name: string): Record<string, string> =>
  Object.fromEntries(Object.entries(files).filter(([file]) => !skillPart(name)(file)));

/** The instructions with a skill as the editor holds it, in place of the one it `was` — renamed, its folder goes with it. */
export const withSkill = (files: InstructionsFiles, draft: SkillDraft, was: string): Record<string, string> => {
  const name = skillNameOf(draft.name);

  return {
    ...withoutSkill(files, was),
    [skillFileOf(name)]: writeSkillFile({ ...draft, name }, was === '' ? '' : files[skillFileOf(was)]),
    ...Object.fromEntries(Object.entries(draft.references).map(([file, text]) => [`${folderOf(name)}${file}`, text]))
  };
};

/** The instructions with these notes; emptied, they are no file at all. */
export const withNotes = (files: InstructionsFiles, notes: string): Record<string, string> => {
  const { [NOTES_FILE]: _before, ...rest } = files;

  return notes.trim() === '' ? rest : { ...rest, [NOTES_FILE]: notes };
};

/** A problem as the page says it: about the text, the skill or the file it is in — never by its path in the space. */
export const saidOf = ({ file, message }: { file: string; message: string }): string => {
  if (file === NOTES_FILE) {
    return `This text ${message}.`;
  }

  return file.endsWith('/SKILL.md') || !file.includes('/references/')
    ? `This skill ${message}.`
    : `The file ${file.slice(file.indexOf('/references/') + '/references/'.length)} ${message}.`;
};

/** What is wrong with a part of the instructions, in words — what the server would refuse, said before asking it. */
export const problemsIn = (files: InstructionsFiles, isPart: (file: string) => boolean): string[] =>
  instructionsProblems(files)
    .filter(({ file }) => isPart(file) || file === 'skills')
    .map(problem =>
      problem.file === 'skills'
        ? `This space already has ${String(INSTRUCTIONS_LIMITS.skills)} skills, the most there can be.`
        : saidOf(problem)
    );

/**
 * A `SKILL.md` a person brings from their computer, as a draft — and what of it is left out: a skill of a space is words,
 * with no tools, model or hooks of its own. A file that is no skill yet is the steps of one, waiting for the rest.
 */
export const importedSkill = (fileName: string, text: string): { draft: SkillDraft; leftOut: string[] } => {
  const reading = readSkillFile(text);
  const name = fileName.replace(/\.[^.]*$/, '');
  const named = name.toLowerCase() === 'skill' ? '' : skillNameOf(name);
  if (!reading.ok) {
    return { draft: { name: named, description: '', body: text.trim(), references: {} }, leftOut: [] };
  }

  return {
    draft: { ...reading.skill, name: reading.skill.name || named, references: {} },
    leftOut: reading.refusedKeys
  };
};
