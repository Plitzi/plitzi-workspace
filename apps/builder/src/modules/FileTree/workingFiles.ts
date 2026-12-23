export type Files = Record<string, string>;

/** Files being edited: the saved copy they started from, as they are now, and which somebody else saved meanwhile. */
export type WorkingFiles = { from: Files; files: Files; clashes: string[] };

export const NO_WORK: WorkingFiles = { from: {}, files: {}, clashes: [] };

const namesIn = (...sets: Files[]): string[] => [...new Set(sets.flatMap(files => Object.keys(files)))].sort();

export const modifiedIn = ({ from, files }: Pick<WorkingFiles, 'from' | 'files'>): string[] =>
  namesIn(from, files).filter(file => files[file] !== from[file]);

const without = (files: Files, file: string): Files =>
  Object.fromEntries(Object.entries(files).filter(([name]) => name !== file));

/**
 * The work gone on from a newer saved copy: a file nobody here touched is the saved one, and one being edited stays as
 * it is — named among the clashes when somebody else saved another text for it. Replaced whole, a colleague's save
 * took the code being written off the screen.
 */
export const onSaved = (work: WorkingFiles, saved: Files): WorkingFiles => {
  if (work.from === saved) {
    return work;
  }

  const clashes: string[] = [];
  let files: Files = {};
  for (const file of namesIn(work.from, work.files, saved)) {
    const [mine, base, theirs] = [work.files, work.from, saved].map(each =>
      Object.hasOwn(each, file) ? each[file] : undefined
    );
    const kept = mine === base ? theirs : mine;
    if (kept !== undefined) {
      files = { ...files, [file]: kept };
    }

    if (mine !== base && mine !== theirs && (theirs !== base || work.clashes.includes(file))) {
      clashes.push(file);
    }
  }

  return { from: saved, files, clashes };
};

/** One file as somebody else saved it, what was written here over it given up. */
export const takingSaved = (work: WorkingFiles, file: string): WorkingFiles => ({
  ...work,
  files: Object.hasOwn(work.from, file) ? { ...work.files, [file]: work.from[file] } : without(work.files, file),
  clashes: work.clashes.filter(name => name !== file)
});
