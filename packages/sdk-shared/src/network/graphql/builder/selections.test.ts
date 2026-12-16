import { describe, expect, it } from 'vitest';

import { REVIEW_FIELDS } from './Queries/Space/reviewFields';
import SpaceActivityQuery from './Queries/Space/SpaceActivityQuery';
import SpaceBranchesQuery from './Queries/Space/SpaceBranchesQuery';

import type { TActivityChange } from './Queries/Space/SpaceActivityQuery';
import type { BranchSummary } from '../../../branches/types';
import type { VersionReview } from '../../../reviews/types';

/** Whether a selection asks for a field, by its name on a line of its own or opening its own selection. */
const selects = (selection: string, field: string): boolean => new RegExp(`^\\s*${field}\\b`, 'mu').test(selection);

// The builder's types say what it reads, and its queries what it asks: a field the type has and the query never asks
// for is always missing, and code reading it goes wrong without a word — a branch's review, asked without `branch`,
// read as the draft's, and its branch never found it approved. Each record lists every key of its type: one added to
// the type and not here does not compile.
describe('what the builder asks for', () => {
  it('asks for every field of a review', () => {
    const fields = {
      id: true,
      environment: true,
      branch: true,
      revision: true,
      description: true,
      note: true,
      requestedBy: true,
      requestedAt: true,
      reviewers: true,
      verdicts: true,
      status: true,
      waitingFor: true
    } satisfies Record<keyof VersionReview, true>;

    expect(Object.keys(fields).filter(field => !selects(REVIEW_FIELDS, field))).toEqual([]);
  });

  it('asks for every field of a branch', () => {
    const fields = {
      name: true,
      environment: true,
      createdBy: true,
      createdAt: true,
      seq: true,
      merged: true,
      merges: true,
      changes: true,
      previewUrl: true
    } satisfies Record<keyof BranchSummary, true>;

    expect(Object.keys(fields).filter(field => !selects(SpaceBranchesQuery, field))).toEqual([]);
  });

  it('asks for every field of a change in the activity, what a merge brought included', () => {
    const fields = {
      kind: true,
      at: true,
      seq: true,
      document: true,
      author: true,
      origin: true,
      client: true,
      reason: true,
      threadId: true,
      step: true,
      batch: true,
      summary: true,
      entries: true,
      truncated: true,
      inherits: true
    } satisfies Record<keyof TActivityChange, true>;
    const change = /\.\.\. on SpaceActivityChange \{([\s\S]*?)\n {8}\}/u.exec(SpaceActivityQuery)?.[1] ?? '';

    expect(change).not.toBe('');
    expect(Object.keys(fields).filter(field => !selects(change, field))).toEqual([]);
  });
});
