import { randomUUID } from 'node:crypto';

import { z } from 'zod';

import { compactDocumentOperations } from './operations';
import { render, renderWidgetShape } from './renderWidget';
import { iconFontCss, RENDER_APP_URI } from '../apps';
import { defineTool } from './shared/tool';

import type { Operation } from './operations';
import type { RenderResponse, RenderWidgetInput } from './renderWidget';
import type { CallToolResult } from '@modelcontextprotocol/server';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';

export const renderShape = {
  ...renderWidgetShape,
  patch: z
    .boolean()
    .optional()
    .describe(
      'Set true to CHANGE a widget you already rendered instead of rebuilding it: send its `renderId` and ONLY ' +
        'the operations that differ (patchDefinition, patchElement, deleteElement, a new repeatElement…). The ' +
        'widget merges them into the batch it was built from and reports back what it applied. The refs it ' +
        'already has (card-1, blk-2-3) are the ones to address. If that widget cannot be recovered — a surface ' +
        'that renders none, a host that keeps no storage — the answer says so and you re-send the whole batch.'
    ),
  renderId: z
    .string()
    .optional()
    .describe('Handle returned by a previous render. Required with patch:true; it names the widget being changed.')
};

export type RenderInput = RenderWidgetInput & { patch?: boolean; renderId?: string };

// Split the render into what the MODEL reads (a tiny summary) and what the HOST renders (the full offlineData). The
// model authored the operations, so it never needs the assembled payload echoed back — sending it as text would
// cost thousands of tokens per widget and sit in history. The offlineData rides in `structuredContent`, delivered
// to the host renderer out-of-band; a failed render returns its (already compact) errors as text so the model can fix it.
/** A patch is not rendered here — it CANNOT be: this server keeps nothing between calls (no session, no store,
 *  any replica answers any request), so the previous widget only exists on the host side. The delta therefore
 *  travels as a courier result: the model pays for the delta alone, the view recovers the batch that widget was
 *  built from (by renderId — see apps/render/heldBatch.ts), merges, and re-calls this same tool with the whole
 *  thing over the host bridge, never through the model's context, then reports back with ui/update-model-context.
 *
 *  The renderId is the explicit handle the MCP RC asks for in place of implicit session state: the model carries
 *  it, so a patch names the widget it means and any replica can serve it.
 *
 *  Validation is not skipped, only deferred: the re-call carries the full batch, so refs, integrity and the audit
 *  all run exactly as they do on a first render, and their errors reach the model through that report. */
const toPatchResult = (ops: Operation[], renderId: string | undefined): CallToolResult => {
  // A patch is the one call whose emptiness is never intentional: it would travel to the view, merge nothing and
  // re-render the same widget — a silent round trip the model would read as success. Said plainly instead.
  if (ops.length === 0) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            patch: false,
            error: 'A patch carries no operations',
            hint: 'Send the operations that differ from the widget on screen, or drop `patch` to render a new one.'
          })
        }
      ]
    };
  }

  if (renderId === undefined) {
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            patch: false,
            error: 'A patch needs the renderId of the widget it changes',
            hint: 'Pass the renderId the render answered with, or drop `patch` to render a new widget.'
          })
        }
      ]
    };
  }

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify({
          patch: true,
          renderId,
          operations: ops.length,
          note: 'Handed to the widget; it will report what it applied. If nothing reports back, it could not be recovered — re-send the full batch without patch.'
        })
      }
    ],
    structuredContent: { patch: true, renderId, operations: ops }
  };
};

// The handle the model carries between calls. Random per render — any replica can mint one and none has to
// remember it — and kept short, because the model pays for it in every patch. Uniform hex rather than
// Math.random().toString(36), whose length varies and which is not meant to avoid collisions.
const newRenderId = (): string => `r${randomUUID().slice(0, 8)}`;

// The icon fonts are a third of the page shell, so they stay out of it and ride with the renders that need them:
// a widget that authored a fontAwesome element gets them in its result, one that did not never downloads a glyph.
const ICON_TYPE = 'fontAwesome';

const drawsIcons = (offlineData: OfflineDataRaw): boolean =>
  Object.values(offlineData.schema.flat).some(element => element.definition.type === ICON_TYPE);

