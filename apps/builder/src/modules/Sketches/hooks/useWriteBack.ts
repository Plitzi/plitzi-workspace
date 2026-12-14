import { use, useCallback } from 'react';

import { SpaceRefusedError, authorSnippet, sketchTakenOf, sketchWriteBack } from '@plitzi/sdk-authoring';
import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { descendants } from '@plitzi/sdk-schema';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';

import { displayModeOf, insertionOf } from '../helpers/convert';
import { whenHolds } from '../helpers/wait';

import type { SketchDocument } from './useSketchDocument';
import type { SketchConvertOptions, SketchWriteBack } from '@plitzi/sdk-authoring';
import type { DisplayMode, Element, EventBridgeEvent } from '@plitzi/sdk-shared';
import type { SketchPage, SketchPageSource } from '@plitzi/sdk-shared/sketch';

export type TakenSource = Extract<SketchPageSource, { kind: 'space-page' | 'space-part' }>;

/** The element a sketch page taken from the space writes back to: the page, or the part. */
export const writtenTo = (source: TakenSource): string =>
  source.kind === 'space-part' ? source.elementId : source.pageId;

const ownClass = (elementId: string): string => `${elementId}--own`;

/**
 * A sketch's page written back to the page or the part it was taken from, where it changed (RFC 0022 § Replace a
 * page): the plan sdk-authoring makes, done through the builder's own writes — each an undoable change of the space,
 * told to the other editors — then the sketch's page marked written, with what is taken now.
 */
const useWriteBack = (document: Pick<SketchDocument, 'change'>) => {
  const { eventBridge } = use(EventBridgeContext);
  const getSchema = useBuilderStoreGetter('schema');

  const emit = useCallback(
    (event: EventBridgeEvent, ...data: unknown[]) => eventBridge.emit('main', event, ...data),
    [eventBridge]
  );

  const writeLooks = useCallback(
    async (flat: Readonly<Record<string, Element>>, looks: SketchWriteBack['looks'], mode: DisplayMode) => {
      for (const { elementId, css } of looks) {
        const name = ownClass(elementId);
        // Authoring expands the rules into what the style editor reads back, as every class is written.
        const authored = authorSnippet({
          name,
          description: 'Its own look',
          classes: { [name]: css },
          root: { type: 'container', id: 'own', class: [name] }
        });
        const item = Object.hasOwn(authored.snippet.style.platform.desktop, name)
          ? authored.snippet.style.platform.desktop[name]
          : undefined;
        const rules = (item && Object.hasOwn(item.attributes, 'base') ? item.attributes.base.default : undefined) ?? {};
        // At the width the page was drawn at: a phone's look is the page's at its mobile breakpoint.
        await emit('styleAddSelector', mode, name, 'class', undefined, rules, { styleSelector: 'base' });
        await emit('styleUpdateSelector', mode, name, undefined, rules, { styleSelector: 'base' });
        const element = flat[elementId];
        const base = element.definition.styleSelectors.base.split(/\s+/).filter(each => each !== '');
        if (!base.includes(name)) {
          await emit('schemaUpdateElement', {
            ...element,
            definition: {
              ...element.definition,
              styleSelectors: { ...element.definition.styleSelectors, base: [...base, name].join(' ') }
            }
          });
        }
      }
    },
    [emit]
  );

  return useCallback(
    async (
      page: SketchPage,
      source: TakenSource,
      convert: Pick<SketchConvertOptions, 'spaceClasses' | 'spaceVariables' | 'linkTargets'>
    ): Promise<string | undefined> => {
      const rootId = writtenTo(source);
      const { flat } = getSchema();
      if (!Object.hasOwn(flat, rootId)) {
        return 'What it was taken from is no longer in the space: make it a page instead.';
      }

      const plan = sketchWriteBack({ page, flat, rootId, taken: source.taken, convert });
      for (const { elementId, set } of plan.attributes) {
        await emit('schemaUpdateElement', {
          ...flat[elementId],
          attributes: { ...flat[elementId].attributes, ...set }
        });
      }

      for (const elementId of plan.removed) {
        await emit('schemaRemoveElement', elementId);
      }

      for (const { parentId, beforeId, spec, classes } of plan.added) {
        let authored;
        try {
          authored = authorSnippet({
            name: spec.id ?? 'part',
            description: 'From a sketch',
            classes,
            root: spec
          }).snippet;
        } catch (error) {
          return error instanceof SpaceRefusedError ? error.message : String(error);
        }

        const insertion = insertionOf(authored, source.pageId);
        if (insertion) {
          insertion.baseElement.definition.parentId = parentId;
          await emit(
            'schemaAddSnippet',
            beforeId ?? parentId,
            insertion.baseElement,
            beforeId ? 'before' : 'inside',
            insertion.elements,
            { platform: authored.style.platform, variables: authored.style.variables },
            authored.schema.variables
          );
        }
      }

      for (const { elementId, items } of plan.orders) {
        for (const id of items) {
          const now = getSchema().flat;
          const from = Object.hasOwn(now, id) ? now[id].definition.parentId : undefined;
          if (from) {
            await emit('schemaMoveElement', from, elementId, id, 'inside');
          }
        }
      }

      await writeLooks(getSchema().flat, plan.looks, displayModeOf(page.breakpoint));
      await whenHolds(() => plan.removed.every(id => !Object.hasOwn(getSchema().flat, id)));

      const after = getSchema().flat;
      const taken = sketchTakenOf(
        after,
        [rootId, ...descendants(after, rootId)],
        Object.values(page.nodes),
        Date.now()
      );
      document.change([{ op: 'converted', pageId: page.id, spacePageId: source.pageId, taken }]);

      return undefined;
    },
    [document, emit, getSchema, writeLooks]
  );
};

export default useWriteBack;
