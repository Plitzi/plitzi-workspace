import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

import { authorSpace, refusalOf } from '@plitzi/sdk-authoring';

import { projectFormatter } from '../commands/project/projectFormatter';
import { loadProjectSpace } from '../commands/project/projectSpace';
import { formatLikeBefore } from '../fix/format';
import { applyChanges, pruneImports } from '../fix/sourceEdits';

import type { LintFinding } from './types';
import type { TextChange } from '../fix/sourceEdits';
import type TypeScript from 'typescript';

const run = promisify(execFile);

/** A file's text before the fixes and after them. */
export interface FixedFile {
  file: string;
  before: string;
  after: string;
}

/** What `--fix` wrote, and what it left for the author with the reason. */
export interface FixOutcome {
  written: FixedFile[];
  refused: { file: string; why: string }[];
}

/** Where a suggestion or a warning was written, and the other places it names: lines a fix moves, nothing it says. */
const PLACES: ReadonlySet<string> = new Set(['at', 'elsewhere']);

/** The same value whatever order its keys were written in, without where each suggestion was written (lines move). */
const stable = (value: unknown, key = ''): unknown => {
  if (Array.isArray(value)) {
    return value.map(each => stable(each));
  }

  if (value === null || typeof value !== 'object') {
    return value;
  }

  const placed = key === 'suggestions' || key === 'warnings';

  return Object.fromEntries(
    Object.entries(value)
      .filter(([name]) => !(placed && PLACES.has(name)))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([name, each]) => [name, stable(each, placed ? key : name)])
  );
};

/**
 * What the space authors to, as one digest: its documents, what authoring suggests and warns of — all of it but the line
 * each suggestion was written at. Two sources that digest alike author the same space.
 */
export const documentsDigest = async (root: string): Promise<{ digest: string } | { problem: string }> => {
  const loaded = await loadProjectSpace(root);
  if ('problem' in loaded) {
    return loaded;
  }

  try {
    const authored = authorSpace(loaded.space, loaded.authoring);

    return {
      digest: createHash('sha256')
        .update(JSON.stringify(stable(authored)))
        .digest('hex')
    };
  } catch (error) {
    return { problem: refusalOf(error).message.split('\n')[0] };
  }
};

/** The digest, read in a process of its own: an edited module is imported fresh, never from this one's cache. */
const digestAfresh = async (root: string): Promise<{ digest: string } | { problem: string }> => {
  try {
    const { stdout } = await run(process.execPath, [process.argv[1], 'space', 'lint', '--documents-digest'], {
      cwd: root,
      maxBuffer: 1024 * 1024
    });
    const parsed: unknown = JSON.parse(stdout.trim());
    if (typeof parsed === 'object' && parsed !== null) {
      if ('digest' in parsed && typeof parsed.digest === 'string') {
        return { digest: parsed.digest };
      }

      if ('problem' in parsed && typeof parsed.problem === 'string') {
        return { problem: parsed.problem };
      }
    }

    return { problem: 'the space did not answer with its digest' };
  } catch (error) {
    return { problem: error instanceof Error ? error.message.split('\n')[0] : String(error) };
  }
};

/** A file's fixes for one pass: their changes, and the imports they may leave unread. */
interface FilePass {
  changes: TextChange[];
  orphans: Set<string>;
}

/** Each file's fixes that do not overlap one another, in the order found: the rest wait for the next pass. */
export const changesByFile = (findings: readonly LintFinding[]): Map<string, FilePass> => {
  const byFile = new Map<string, FilePass>();
  for (const each of findings) {
    if (!each.fix || each.file === undefined) {
      continue;
    }

    const taken = byFile.get(each.file) ?? { changes: [], orphans: new Set<string>() };
    const overlaps = each.fix.changes.some(change =>
      taken.changes.some(other => change.start < other.end && other.start < change.end)
    );
    if (!overlaps) {
      taken.changes.push(...each.fix.changes);
      each.fix.orphans?.forEach(name => taken.orphans.add(name));
      byFile.set(each.file, taken);
    }
  }

  return byFile;
};

/** A file's text with a pass's fixes written, its unread imports taken out — or nothing when the changes overlap. */
export const passText = (ts: typeof TypeScript, file: string, text: string, pass: FilePass): string | undefined => {
  const changed = applyChanges(text, pass.changes);

  return changed === undefined || pass.orphans.size === 0
    ? changed
    : pruneImports(ts, file, changed, [...pass.orphans]);
};

/** How many passes a file is given: a fix may make another possible (a fold inside a shape unwrapped), never more. */
const PASSES = 4;

/**
 * Every fix the source rules found, written: pass after pass while a pass writes anything, formatted as the project
 * formats — then held to the one guarantee a fix gives, that the space authors to the same documents. Unless the digest
 * read afresh is the one read before, every file goes back to what it was, and each file is tried on its own: what
 * authors the same is kept, and what does not is said, never written.
 */
export const fixSource = async (
  ts: typeof TypeScript,
  root: string,
  lintAgain: () => Promise<readonly LintFinding[]>,
  findings: readonly LintFinding[]
): Promise<FixOutcome> => {
  const before = await digestAfresh(root);
  if ('problem' in before) {
    return { written: [], refused: [{ file: '-', why: `the space does not author as it is: ${before.problem}` }] };
  }

  const format = await projectFormatter(root);
  const originals = new Map<string, string>();
  const restore = async (files: Iterable<string>): Promise<void> => {
    await Promise.all(
      [...files].map(async file => {
        const text = originals.get(file);
        if (text !== undefined) {
          await fs.writeFile(path.join(root, file), text);
        }
      })
    );
  };

  const pass = async (current: readonly LintFinding[], only?: string): Promise<boolean> => {
    const byFile = changesByFile(current.filter(each => only === undefined || each.file === only));
    for (const [file, filePass] of byFile) {
      const absolute = path.join(root, file);
      const text = await fs.readFile(absolute, 'utf-8');
      if (!originals.has(file)) {
        originals.set(file, text);
      }

      const changed = passText(ts, absolute, text, filePass);
      if (changed !== undefined) {
        await fs.writeFile(absolute, await formatLikeBefore(format, file, text, changed));
      }
    }

    return byFile.size > 0;
  };

  const passes = async (only?: string): Promise<void> => {
    let current = findings;
    for (let count = 0; count < PASSES && (await pass(current, only)); count += 1) {
      current = await lintAgain();
    }
  };

  await passes();
  const after = await digestAfresh(root);
  const files = [...originals.keys()];
  if (!('problem' in after) && after.digest === before.digest) {
    return { written: await fixedFiles(root, files, originals), refused: [] };
  }

  await restore(files);
  originals.clear();
  const refused: FixOutcome['refused'] = [];
  const kept: string[] = [];
  for (const file of files) {
    await passes(file);
    const alone = await digestAfresh(root);
    if (!('problem' in alone) && alone.digest === before.digest) {
      kept.push(file);
      continue;
    }

    await restore([file]);
    originals.delete(file);
    refused.push({
      file,
      why:
        'problem' in alone
          ? `with its fixes the space no longer authors: ${alone.problem}`
          : 'with its fixes the space authors to different documents — nothing of it was written'
    });
  }

  return { written: await fixedFiles(root, kept, originals), refused };
};

const fixedFiles = async (
  root: string,
  files: readonly string[],
  originals: ReadonlyMap<string, string>
): Promise<FixedFile[]> =>
  Promise.all(
    files.map(async file => ({
      file,
      before: originals.get(file) ?? '',
      after: await fs.readFile(path.join(root, file), 'utf-8')
    }))
  );
