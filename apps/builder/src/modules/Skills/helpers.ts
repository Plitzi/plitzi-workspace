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
