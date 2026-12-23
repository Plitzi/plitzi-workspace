import { z } from 'zod';

import { isSketchNode } from './guard';
import {
  SKETCH_ALIGNS,
  SKETCH_ANCHORS,
  SKETCH_FIDELITIES,
  SKETCH_OBJECT_KINDS,
  SKETCH_PAGE_WIDTHS,
  SKETCH_SHAPES,
  SKETCH_TEXT_ALIGNS
} from './types';

import type { SketchNode } from './types';

/**
 * The operations that write a sketch — the one way any of it changes, for the builder, an agent over the MCP
 * and a client of the API alike — as a schema each of them reads its input with, and the types that come of it. What an
 * operation does is `sdk-authoring`'s (`applySketchOperations`); what it is made of is here.
 */

const id = z.string().min(1).max(80);
const number = z.number().finite();
const size = z.number().finite().min(1);

const box = z
  .object({ x: number, y: number, width: size, height: size, rotation: number })
  .partial()
  .strict()
  .describe('x and y in what holds it (the page, or a layer); rotation in degrees');

const paint = z.string().min(1).max(120).describe('A token of the space by name (`primary`) or a value (`#1e3a8a`)');

const look = z
  .object({
    fill: paint,
    color: paint,
    font: z.string().min(1).max(120),
    fontSize: z.number().positive().max(1000),
    fontWeight: z.number().int().min(100).max(1000),
    lineHeight: z.number().positive().max(10),
    textAlign: z.enum(SKETCH_TEXT_ALIGNS),
    radius: z.number().min(0).max(10_000),
    border: z.object({ width: z.number().min(0).max(1000), color: paint }).strict(),
    shadow: z.string().min(1).max(200),
    opacity: z.number().min(0).max(1)
  })
  .partial()
  .strict();

/** A look changed: each property set, or taken away with `null`. */
const lookPatch = z
  .object({
    fill: paint.nullable(),
    color: paint.nullable(),
    font: z.string().min(1).max(120).nullable(),
    fontSize: z.number().positive().max(1000).nullable(),
    fontWeight: z.number().int().min(100).max(1000).nullable(),
    lineHeight: z.number().positive().max(10).nullable(),
    textAlign: z.enum(SKETCH_TEXT_ALIGNS).nullable(),
    radius: z.number().min(0).max(10_000).nullable(),
    border: z
      .object({ width: z.number().min(0).max(1000), color: paint })
      .strict()
      .nullable(),
    shadow: z.string().min(1).max(200).nullable(),
    opacity: z.number().min(0).max(1).nullable()
  })
  .partial()
  .strict();

const arrangement = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('free') }).strict(),
  z
    .object({
      mode: z.enum(['column', 'row']),
      gap: z.number().min(0),
      padding: z.number().min(0),
      align: z.enum(SKETCH_ALIGNS)
    })
    .strict(),
  z
    .object({
      mode: z.literal('grid'),
      columns: z.number().int().min(1).max(24),
      gap: z.number().min(0),
      padding: z.number().min(0),
      align: z.enum(SKETCH_ALIGNS)
    })
    .strict()
]);

/**
 * A new layer's arrangement may leave out how it spaces what it holds: nothing between nor around it, each at its own size.
 * One written over a layer's own (`update`) is whole: a field left out there would be reset in silence.
 */
const NEW_ARRANGEMENT_FIELDS = { gap: 0, padding: 0, align: 'start' };
const newArrangement = z.preprocess(
  value =>
    typeof value === 'object' && value !== null && 'mode' in value && value.mode !== 'free'
      ? { ...NEW_ARRANGEMENT_FIELDS, ...value }
      : value,
  arrangement
);

const picture = z
  .object({ id, width: size, height: size, preview: z.string().max(2000) })
  .strict()
  .describe('A picture the sketch keeps, as its upload answered it');

const fields = {
  name: z.string().max(120).nullable(),
  text: z.string().max(5000).nullable(),
  placeholder: z.string().max(500).nullable(),
  picture: picture.nullable(),
  src: z.string().max(2000).nullable(),
  alt: z.string().max(500).nullable(),
  shape: z.enum(SKETCH_SHAPES).nullable(),
  component: z
    .object({ id, props: z.record(z.string(), z.unknown()) })
    .strict()
    .nullable(),
  classes: z.array(z.string().min(1).max(120)).max(30).nullable(),
  linkTo: id.nullable().describe('The page of this sketch pressing it goes to when a flow plays'),
  hidden: z.boolean(),
  locked: z.boolean()
};

const objectFields = z.object(fields).partial().strict();

const placement = z
  .object({
    beside: id.describe('A layer or object of the same parent'),
    side: z.enum(['below', 'above', 'right', 'left']),
    gap: z.number().min(0).optional()
  })
  .strict()
  .describe('Where it goes beside another, `gap` apart (24 when not said)');

