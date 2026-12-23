import { z } from 'zod';

import {
  SKETCH_CONVERT_PARTS,
  describeSketch,
  describeSketchPage,
  describeSketchProblem,
  sketchLinkTargetsOf,
  sketchPageToSnippet,
  sketchSpaceClassesOf
} from '@plitzi/sdk-authoring';
import { SKETCH_OPERATION_NAMES, readSketchOperations } from '@plitzi/sdk-shared/sketch';

import { getLayoutElements } from '../helpers';
import { defineTool } from './shared/tool';

import type { ToolContext } from './shared/tool';
import type { SketchIssue, SketchWriteOutcome } from '@plitzi/sdk-shared/sketch';

const NO_SKETCHES = { done: false, reason: 'This deployment keeps no sketches for its spaces' };

/**
 * A sketch is the space's to try ideas on, apart from it: nothing written here reaches the space's pages, and choosing
 * a page to become the space's is a person's, never an agent's.
 */
const APART =
  "Sketches are apart from the space: nothing here changes its pages. Read a page's lines before writing to it, " +
  'write against the versions they show, and leave choosing a page for the space to the person.';

/**
 * What the person decides before a converted page is written, which a sketch does not say: where it lives, what frames
 * it, where its links go. Asked, not guessed — a page added at a slug nobody chose, inside a layout that already draws
 * its header, came out with two headers at an address to be moved.
 */
const askBeforeConverting = (
  layouts: readonly { id: string; label: string }[],
  topLayers: readonly string[],
  notLinked: readonly { to: string }[],
  branches: readonly string[]
): string[] => [
  // A sketch is the space's, never a branch's: where its page is written is the person's to say, and every call after
  // names it — left unsaid, a page meant for a branch was added to the draft.
  ...(branches.length > 0
    ? [
        `Where it is written: the draft, or an open branch (${branches.join(', ')}) — then name it as \`branch\` on ` +
          'plitzi_add_page and plitzi_apply.'
      ]
    : []),
  'Its address: the slug the page is reached at, and the folder it sits in.',
  ...(layouts.length > 0
    ? [
        `Which layout frames it — the space has ${layouts.map(layout => `${layout.id} ("${layout.label}")`).join(', ')} — ` +
          `and which of the sketch's top layers that layout already draws (a header, a footer)${topLayers.length > 0 ? `: ${topLayers.join(', ')}` : ''}. Leave those out with \`layers\`.`
      ]
    : []),
  ...(notLinked.length > 0
    ? [
        `Where its links go that no page of the space is yet: ${[...new Set(notLinked.map(link => link.to))].join(', ')}.`
      ]
    : []),
  'Whether its words are final, or stand in for data the page should read.'
];

/** What an agent does with a converted page, in order, once the person chose it. */
const CONVERT_STEPS = (pageId: string): string =>
  'Only for a page the person chose, once they answered `ask`. plitzi_add_page; plitzi_apply [this addSpec, pageRef the new page]; then ' +
  `plitzi_sketch write [{ op: 'converted', pageId: '${pageId}', spacePageId }]. Look at the page first and pass ` +
  '`layouts` for what `positioned` lists that should adapt; say the images to set, and each token of `tries` only ' +
  'if the person takes it.';

const counted = (amount: number, one: string): string => `${String(amount)} ${one}${amount === 1 ? '' : 's'}`;

const problemLines = (problems: readonly SketchIssue[]): string[] =>
  problems.map(problem => `${problem.nodeId ?? problem.pageId ?? 'sketch'}: ${describeSketchProblem(problem)}`);

export const sketchesShape = {
  sketchId: z.string().min(1).optional().describe("Left out: the space's sketches"),
  pageId: z.string().min(1).optional().describe("With sketchId: that page's layers and objects"),
  convert: z
    .object({
      name: z.string().min(1).max(120).optional(),
      parts: z.array(z.enum(SKETCH_CONVERT_PARTS)).optional(),
      layers: z.array(z.string()).optional(),
      layouts: z.record(z.string(), z.enum(['row', 'column', 'grid', 'positioned'])).optional()
    })
    .optional()
    .describe('With pageId: the page as an addSpec (plitzi://guide/sketches)')
};

