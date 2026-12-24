import {
  authoringCodeEntry,
  connectorFieldsOf,
  ELEMENT_FIXABLE_CODES,
  elementSourceTypes,
  fixSpace,
  lintSpace
} from '@plitzi/sdk-authoring';
import { validateSchema, styleWithoutTag } from '@plitzi/sdk-schema';

import { findElementByRef, findPageByRef, pluginTypesOf } from '../../helpers';

import type { Space } from '../../helpers';
import type { ValidationError, ValidationResult } from '../../types';
import type { ElementInput, Operation } from '../operations';
import type { LintCatalogs, LintIssue } from '@plitzi/sdk-authoring';

/** An element an op writes, and every one written inside it as its `children`, however deep. */
const refsIn = (element: ElementInput): string[] => [element.ref, ...(element.children ?? []).flatMap(refsIn)];

/**
 * The elements a batch touches, by the ref each op names — what the lint of the result is held to. An element written
 * with its `children` names each of them: held to its root alone, a page's sixty elements written under one
 * `upsertElement` were saved with 47 problems the Space check showed after.
 */
const touchedRefs = (ops: Operation[]): Set<string> => {
  const refs = new Set<string>();
  for (const op of ops) {
    switch (op.type) {
      case 'upsertElement':
        refsIn(op.element).forEach(ref => refs.add(ref));
        break;
      case 'upsertPage':
      case 'patchElement':
      case 'moveElement':
      case 'upsertBinding':
      case 'patchBinding':
      case 'deleteBinding':
      case 'upsertInteractionFlow':
      case 'patchInteractionNode':
      case 'deleteInteraction':
        refs.add(op.ref);
        break;
      default:
        break;
    }
  }

  return refs;
};

/**
 * The elements the batch made, whatever op made them — a repeat's rows, a spec's tree, a component placed: new, none of
 * what they hold can be the space's from before, so all of it is the batch's.
 */
const createdIds = (before: Space, draft: Space): string[] =>
  Object.keys(draft.schema.flat).filter(id => !Object.hasOwn(before.schema.flat, id));

/** Those refs as the ids they name in `space` — a ref for an element the batch creates names nothing yet. */
const touchedIds = (space: Space, ops: Operation[]): Set<string> =>
  new Set(
    [...touchedRefs(ops)].flatMap(ref => {
      const element = findElementByRef(space.schema, ref) ?? findPageByRef(space.schema, ref);

      return element ? [element.id] : [];
    })
  );

/**
 * The deployment's own plugins are types too; without them every one of them reads as a typo. And what each connector
 * declares of its records, which the page's bindings are held to.
 */
const catalogsOf = (space: Space): LintCatalogs => ({
  pluginTypes: pluginTypesOf(space),
  connectorFields: connectorFieldsOf(space.connectors)
});

/**
 * The space as the batch should meet it: what was already wrong with the elements it is about to change, fixed where
 * the problem has one reading — a typo of an attribute, a URL left in page mode, a flag written as text.
 *
 * On the space BEFORE the batch, and only on the elements it touches. Fixing the result instead would "fix" the
 * batch's own mistakes — drop the attribute an agent just misspelt, and with it what it meant to say — where those
 * must be refused with the reason. Every fix is said in the answer, so nothing changes that the agent is not told of.
 * What has no single reading is left, and still blocks the batch as pre-existing.
 */
export const fixTouched = (space: Space, ops: Operation[]): { space: Space; fixed: string[] } => {
  const ids = touchedIds(space, ops);
  if (ids.size === 0) {
    return { space, fixed: [] };
  }

  // The elements' own fixes: a batch saves the style only when it changes it, so the style's are left to a whole-space fix.
  const { schema, applied } = fixSpace(
    { schema: space.schema, style: space.style },
    catalogsOf(space),
    ELEMENT_FIXABLE_CODES,
    ids
  );
  if (applied.length === 0) {
    return { space, fixed: [] };
  }

  return {
    space: { ...space, schema },
    fixed: applied.map(
      fix => `Fixed a pre-existing problem in element "${fix.elementId ?? ''}" while changing it: ${fix.message}`
    )
  };
};

/** One reading of a space: its structure — with the source catalogue, so a binding onto nothing is caught — and its meaning. */
const readingOf = (space: Space) => {
  const structure = validateSchema(space.schema, { sourceTypes: elementSourceTypes });
  const meaning = lintSpace({ schema: space.schema, style: space.style }, catalogsOf(space));

  return {
    structure,
    meaning,
    all: [...structure.errors, ...structure.warnings, ...meaning.errors, ...meaning.warnings]
  };
};

/**
 * An issue as the agent reads it: led by its code, which is how it is filed — the agent has no skill page to look a
 * code up in, so what to write instead comes with it, from the same table `authorSpace` raises it from.
 */
const said = (issue: LintIssue): string => `[${issue.code}] ${issue.message}`;

const fixOf = (issue: LintIssue): string => {
  const entry = authoringCodeEntry(issue.code);

  return entry ? `Write instead: ${entry.fix}.` : '';
};

const keyOf = (issue: LintIssue): string => JSON.stringify([issue.code, issue.elementId ?? '', issue.message]);
const kindOf = (issue: LintIssue): string => JSON.stringify([issue.code, issue.elementId ?? '']);

const countByKind = (issues: LintIssue[]): Map<string, number> => {
  const counts = new Map<string, number>();
  issues.forEach(issue => counts.set(kindOf(issue), (counts.get(kindOf(issue)) ?? 0) + 1));

  return counts;
};

