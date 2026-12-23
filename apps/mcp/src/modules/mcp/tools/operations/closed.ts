import { z } from 'zod';

import { closest } from '@plitzi/sdk-authoring';

/**
 * Objects of the write vocabulary that refuse a field they do not have. One left out of a schema used to be dropped as
 * the batch was read — `prop` for `props` applied nothing and answered success, the one mistake an agent cannot see.
 * Refused instead, with the field meant and where every field is listed.
 */

/** Words written for a field of another name, too far from it to be read as a typo — tried in order. */
const OTHER_WORDS: Readonly<Record<string, readonly string[]>> = {
  name: ['label', 'ref'],
  title: ['label'],
  id: ['ref'],
  page: ['pageRef', 'ref'],
  element: ['ref'],
  parent: ['parentRef'],
  attributes: ['props'],
  bindings: ['bind']
};

const meantBy = (key: string, fields: readonly string[]): string | undefined =>
  (Object.hasOwn(OTHER_WORDS, key) ? OTHER_WORDS[key] : []).find(field => fields.includes(field)) ??
  closest(key, fields);

/** What a field `owner` does not have is answered with: the nearest one it does, and where every one is listed. */
const unknownFields = (
  owner: string,
  written: readonly string[],
  fields: readonly string[],
  listed: string
): string => {
  const named = written.map(key => {
    const nearest = meantBy(key, fields);

    return nearest ? `"${key}" (did you mean "${nearest}"?)` : `"${key}"`;
  });

  return `${owner} has no field ${named.join(', ')}: ${listed}`;
};

/** A part of an operation (`an element`), closed: its fields as `shape` declares them, and no other — `listed` says where. */
export const closedObject = <Shape extends z.ZodRawShape>(owner: string, shape: Shape, listed: string) => {
  const fields = Object.keys(shape);

  return z.strictObject(shape, {
    error: issue => (issue.code === 'unrecognized_keys' ? unknownFields(owner, issue.keys, fields, listed) : undefined)
  });
};

/**
 * What a tool takes, closed as its operations are: `plitzi_look { page: "menu" }`, its field being `pageRef`, showed the
 * home as if that were the answer.
 */
export const closedInput = <Shape extends z.ZodRawShape>(tool: string, shape: Shape) =>
  closedObject(tool, shape, `it takes ${Object.keys(shape).join(', ') || 'none'}`);

/** An operation's type, as its schema states it. */
export const typeOf = (operation: z.ZodObject): string =>
  operation.shape.type instanceof z.ZodLiteral ? String(operation.shape.type.value) : '';

/** An operation, closed: its fields as declared, its description kept. */
export const closed = <Shape extends z.ZodRawShape>(operation: z.ZodObject<Shape>) => {
  const type = typeOf(operation);

  return closedObject(type, operation.shape, `plitzi_describe_operation { type: "${type}" } lists its fields`).describe(
    operation.description ?? ''
  );
};