/** The space's sketches, a sketch, or a page of one — as lines, never JSON: what each is made of, and every id. */
export const sketchesTool = defineTool({
  name: 'plitzi_sketches',
  title: 'Space sketches',
  description: "The space's sketches, one sketch, or one page, as lines: mockups apart from the space's pages.",
  inputShape: sketchesShape,
  access: 'read',
  run: async ({ sketchId, pageId, convert }, ctx: ToolContext) => {
    if (!ctx.sketches) {
      return NO_SKETCHES;
    }

    if (!sketchId) {
      const { sketches, usage } = await ctx.sketches.list();

      return {
        sketches: sketches.map(
          sketch =>
            `${sketch.id} "${sketch.title}" — ${counted(sketch.pages, 'page')}, ${counted(sketch.flows, 'flow')}, by ${sketch.updatedBy.name || 'someone'}`
        ),
        usage: `${String(usage.sketches)} of ${usage.allowance.sketches === null ? 'any number of' : String(usage.allowance.sketches)} sketches`,
        note: APART
      };
    }

    const read = await ctx.sketches.read(sketchId);
    if (!read) {
      return { done: false, reason: `The space has no sketch ${sketchId}: plitzi_sketches lists them.` };
    }

    if (!pageId) {
      return { lines: describeSketch(read.sketch, read.pages), note: APART };
    }

    if (!Object.hasOwn(read.pages, pageId)) {
      return { done: false, reason: `The sketch has no page ${pageId}: read the sketch for its pages.` };
    }

    const titles = Object.fromEntries(Object.values(read.pages).map(page => [page.id, page.title]));

    const page = read.pages[pageId];
    if (convert && page.source.kind === 'loose') {
      return {
        done: false,
        reason:
          'That is what is loose on the sketch, outside every page: it is never converted. Put what of it the person wants on a page of the sketch, and convert that page.'
      };
    }

    if (convert) {
      const conversion = sketchPageToSnippet(page, {
        name: convert.name ?? page.title,
        parts: convert.parts ?? SKETCH_CONVERT_PARTS,
        ...(convert.layers ? { layers: convert.layers } : {}),
        ...(convert.layouts ? { layouts: convert.layouts } : {}),
        spaceClasses: sketchSpaceClassesOf(ctx.space.style.platform),
        spaceVariables: ctx.space.style.variables,
        takenIds: new Set(Object.keys(ctx.space.schema.flat)),
        linkTargets: sketchLinkTargetsOf(read.pages, new Set(ctx.space.schema.pages))
      });

      // A link to a sketch page the space has no converted page of: said with the page of the space titled the same,
      // when there is one, for the person to confirm.
      const spacePages = Object.fromEntries(
        ctx.space.schema.pages.flatMap(id => {
          const name = Object.hasOwn(ctx.space.schema.flat, id) ? ctx.space.schema.flat[id].attributes.name : undefined;

          return typeof name === 'string' ? [[name.trim().toLowerCase(), id]] : [];
        })
      );
      const notLinked = conversion.droppedLinks.map(nodeId => {
        const node = Object.hasOwn(page.nodes, nodeId) ? page.nodes[nodeId] : undefined;
        const to = node?.type === 'object' && node.linkTo ? (titles[node.linkTo] ?? node.linkTo) : '';
        const maybe = spacePages[to.trim().toLowerCase()];

        return { nodeId, to, ...(maybe ? { maybe } : {}) };
      });
      const layouts = getLayoutElements(ctx.space.schema).map(layout => ({
        id: layout.id,
        label: typeof layout.attributes.name === 'string' ? layout.attributes.name : layout.id
      }));
      const topLayers = Object.values(page.nodes)
        .filter(node => node.type === 'layer' && node.parentId === page.id)
        .map(node => (node.name ? `${node.id} ("${node.name}")` : node.id));

      return {
        ask: askBeforeConverting(
          layouts,
          topLayers,
          notLinked,
          (ctx.space.branches ?? []).map(each => each.name)
        ),
        addSpec: {
          type: 'addSpec',
          pageRef: '<the new page>',
          spec: conversion.snippet.root,
          classes: conversion.snippet.classes
        },
        positioned: conversion.positioned,
        imagesToSet: conversion.imagesToSet,
        notLinked,
        tries: conversion.tries,
        ...(conversion.asStructure
          ? { asStructure: 'A wireframe: its structure converts, its looks and tries do not — design it in the space.' }
          : {}),
        next: CONVERT_STEPS(pageId)
      };
    }

    return { lines: describeSketchPage(page, titles, read.problems[pageId] ?? []), note: APART };
  }
});

