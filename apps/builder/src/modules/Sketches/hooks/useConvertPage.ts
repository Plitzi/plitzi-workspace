import { use, useCallback } from 'react';

import { SpaceRefusedError, authorSnippet } from '@plitzi/sdk-authoring';
import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { pageFormSchema } from '@pmodules/App/models/PageForm';
import CommentsContext from '@pmodules/Comments/CommentsContext';

import { authoringIn, insertionOf, takenBy } from '../helpers/convert';
import { whenHolds } from '../helpers/wait';

import type { SketchDocument } from './useSketchDocument';
import type { SketchConversion } from '@plitzi/sdk-authoring';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type ConvertRequest = {
  sketchId: string;
  page: SketchPage;
  conversion: SketchConversion;
  names: { name: string; slug: string; id: string };
  /** The tokens tried on the page the person takes into the space, by name. */
  tries: Readonly<Record<string, string>>;
  /** Whether the page's open threads follow it. */
  comments: boolean;
};

export type ConvertOutcome =
  { done: true; spacePageId: string; threadsMoved: number; imagesToSet: number } | { done: false; reason: string };

/**
 * A sketch's page made a page of the space, as the person chose: the page made, what converts
 * written into it as one snippet, the tokens they took changed, the sketch's page marked converted and its open
 * threads moved onto the elements they were on. Each step said if it cannot be done; nothing is half-written past the
 * page itself, which the person then sees as it is.
 */
const useConvertPage = (document: Pick<SketchDocument, 'change'>) => {
  const { eventBridge } = use(EventBridgeContext);
  const { followSketchPage } = use(CommentsContext);
  const getSchema = useBuilderStoreGetter('schema');
  const getSchemaStyle = useBuilderStoreGetter('style');

  return useCallback(
    async ({ sketchId, page, conversion, names, tries, comments }: ConvertRequest): Promise<ConvertOutcome> => {
      const checked = pageFormSchema.safeParse({ ...names, pageFolder: '' });
      if (!checked.success) {
        return {
          done: false,
          reason: `The page's name is 3 to 20 characters, its address letters, digits and hyphens: ${checked.error.issues
            .map(issue => `${issue.path.join('.')} ${issue.message}`)
            .join('; ')}`
        };
      }

      const taken = takenBy(getSchema());
      if (taken.slugs.has(names.slug) || taken.ids.has(names.id)) {
        return {
          done: false,
          reason: `A page of the space already answers at /${names.slug} or is named ${names.id}.`
        };
      }

      let authored;
      try {
        authored = authorSnippet(conversion.snippet, authoringIn(getSchemaStyle())).snippet;
      } catch (error) {
        return { done: false, reason: error instanceof SpaceRefusedError ? error.message : String(error) };
      }

      await eventBridge.emit('main', 'schemaAddPage', { ...names, pageFolder: '' });
      if (!(await whenHolds(() => Object.hasOwn(getSchema().flat, names.id)))) {
        return { done: false, reason: 'The page could not be made: nothing of the sketch was written.' };
      }

      const insertion = insertionOf(authored, names.id);
      if (!insertion) {
        return { done: false, reason: 'The page was made empty: what converts held no element.' };
      }

      await eventBridge.emit(
        'main',
        'schemaAddSnippet',
        names.id,
        insertion.baseElement,
        'inside',
        insertion.elements,
        { platform: authored.style.platform, variables: authored.style.variables },
        authored.schema.variables
      );
      // The snippet is in once the page holds something: a name the space renamed is found under it all the same.
      await whenHolds(() => {
        const { flat } = getSchema();

        return Object.hasOwn(flat, names.id) && (flat[names.id].definition.items?.length ?? 0) > 0;
      });
      for (const [name, value] of Object.entries(tries)) {
        await eventBridge.emit('main', 'styleUpdateVariable', 'color', name, value);
      }

      document.change([{ op: 'converted', pageId: page.id, spacePageId: names.id }]);

      // Only to an element that is there: one the space had to rename as it took the snippet keeps its threads back.
      const flat = getSchema().flat;
      const elements = Object.fromEntries(
        Object.entries(conversion.elements).filter(
          ([, elementId]) => Object.hasOwn(flat, elementId) && flat[elementId].definition.rootId === names.id
        )
      );
      const threadsMoved = comments
        ? ((await followSketchPage({ sketchId, pageId: page.id, spacePageId: names.id, elements })) ?? 0)
        : 0;

      return { done: true, spacePageId: names.id, threadsMoved, imagesToSet: conversion.imagesToSet.length };
    },
    [document, eventBridge, followSketchPage, getSchema, getSchemaStyle]
  );
};

export default useConvertPage;
