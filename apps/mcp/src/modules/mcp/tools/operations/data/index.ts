import { z } from 'zod';

import { formatJson } from '@plitzi/sdk-shared/helpers/json';

import { patchJson } from './patchJson';
import { dataFileUri, dataUri, empty, fail } from '../../../helpers';
import { closedObject } from '../closed';

import type { OpResult, Space } from '../../../helpers';
import type { Env } from '../../../types';

export const upsertDataFileOp = z
  .object({
    type: z.literal('upsertDataFile'),
    path: z.string().describe('e.g. "products.json" — read as query "/data/<path>"'),
    content: z.string().describe('The whole file, as JSON text')
  })
  .describe('Write one file of the space’s data (JSON its server providers read), whole.');

const jsonStep = z.union([
  z.string(),
  z.number(),
  z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
]);

export const patchDataFileOp = z
  .object({
    type: z.literal('patchDataFile'),
    path: z.string(),
    changes: z
      .array(
        closedObject(
          'a change',
          {
            at: z
              .array(jsonStep)
              .describe(
                'Where: a field, a position in a list, or an item by its fields: ["posts", { "slug": "a" }, "title"]'
              ),
            set: z.unknown().optional().describe('Its new value, any JSON; a field that is not there is added'),
            append: z.unknown().optional().describe('An item added at the end of the list there'),
            remove: z.literal(true).optional()
          },
          'it takes at, and one of set, append, remove'
        )
      )
      .min(1)
      .describe('Made in order')
  })
  .describe('Change part of one file of the space’s data, without sending the rest of it.');

export const deleteDataFileOp = z
  .object({ type: z.literal('deleteDataFile'), path: z.string() })
  .describe('Remove one file of the space’s data.');

export type UpsertDataFile = z.infer<typeof upsertDataFileOp>;
export type PatchDataFile = z.infer<typeof patchDataFileOp>;
export type DeleteDataFile = z.infer<typeof deleteDataFileOp>;

const unavailable = (): OpResult =>
  fail(
    'not-allowed',
    'type',
    'This deployment keeps no space data',
    'Read the data through a connector or a server action instead'
  );

/**
 * The data is one store of files, saved whole: an op edits the draft's copy, and the batch saves the files it leaves —
 * checked by the platform then (each path, the weight), which answers by file. A file that is not JSON is refused here,
 * where it is written: it is what makes it data. One written in a single line is laid out: people read and edit it in
 * the builder, and its history says which lines changed.
 */
export const upsertDataFile = (space: Space, env: Env, op: UpsertDataFile): OpResult => {
  if (!space.data) {
    return unavailable();
  }

  try {
    JSON.parse(op.content);
  } catch (error) {
    return fail(
      'bad-value',
      'content',
      `"${op.path}" is not JSON: ${error instanceof Error ? error.message : String(error)}`,
      'Write the whole file as JSON text — an object or a list'
    );
  }

  const exists = Object.hasOwn(space.data.files, op.path);
  const content = op.content.trim().includes('\n') ? op.content : (formatJson(op.content) ?? op.content);
  space.data.files = { ...space.data.files, [op.path]: content };

  return {
    ...empty(),
    ...(exists ? { updated: 1 } : { created: 1 }),
    staleResources: [dataUri(env), dataFileUri(env, op.path)]
  };
};

/** The file the space does not have, with the ones it does. */
const missingFile = (files: Record<string, string>, env: Env, path: string): OpResult =>
  fail(
    'missing',
    'path',
    `The data has no file "${path}"`,
    `Read ${dataUri(env)} for the files it has`,
    Object.keys(files)
  );

/** Changes to a file as it is kept, all or none of them: an answer names the first that cannot be made. */
export const patchDataFile = (space: Space, env: Env, op: PatchDataFile): OpResult => {
  if (!space.data) {
    return unavailable();
  }

  if (!Object.hasOwn(space.data.files, op.path)) {
    return missingFile(space.data.files, env, op.path);
  }

  let value: unknown;
  const read = { inexact: false };
  try {
    value = JSON.parse(space.data.files[op.path], (_key, each: unknown) => {
      read.inexact ||= typeof each === 'number' && Number.isInteger(each) && !Number.isSafeInteger(each);

      return each;
    });
  } catch {
    return fail(
      'bad-value',
      'path',
      `"${op.path}" is kept as text that is not JSON`,
      'Write it whole with upsertDataFile'
    );
  }

  if (read.inexact) {
    return fail(
      'bad-value',
      'path',
      `"${op.path}" holds a number too long to be written again as it is (over 15 digits)`,
      'Write the file whole with upsertDataFile, with that number as text'
    );
  }

  for (const [index, change] of op.changes.entries()) {
    const made = patchJson(value, change);
    if (!made.ok) {
      return fail(
        'bad-value',
        `changes.${String(index)}`,
        `"${op.path}": ${made.problem}`,
        `Read ${dataFileUri(env, op.path)} for what it holds`,
        made.available
      );
    }

    value = made.value;
  }

  const text = JSON.stringify(value);
  space.data.files = { ...space.data.files, [op.path]: formatJson(text) ?? text };

  return { ...empty(), updated: 1, staleResources: [dataUri(env), dataFileUri(env, op.path)] };
};

export const deleteDataFile = (space: Space, env: Env, op: DeleteDataFile): OpResult => {
  if (!space.data) {
    return unavailable();
  }

  if (!Object.hasOwn(space.data.files, op.path)) {
    return missingFile(space.data.files, env, op.path);
  }

  const { [op.path]: _removed, ...files } = space.data.files;
  space.data.files = files;

  return { ...empty(), deleted: 1, staleResources: [dataUri(env), dataFileUri(env, op.path)] };
};

export const dataOps = {
  upsertDataFile: upsertDataFileOp,
  patchDataFile: patchDataFileOp,
  deleteDataFile: deleteDataFileOp
};