export const sketchShape = {
  action: z.enum(['create', 'write', 'delete']).describe('Make, write or delete a sketch'),
  sketchId: z.string().min(1).optional().describe('For write and delete'),
  title: z.string().trim().min(1).max(120).optional().describe('For create'),
  pages: z.array(z.string().trim().min(1).max(120)).max(10).optional().describe('For create'),
  // Each operation's fields are the guide's (§ Sketches) and checked whole as it runs: listed in full they were the
  // largest schema of the connection.
  operations: z
    .array(z.looseObject({ op: z.enum(SKETCH_OPERATION_NAMES) }))
    .min(1)
    .max(500)
    .optional()
    .describe('For write: { op, … } as the guide says'),
  reason: z.string().trim().min(1).optional().describe("For delete: the person's words")
};

const answered = (outcome: SketchWriteOutcome) =>
  outcome.done
    ? {
        done: true,
        answers: outcome.answers,
        pages: outcome.pages.map(page => `${page.id} "${page.title}"`),
        ...(outcome.deletedPages.length > 0 ? { deletedPages: outcome.deletedPages } : {}),
        ...(outcome.problems.length > 0 ? { stillToLookAt: problemLines(outcome.problems) } : {})
      }
    : { done: false, reason: outcome.reason, problems: problemLines(outcome.problems) };

/** Makes, writes and deletes the space's sketches for the member the agent acts for, held to all of sdk-authoring. */
export const sketchTool = defineTool({
  name: 'plitzi_sketch',
  title: 'Write a sketch',
  description: "Make a sketch, write its pages' layers and objects by id, or delete it. Never the space's pages.",
  inputShape: sketchShape,
  access: 'write',
  documents: false,
  run: async (input, ctx: ToolContext) => {
    if (!ctx.sketches) {
      return NO_SKETCHES;
    }

    switch (input.action) {
      case 'create': {
        const made = await ctx.sketches.create(input.title ?? 'Sketch', input.pages ?? ['Page 1']);

        // Its id is what every write to it names, and the answer to `write` says it already: the agent sent it.
        return made.done ? { sketchId: made.sketch.id, ...answered(made) } : answered(made);
      }
      case 'write':
        if (!input.sketchId || !input.operations) {
          return { done: false, reason: 'write needs sketchId and operations: plitzi_sketches lists the sketches.' };
        }

        {
          const read = readSketchOperations(input.operations);
          if (!read.ok) {
            return { done: false, reason: 'operations not as plitzi://guide/sketches says', issues: read.issues };
          }

          return answered(await ctx.sketches.write(input.sketchId, read.operations));
        }
      case 'delete': {
        if (!input.sketchId) {
          return { done: false, reason: 'delete needs sketchId.' };
        }

        // A sketch is a person's work: deleted for good only when they said so, in their words.
        if (!input.reason) {
          return { done: false, reason: 'delete needs reason: the person’s words asking you to delete the sketch.' };
        }

        const removed = await ctx.sketches.remove(input.sketchId);

        return removed.done
          ? {
              done: true,
              deleted: `${input.sketchId}: ${counted(removed.pages, 'page')}, ${counted(removed.pictures, 'picture')}`
            }
          : { done: false, reason: removed.reason, problems: problemLines(removed.problems) };
      }
    }
  }
});