const anchor = z
  .object({ x: z.enum(SKETCH_ANCHORS).optional(), y: z.enum(SKETCH_ANCHORS).optional() })
  .strict()
  .describe(
    'How it follows a resized page or free layer: start, end, both (stretch), center or scale per axis; read off where it is when not said'
  );

const intents = z
  .record(z.string(), z.string().min(1).max(300))
  .describe('A check of how it reads or will convert (`sketch-*` code) broken on purpose, and why');

const newObject = z
  .object({
    type: z.literal('object'),
    kind: z.enum(SKETCH_OBJECT_KINDS),
    id: id.optional(),
    parentId: id.optional().describe('The layer it goes in; the page when not said'),
    box: box.optional(),
    place: placement.optional(),
    look: look.optional(),
    anchor: anchor.optional(),
    intents: intents.optional()
  })
  .extend(objectFields.shape)
  .strict();

const newLayer = z
  .object({
    type: z.literal('layer'),
    id: id.optional(),
    parentId: id.optional(),
    name: z.string().max(120).optional(),
    box: box.optional(),
    place: placement.optional(),
    arrangement: newArrangement.optional(),
    look: look.optional(),
    members: z.array(id).max(500).optional().describe('Layers and objects of the same parent moved into it'),
    anchor: anchor.optional(),
    intents: intents.optional()
  })
  .strict();

const taken = z
  .object({
    at: number,
    elements: z.record(z.string(), z.string().max(64)),
    looks: z.record(z.string(), z.string().max(2000))
  })
  .strict();

const pageSource = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('empty') }).strict(),
  z.object({ kind: z.literal('space-page'), pageId: id, taken }).strict(),
  z
    .object({
      kind: z.literal('space-part'),
      pageId: id,
      elementId: id,
      x: number,
      y: number,
      pageWidth: size,
      pageHeight: size,
      taken
    })
    .strict(),
  z.object({ kind: z.literal('space-component'), componentId: id, taken }).strict(),
  z.object({ kind: z.literal('sketch-page'), pageId: id }).strict(),
  z
    .object({ kind: z.literal('loose') })
    .strict()
    .describe('What is put down outside every page: drawn with no page around it, never converted')
]);

const surfaceBox = { x: number, y: number, width: size.optional(), height: size.optional() };