const toRenderResult = (res: RenderResponse, renderId: string): CallToolResult => {
  if (!res.rendered) {
    return {
      content: [{ type: 'text', text: JSON.stringify({ rendered: false, errors: res.errors, warnings: res.warnings }) }]
    };
  }

  const summary = {
    rendered: true,
    renderId,
    rootRef: res.rootRef,
    elementCount: res.elementCount,
    // The wiring the widget actually stored. The model authored the operations, but only this says what survived
    // them — which is the whole difference between "the flow is on the element I named" and a silent no-op.
    ...(res.interactions ? { interactions: res.interactions } : {}),
    warnings: res.warnings
  };

  return {
    content: [{ type: 'text', text: JSON.stringify(summary) }],
    // `operations` rides along for the view, not the model: it is what a later patch gets merged into. It never
    // reaches the model (structuredContent is delivered to the renderer), so echoing it costs no tokens — and
    // neither does `iconCss`, the font payload the view injects when this widget draws icons.
    structuredContent: {
      ...summary,
      offlineData: res.offlineData,
      operations: res.operations,
      ...(drawsIcons(res.offlineData) ? { iconCss: iconFontCss() } : {})
    }
  };
};

// A read-only, cloud-independent tool: the agent authors a widget as a batch of operations and gets back a
// self-contained offlineData payload the host renders with the Plitzi SDK in offline mode (no space, no backend).
export const renderTool = defineTool({
  name: 'plitzi_render',
  title: 'Render widget',
  description:
    'Show the user a real, rendered UI widget instead of describing one — cards, hero sections, pricing tables, ' +
    'forms, menus, checklists, profiles, galleries. It runs the Plitzi SDK fully offline: no backend, account, or ' +
    'setup. Reach for it whenever a visual layout beats prose: the user asks you to design/build/show something, OR ' +
    'your answer is naturally visual (a recipe → a card, a comparison → a table, steps → a checklist).\n' +
    '\n' +
    'READ the resource plitzi://render/guide first — the element/prop table, the style model and a full worked ' +
    'example: following it is the difference between a widget that renders and repeated failed calls. In short, an ' +
    'ordered list of `operations` builds an element tree under the pre-seeded root page "render":\n' +
    '1. STRUCTURE — one upsertElement builds the whole tree: pageRef:"render" and an element with a nested ' +
    '`children` array, each { ref (unique), type, subType?, props?, style?, children? }.\n' +
    '2. REPEATS — siblings that share a shape and differ only in data (list, steps, cards, table) are one ' +
    'repeatElement { pageRef, ref (wrapper), style, template, items }: the template once, with {{item.field}} ' +
    'placeholders. A list INSIDE each row: repeat:{ items:"{{item.<list>}}", template } on the wrapping node.\n' +
    '3. STYLE — ALL the classes in ONE upsertDefinitions { definitions: { "<class>": { desktop:{ …CSS in kebab-case… ' +
    '} } } }, attached with style:{ base:["<class>"] }. One class per look, not per property.\n' +
    '4. LAYOUT — it renders in a side panel: width is free, HEIGHT is scarce. Put peers (metrics, plans, options) in ' +
    'a wrapping flex row or grid-template-columns:"repeat(auto-fit, minmax(160px, 1fr))"; stack only what reads in ' +
    'order.\n' +
    '5. THEME — the host MAY BE DARK: take colours from its variables with a light-dark() fallback — ' +
    'background-color:"var(--color-background-secondary, light-dark(#ffffff, #1f2430))", ' +
    'color:"var(--color-text-primary, light-dark(#0f172a, #e8eaed))" — and set `color` wherever you set ' +
    '`background-color`.\n' +
    '6. CONTENT — visible copy goes in props.content; a heading\'s level is its subType ("h1".."h6"); image/video ' +
    'take props.src, a real https URL you have seen work. With none, draw a gradient or a small inline <svg> in a ' +
    'blockHtml (no scripts).\n' +
    '\n' +
    'Common types: container, heading, paragraph, text, button, link, image, video, list, listItem, markdown ' +
    '(plitzi://render/types lists every one). Widgets can fetch data (apiContainer), bind it (upsertBinding) and ' +
    'react to clicks (upsertInteractionFlow): plitzi://render/guide/data.\n' +
    'ITERATING — to change a widget you already rendered, call again with patch:true, the `renderId` it answered ' +
    'with, and ONLY the operations that differ. A different subject is a fresh render, without patch: a patch is ' +
    'merged into the previous batch.\n' +
    'Returns a compact summary with the renderId (the widget itself is shown to the user) and, when it has flows, an ' +
    '`interactions` line per flow: the WIRING, not that a click was performed — say what you connected, never that ' +
    'you verified it. On failure it returns teachable errors (path + hint): read them and retry.',
  inputShape: renderShape,
  compactInputShape: { ...renderShape, operations: compactDocumentOperations },
  access: 'read',
  spaceless: true,
  ui: { resourceUri: RENDER_APP_URI },
  run: (input, ctx) =>
    input.patch === true
      ? toPatchResult(input.operations, input.renderId)
      : // The view re-calls a merged patch WITH the id it already holds, so the widget keeps one handle across
        // every iteration; a first render mints one.
        toRenderResult(render(input, { proxy: ctx.proxy }), input.renderId ?? newRenderId())
});
