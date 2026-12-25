import { expandOperations } from './expandOperations';
import { keepMovedPages } from './keepMoved';
import { fixTouched, lintDraft } from './lintDraft';
import { newSuggestions } from './newSuggestions';
import { normalizeOperations } from './normalizeOperations';
import { validateOperations } from './validator';
import { cloneSpace } from '../../helpers';
import { applyOperations } from '../apply/dispatch';

import type { ValidationMode } from './validator/context';
import type { Space } from '../../helpers';
import type { Env, MutationOutcome, ValidationError } from '../../types';
import type { Operation } from '../operations';

export type DraftResult =
  | { ok: false; errors: ValidationError[]; warnings: string[] }
  | {
      ok: true;
      ops: Operation[];
      draft: Space;
      outcome: MutationOutcome;
      warnings: string[];
      /** Shorter ways to the same page this batch opened up. Never a reason to refuse it. */
      suggestions: string[];
    };

/** A warning as its words alone: an op's names no page, since what it holds is on none until it is written. */
const wordsOf = (line: string): string =>
  line.replace(/^operations\[\d+\][^:]*: /, '').replaceAll(/ on page "[^"]*"/g, '');

/** Whether what an op warned of (`operations[2].spec: …`) is said of the element it made too, with its code and its fix. */
const saidAgain = (line: string, readings: readonly string[]): boolean => {
  const words = wordsOf(line);

  return readings.some(reading => wordsOf(reading).includes(words));
};

/**
 * A batch run on a copy of the space and read back — the one way every tool that takes operations handles them, so
 * a `dryRun` answers exactly what `plitzi_apply` would save, and `plitzi_render` holds a widget to the same rules.
 *
 * In order: the sugar ops expanded; what has one reading read that way (`normalizeOperations`, said in `warnings`);
 * what was already wrong with the elements the batch touches fixed where it has one
 * reading (`fixTouched`, each fix said in `warnings`); each op checked against the input it takes; the batch applied to
 * the copy; the old addresses of the pages it moved kept (`keepMovedPages`); and the copy read by `lintDraft` — structure and meaning, the same reading every other writer gets. The
 * first stage to refuse ends it; the space handed in is never touched.
 */
export const draftBatch = (
  space: Space,
  env: Env,
  operations: Operation[],
  mode: ValidationMode = 'space'
): DraftResult => {
  const expansion = expandOperations(operations);
  if (expansion.errors.length > 0) {
    return { ok: false, errors: expansion.errors, warnings: [] };
  }

  const { operations: ops, notes } = normalizeOperations(space, expansion.operations);
  const prepared = fixTouched(space, ops);
  const validation = validateOperations(prepared.space, ops, mode);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors, warnings: [...notes, ...prepared.fixed, ...validation.warnings] };
  }

  const draft = cloneSpace(prepared.space);
  const outcome = applyOperations(draft, env, ops);
  if (outcome.errors.length > 0) {
    return { ok: false, errors: outcome.errors, warnings: [...notes, ...prepared.fixed, ...validation.warnings] };
  }

  const moved = keepMovedPages(prepared.space, draft, env, ops, outcome);
  const reading = lintDraft(draft, ops, prepared.space);
  const warnings = [
    ...notes,
    ...moved,
    ...prepared.fixed,
    ...validation.warnings.filter(line => !saidAgain(line, reading.warnings)),
    ...reading.warnings
  ];
  if (reading.errors.length > 0) {
    return { ok: false, errors: reading.errors, warnings };
  }

  return { ok: true, ops, draft, outcome, warnings, suggestions: newSuggestions(prepared.space, draft) };
};