export const sketchOperationSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('updateSketch'), title: z.string().min(1).max(120) }).strict(),
  z
    .object({
      op: z.literal('addPage'),
      id: id.optional(),
      title: z.string().min(1).max(120),
      breakpoint: z.enum(SKETCH_PAGE_WIDTHS).optional().describe('The width it is drawn at; desktop when not said'),
      fidelity: z
        .enum(SKETCH_FIDELITIES)
        .optional()
        .describe('A draft — wireframe (greys) or hand-drawn (pencil) — is its structure alone; design when not said'),
      width: size.optional(),
      height: size.optional(),
      x: number.optional(),
      y: number.optional(),
      note: z.string().max(5000).optional(),
      source: pageSource.optional()
    })
    .strict(),
  z
    .object({
      op: z.literal('updatePage'),
      pageId: id,
      title: z.string().min(1).max(120).optional(),
      breakpoint: z.enum(SKETCH_PAGE_WIDTHS).optional(),
      fidelity: z.enum(SKETCH_FIDELITIES).optional(),
      note: z.string().max(5000).nullable().optional(),
      x: number.optional(),
      y: number.optional(),
      width: size.optional(),
      height: size.optional(),
      tries: z
        .record(z.string(), z.string().max(200).nullable())
        .optional()
        .describe("A token's value tried on this page, or null to stop trying it")
    })
    .strict(),
  z
    .object({ op: z.literal('duplicatePage'), pageId: id, id: id.optional(), title: z.string().max(120).optional() })
    .strict(),
  z.object({ op: z.literal('deletePage'), pageId: id }).strict(),
  z
    .object({
      op: z.literal('converted'),
      pageId: id,
      spacePageId: z.string().min(1).max(200).optional().describe('The page of the space it was made into'),
      componentId: z
        .string()
        .min(1)
        .max(200)
        .optional()
        .describe('Or the component of the space it was made, or written into — one of the two'),
      taken: taken.optional().describe('Written back to what it was taken from: what is taken now')
    })
    .strict(),
  z.object({ op: z.literal('add'), pageId: id, node: z.discriminatedUnion('type', [newObject, newLayer]) }).strict(),
  z
    .object({
      op: z.literal('update'),
      pageId: id,
      id,
      version: z.number().int().optional().describe('The version read: a write against an older one is refused'),
      box: box.optional(),
      look: lookPatch.optional(),
      fields: objectFields.optional(),
      arrangement: arrangement.optional(),
      anchor: anchor.nullable().optional().describe('null reads it off where it is again'),
      intents: z.record(z.string(), z.string().max(300).nullable()).optional()
    })
    .strict(),
  z.object({ op: z.literal('reparent'), pageId: id, id, parentId: id, version: z.number().int().optional() }).strict(),
  z
    .object({
      op: z.literal('order'),
      pageId: id,
      id,
      to: z.enum(['front', 'back', 'forward', 'backward']),
      version: z.number().int().optional()
    })
    .strict(),
  z.object({ op: z.literal('duplicate'), pageId: id, ids: z.array(id).min(1).max(500) }).strict(),
  z
    .object({
      op: z.literal('put'),
      pageId: id,
      nodes: z
        .array(z.custom<SketchNode>(isSketchNode, { message: 'expected a layer or an object, whole' }))
        .max(2000)
        .describe('Layers and objects put back as they were — what undo and redo write'),
      remove: z.array(id).max(2000).optional().describe('And these taken away')
    })
    .strict(),
  z.object({ op: z.literal('delete'), pageId: id, ids: z.array(id).min(1).max(2000) }).strict(),
  z.object({ op: z.literal('addNote'), id: id.optional(), text: z.string().max(5000), ...surfaceBox }).strict(),
  z
    .object({
      op: z.literal('updateNote'),
      id,
      text: z.string().max(5000).optional(),
      x: number.optional(),
      y: number.optional(),
      width: size.optional(),
      height: size.optional()
    })
    .strict(),
  z.object({ op: z.literal('deleteNote'), id }).strict(),
  z
    .object({
      op: z.literal('addReference'),
      id: id.optional(),
      title: z.string().min(1).max(120),
      picture,
      ...surfaceBox
    })
    .strict(),
  z
    .object({
      op: z.literal('updateReference'),
      id,
      title: z.string().min(1).max(120).optional(),
      x: number.optional(),
      y: number.optional(),
      width: size.optional(),
      height: size.optional()
    })
    .strict(),
  z.object({ op: z.literal('deleteReference'), id }).strict(),
  z
    .object({
      op: z.literal('addFlow'),
      id: id.optional(),
      name: z.string().min(1).max(120),
      startPageId: id,
      pageIds: z.array(id).max(200).optional()
    })
    .strict(),
  z
    .object({
      op: z.literal('updateFlow'),
      id,
      name: z.string().min(1).max(120).optional(),
      startPageId: id.optional(),
      pageIds: z.array(id).max(200).optional()
    })
    .strict(),
  z.object({ op: z.literal('deleteFlow'), id }).strict(),
  z
    .object({
      op: z.literal('keepBlock'),
      id: id.optional(),
      name: z.string().min(1).max(120),
      pageId: id,
      ids: z.array(id).min(1).max(500).describe('Layers and objects of the page kept, what each layer holds with it')
    })
    .strict(),
  z
    .object({
      op: z.literal('pasteBlock'),
      id: id.optional(),
      name: z.string().min(1).max(120),
      nodes: z
        .array(z.custom<SketchNode>(isSketchNode, { message: 'expected a layer or an object, whole' }))
        .min(1)
        .max(500)
        .describe("A kept block's layers and objects, as its code carries them: the top ones held by `block`")
    })
    .strict(),
  z.object({ op: z.literal('updateBlock'), id, name: z.string().min(1).max(120) }).strict(),
  z.object({ op: z.literal('deleteBlock'), id }).strict()
]);

export const sketchOperationsSchema = z.array(sketchOperationSchema).min(1).max(500);

/** Every operation's name, as a short listing of them says it (the MCP's tool): what each takes is the schema's. */
export const SKETCH_OPERATION_NAMES = sketchOperationSchema.options.map(option => option.shape.op.value);

/** One change to a sketch, by id, in the words a person would use. */
export type SketchOperation = z.infer<typeof sketchOperationSchema>;

export type SketchNewObject = z.infer<typeof newObject>;
export type SketchNewLayer = z.infer<typeof newLayer>;
export type SketchPlacement = z.infer<typeof placement>;
export type SketchObjectFields = z.infer<typeof objectFields>;
export type SketchLookPatch = z.infer<typeof lookPatch>;

/** Operations read off untyped input — a request, a tool's call — or what is wrong with them, each where. */
export const readSketchOperations = (
  value: unknown
): { ok: true; operations: SketchOperation[] } | { ok: false; issues: string[] } => {
  const parsed = sketchOperationsSchema.safeParse(value);

  return parsed.success
    ? { ok: true, operations: parsed.data }
    : {
        ok: false,
        issues: parsed.error.issues.map(
          issue => `${issue.path.map(String).join('.') || 'operations'}: ${issue.message}`
        )
      };
};
