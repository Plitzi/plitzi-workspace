import { use, useCallback } from 'react';

import { SpaceRefusedError, authorSnippet, sketchTakenOf, sketchWriteBack } from '@plitzi/sdk-authoring';
import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { descendants } from '@plitzi/sdk-schema';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';

import { authoringIn, displayModeOf, insertionOf } from '../helpers/convert';
import { takenTreeOf } from '../helpers/trees';
import { whenHolds } from '../helpers/wait';

import type { SketchDocument } from './useSketchDocument';
import type { TakenSource } from '../helpers/trees';
import type { SketchConvertOptions, SketchWriteBack } from '@plitzi/sdk-authoring';
import type { DisplayMode, Element, EventBridgeEvent } from '@plitzi/sdk-shared';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

const ownClass = (elementId: string): string => `${elementId}--own`;

/**
 * A sketch's page written back to the page, the part or the component it was taken from, where it changed: the plan sdk-authoring makes, done through the builder's own writes — each an undoable change of the space,
 * told to the other editors — then the sketch's page marked written, with what is taken now.
 */
const useWriteBack = (document: Pick<SketchDocument, 'change'>) => {
  const { eventBridge } = use(EventBridgeContext);
  const getSchema = useBuilderStoreGetter('schema');
  const getStyle = useBuilderStoreGetter('style');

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
      const tree = takenTreeOf(getSchema(), source);
      if (!tree) {
        return 'What it was taken from is no longer in the space: make it a page instead.';
      }

      const { flat, rootId, treeRootId } = tree;
      // Read again after each write: the tree is the space's as it is now, the component's included.
      const now = (): Readonly<Record<string, Element>> => takenTreeOf(getSchema(), source)?.flat ?? {};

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
          authored = authorSnippet(
            { name: spec.id ?? 'part', description: 'From a sketch', classes, root: spec },
            authoringIn(getStyle())
          ).snippet;
        } catch (error) {
          return error instanceof SpaceRefusedError ? error.message : String(error);
        }

        const insertion = insertionOf(authored, treeRootId);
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
          const current = now();
          const from = Object.hasOwn(current, id) ? current[id].definition.parentId : undefined;
          if (from) {
            await emit('schemaMoveElement', from, elementId, id, 'inside');
          }
        }
      }

      await writeLooks(now(), plan.looks, displayModeOf(page.breakpoint));
      await whenHolds(() => plan.removed.every(id => !Object.hasOwn(now(), id)));

      const after = now();
      const taken = sketchTakenOf(
        after,
        [rootId, ...descendants(after, rootId)],
        Object.values(page.nodes),
        Date.now()
      );
      document.change([{ op: 'converted', pageId: page.id, ...tree.into, taken }]);

      return undefined;
    },
    [document, emit, getSchema, getStyle, writeLooks]
  );
};

export default useWriteBack;
