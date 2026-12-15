import { isSpaceActivityKind } from './guard';
import { SPACE_ACTIVITY_KINDS } from './types';
import { branchNameOf, isBranchDocumentsKey, isBranchName } from '../branches/types';
import { CHANGE_ORIGINS, isChangeOrigin } from '../history/types';

import type { SpaceActivityFilter } from './types';

/** A filter as a reader wrote it — query parameters, GraphQL arguments, a tool's input — before it is checked. */
export type ActivityFilterInput = {
  kinds?: unknown;
  userId?: unknown;
  origin?: unknown;
  entityId?: unknown;
  since?: unknown;
  branch?: unknown;
};

export type ActivityFilterRead = { ok: true; filter: SpaceActivityFilter } | { ok: false; error: string };

const said = (value: unknown): string => (typeof value === 'string' ? `"${value}"` : JSON.stringify(value));

/**
 * A reader's filter, checked against what each field declares: the filter, or every field that is not one, each with
 * what to write instead. Absent and `null` fields are not filters. One reading for every surface that takes one.
 */
export const readActivityFilter = (input: ActivityFilterInput): ActivityFilterRead => {
  const errors: string[] = [];
  const filter: SpaceActivityFilter = {};
  const { kinds, userId, origin, entityId, since, branch } = input;

  if (kinds !== undefined && kinds !== null) {
    const list: unknown[] = Array.isArray(kinds) ? kinds : [kinds];
    const unknownKinds = list.filter(kind => !isSpaceActivityKind(kind));
    if (list.length === 0 || unknownKinds.length > 0) {
      errors.push(
        `kinds names at least one of ${SPACE_ACTIVITY_KINDS.join(', ')}` +
          (unknownKinds.length > 0 ? `: ${unknownKinds.map(said).join(', ')} is not one.` : '.')
      );
    } else {
      filter.kinds = [...new Set(list.filter(isSpaceActivityKind))];
    }
  }

  if (userId !== undefined && userId !== null) {
    if (typeof userId === 'number' && Number.isSafeInteger(userId) && userId > 0) {
      filter.userId = userId;
    } else {
      errors.push(`userId is a person's id, a whole number above 0: ${said(userId)} is not one.`);
    }
  }

  if (origin !== undefined && origin !== null) {
    if (isChangeOrigin(origin)) {
      filter.origin = origin;
    } else {
      errors.push(`origin is one of ${CHANGE_ORIGINS.join(', ')}: ${said(origin)} is not one.`);
    }
  }

  if (entityId !== undefined && entityId !== null) {
    if (typeof entityId === 'string' && entityId.trim() !== '') {
      filter.entityId = entityId;
    } else {
      errors.push(`entityId names an element, selector, token or file: ${said(entityId)} names none.`);
    }
  }

  if (since !== undefined && since !== null) {
    if (typeof since === 'number' && Number.isFinite(since) && since >= 0) {
      filter.since = since;
    } else {
      errors.push(`since is a time in milliseconds since 1970: ${said(since)} is not one.`);
    }
  }

  if (branch !== undefined && branch !== null) {
    if (isBranchName(branch)) {
      filter.branch = branch;
    } else {
      // The key a branch's documents are kept by, given as its name: said as the name to write.
      errors.push(
        isBranchDocumentsKey(branch)
          ? `branch is the branch's name alone: write "${branchNameOf(branch)}", not ${said(branch)}.`
          : `branch is an open branch's name, lowercase words joined by "-": ${said(branch)} is not one.`
      );
    }
  }

  return errors.length > 0 ? { ok: false, error: errors.join(' ') } : { ok: true, filter };
};
