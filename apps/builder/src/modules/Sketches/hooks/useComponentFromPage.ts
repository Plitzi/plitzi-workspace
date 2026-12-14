import { use, useCallback, useMemo } from 'react';

import { SpaceRefusedError, authorSnippet } from '@plitzi/sdk-authoring';
import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { emptyComponent } from '@pmodules/Components/helpers';

import { authoringIn, insertionOf } from '../helpers/convert';
import { whenHolds } from '../helpers/wait';

import type { SketchDocument } from './useSketchDocument';
import type { SketchConversion } from '@plitzi/sdk-authoring';
import type { Snippet, SpaceComponent, Style } from '@plitzi/sdk-shared';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type ComponentOutcome =
  { done: true; componentId: string; imagesToSet: number } | { done: false; reason: string };

export type ComponentFromPage = {
  /** A new component of the space, made of what converts. */
  make: (page: SketchPage, conversion: SketchConversion, label: string) => Promise<ComponentOutcome>;
  /** A component of the space, what it holds replaced by what converts — the same component, so every place shows it. */
  replace: (page: SketchPage, conversion: SketchConversion, componentId: string) => Promise<ComponentOutcome>;
};

/** What converts, authored as the space takes a snippet — or why it cannot be. */
const authorOf = (conversion: SketchConversion, style: Pick<Style, 'platform'>): Snippet | string => {
  try {
    return authorSnippet(conversion.snippet, authoringIn(style)).snippet;
  } catch (error) {
    return error instanceof SpaceRefusedError ? error.message : String(error);
  }
};

/**
 * A sketch's page made a component of the space, as the person chose: a new one, or an existing one whose content it
 * becomes — through the builder's own writes, each an undoable change told to the other editors — then the sketch's
 * page marked as made into it. Writing back only what changed, to the component it was taken from, is `useWriteBack`'s.
 */
const useComponentFromPage = (document: Pick<SketchDocument, 'change'>): ComponentFromPage => {
  const { eventBridge } = use(EventBridgeContext);
  const { componentDefinitions } = use(ComponentContext);
  const getSchema = useBuilderStoreGetter('schema');
  const getStyle = useBuilderStoreGetter('style');

  const componentOf = useCallback(
    (componentId: string): SpaceComponent | undefined => {
      const { components } = getSchema();

      return Object.hasOwn(components, componentId) ? components[componentId] : undefined;
    },
    [getSchema]
  );

  /** What converts, put inside the component's root: the snippet's names fitted to the space as any snippet's are. */
  const fill = useCallback(
    async (page: SketchPage, authored: Snippet, conversion: SketchConversion, component: SpaceComponent) => {
      const insertion = insertionOf(authored, component.rootId);
      if (!insertion) {
        return { done: false, reason: 'What converts held no element: nothing was written.' } as const;
      }

      await eventBridge.emit(
        'main',
        'schemaAddSnippet',
        component.rootId,
        insertion.baseElement,
        'inside',
        insertion.elements,
        { platform: authored.style.platform, variables: authored.style.variables },
        authored.schema.variables
      );
      await whenHolds(() => {
        const now = componentOf(component.id);

        return (now?.flat[now.rootId].definition.items?.length ?? 0) > 0;
      });
      document.change([{ op: 'converted', pageId: page.id, componentId: component.id }]);

      return { done: true, componentId: component.id, imagesToSet: conversion.imagesToSet.length } as const;
    },
    [componentOf, document, eventBridge]
  );

  const make = useCallback(
    async (page: SketchPage, conversion: SketchConversion, label: string): Promise<ComponentOutcome> => {
      const name = label.trim();
      if (name === '') {
        return { done: false, reason: 'Name the component.' };
      }

      const authored = authorOf(conversion, getStyle());
      if (typeof authored === 'string') {
        return { done: false, reason: authored };
      }

      const component = emptyComponent(name, getSchema(), componentDefinitions.current.container);
      await eventBridge.emit('main', 'schemaAddComponent', { ...component, slots: [] });
      if (!(await whenHolds(() => componentOf(component.id) !== undefined))) {
        return { done: false, reason: 'The component could not be made: nothing of the sketch was written.' };
      }

      return fill(page, authored, conversion, component);
    },
    [componentDefinitions, componentOf, eventBridge, fill, getSchema, getStyle]
  );

  const replace = useCallback(
    async (page: SketchPage, conversion: SketchConversion, componentId: string): Promise<ComponentOutcome> => {
      const component = componentOf(componentId);
      if (!component) {
        return { done: false, reason: `The space has no component "${componentId}" any more.` };
      }

      // A slot is where each instance puts its own children: what it holds cannot be replaced from a drawing.
      if ((component.slots ?? []).length > 0) {
        return {
          done: false,
          reason: `“${component.label ?? componentId}” declares slots, which its instances fill: explore it in a sketch and write the changes back to it, or make a new component.`
        };
      }

      const authored = authorOf(conversion, getStyle());
      if (typeof authored === 'string') {
        return { done: false, reason: authored };
      }

      for (const itemId of component.flat[component.rootId].definition.items ?? []) {
        await eventBridge.emit('main', 'schemaRemoveElement', itemId);
      }

      await whenHolds(() => {
        const now = componentOf(componentId);

        return (now?.flat[now.rootId].definition.items?.length ?? 1) === 0;
      });

      return fill(page, authored, conversion, component);
    },
    [componentOf, eventBridge, fill, getStyle]
  );

  return useMemo(() => ({ make, replace }), [make, replace]);
};

export default useComponentFromPage;