/**
 * Which of the draft's issues the space already had.
 *
 * The same message is the same issue. But a message also says where the element is and what it might have meant — a
 * page renamed, a closer name added to the space — so it can change while the issue does not. A kind of issue on an
 * element (its code there) the draft has no more of than the space had is the same issue in other words; one more of
 * it than before is the batch's.
 */
const preExistingIn = (before: LintIssue[], draft: LintIssue[]): ((issue: LintIssue) => boolean) => {
  const messages = new Set(before.map(keyOf));
  const had = countByKind(before);
  const has = countByKind(draft);

  return issue => messages.has(keyOf(issue)) || (has.get(kindOf(issue)) ?? 0) <= (had.get(kindOf(issue)) ?? 0);
};

/**
 * The resulting space, read by the same checks every other door uses — `authorSpace`, the server's publish gate, the
 * builder's problems panel — and held to what this batch did.
 *
 * - A structural error the batch introduced blocks it wherever it landed: a delete can orphan an element the batch
 *   never named, and a broken tree is never left for later.
 * - Everything found in an element the batch touches blocks it, structural or not — one an op names, and every one it
 *   made, a tree of `children` whole (`createdIds`). One already there is labelled pre-existing, so the
 *   agent never takes it for its own change — and fixes it in the same batch.
 * - An element the batch never touches is not held to what it already had wrong, but is to what the batch broke in it:
 *   a section's anchor renamed or removed leaves a link elsewhere pointing at nothing, a page removed leaves its links
 *   to nowhere — said with the element it broke, and refused like any other.
 * - A warning about no element — a class (a tablet rule a phone never gets), a token, a colour — is the space's: said
 *   when the batch brought it, as the builder's problems panel says it. One the space already had is not the batch's.
 *
 * The space as it was is read only when the draft has something to say about: telling an old issue from a new one is
 * the one thing that reading is for, and most batches leave nothing to tell.
 */
export const lintDraft = (draft: Space, ops: Operation[], before: Space): ValidationResult => {
  const touched = new Set([...touchedIds(draft, ops), ...createdIds(before, draft)]);
  const { structure, meaning, all } = readingOf(draft);
  const onTouched = (issue: LintIssue): boolean => issue.elementId !== undefined && touched.has(issue.elementId);
  const elsewhere = (issue: LintIssue): boolean => issue.elementId !== undefined && !touched.has(issue.elementId);

  let read: LintIssue[] | undefined;
  const issuesBefore = (): LintIssue[] => (read ??= readingOf(before).all);

  const candidates = [...structure.errors, ...meaning.errors];
  const elementWarnings = [...structure.warnings, ...meaning.warnings].filter(issue => issue.elementId !== undefined);
  const spaceWarnings = meaning.warnings.filter(issue => issue.elementId === undefined);
  const preExisting =
    candidates.length > 0 || elementWarnings.length > 0 || spaceWarnings.length > 0
      ? preExistingIn(issuesBefore(), all)
      : () => false;

  const toError = (issue: LintIssue): ValidationError => ({
    code: 'bad-value',
    path: issue.elementId ? `element "${issue.elementId}"` : 'schema',
    message: preExisting(issue)
      ? `Pre-existing malformation in element "${issue.elementId ?? ''}": ${said(issue)}`
      : elsewhere(issue)
        ? `Your change breaks element "${issue.elementId ?? ''}", which the batch did not touch: ${said(issue)}`
        : said(issue),
    hint: [
      preExisting(issue)
        ? 'This issue already exists in the space (NOT caused by your change), but the save is blocked until you fix it too, in this same batch.'
        : '',
      fixOf(issue)
    ]
      .filter(Boolean)
      .join(' ')
  });

  const errors = candidates.filter(issue => onTouched(issue) || !preExisting(issue)).map(toError);
  const lineOf = (issue: LintIssue): string => [said(issue), fixOf(issue)].filter(Boolean).join(' ');
  const warnings = [
    ...elementWarnings
      .filter(issue => onTouched(issue) || !preExisting(issue))
      .map(issue =>
        preExisting(issue)
          ? `Pre-existing issue in element "${issue.elementId ?? ''}": ${lineOf(issue)}`
          : elsewhere(issue)
            ? `Your change leaves element "${issue.elementId ?? ''}", which the batch did not touch, with: ${lineOf(issue)}`
            : lineOf(issue)
      ),
    ...spaceWarnings.filter(issue => !preExisting(issue)).map(lineOf)
  ];

  // The space's own tests, read against the space the batch leaves: one it breaks — an element a flow presses removed,
  // a page it starts on renamed — is said, for a snapshot waits for it. Ones broken before the batch are not its.
  const testsNow = all.filter(issue => issue.code === 'test-unreadable');
  if (testsNow.length > 0) {
    const testsBefore = new Set(
      issuesBefore()
        .filter(issue => issue.code === 'test-unreadable')
        .map(issue => issue.message)
    );
    for (const issue of testsNow.filter(each => !testsBefore.has(each.message))) {
      warnings.push(
        `This change leaves a test of the space unreadable — a snapshot waits until it is fixed: ${issue.message}`
      );
    }
  }

  // Not a malformation: styling a provider that renders no element is what a batch does by accident, so it is said
  // about the element as it now stands.
  for (const id of touched) {
    const tagless = styleWithoutTag(draft.schema.flat[id], draft.style);
    if (tagless) {
      warnings.push(`element "${id}" ${tagless}`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
};
