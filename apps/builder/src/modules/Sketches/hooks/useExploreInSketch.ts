import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback } from 'react';

import { sketchNodesFromSpace, sketchTakenOf } from '@plitzi/sdk-authoring';
import { descendants } from '@plitzi/sdk-schema';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import useSketchFetch from './useSketchFetch';
import useSketchSpace from './useSketchSpace';
import { createSketchAnswer, writeSketchAnswer } from '../helpers/api';
import { pageWidthOf } from '../helpers/convert';
import { newSketchNodeId } from '../helpers/ids';
import { measureInCanvas, placeOnPage } from '../helpers/measure';

import type { SketchPageSource } from '@plitzi/sdk-shared/sketch';

/** Where a page of the space is drawn into when no sketch is open. */
const EXPLORATIONS = 'Explorations';

/**
 * "Explore in a sketch" (RFC 0022): a page of the space, or a container of one, drawn into a sketch as the canvas shows
 * it — into the sketch open, or a new one — and that sketch opened on it. The space is untouched. What it answers is
 * why it could not, or nothing.
 */
const useExploreInSketch = () => {
  const fetcher = useSketchFetch();
  const space = useSketchSpace();
  const getSchema = useBuilderStoreGetter('schema');
  const getDisplayMode = useBuilderStoreGetter('displayMode');
  const { openPanel } = use(SidebarPanelContext);
  const [opened, setOpened] = useStorage<string>('builder-state.sketches.open', '');

  return useCallback(
    async (elementId: string, pageId: string, canvas: Document): Promise<string | undefined> => {
      const { flat } = getSchema();
      const measured = measureInCanvas(canvas, flat, elementId, pageId, space.colors);
      const isPage = elementId === pageId;
      const sketchPageId = newSketchNodeId('page');
      const drawn = sketchNodesFromSpace({ flat, rootId: elementId, pageId: sketchPageId, measured });
      if (drawn.nodes.length === 0) {
        return 'Nothing of it is drawn on the canvas to take: open the page and try again.';
      }

      const place = isPage ? undefined : placeOnPage(canvas, elementId, pageId);
      if (!isPage && !place) {
        return 'The part is not on the canvas: open its page and try again.';
      }

      const taken = sketchTakenOf(flat, [elementId, ...descendants(flat, elementId)], drawn.nodes, Date.now());
      const source: SketchPageSource = place
        ? { kind: 'space-part', pageId, elementId, ...place, taken }
        : { kind: 'space-page', pageId, taken };
      // A page by its name ("Home"), an element by its label in the tree.
      const label = (id: string): string => {
        const named = Object.hasOwn(flat, id) ? flat[id] : undefined;
        const name = named?.attributes.name;
        const pageName = id === pageId && typeof name === 'string' && name !== '' ? name : undefined;

        return pageName ?? (named?.definition.label || id);
      };

      const title = (isPage ? label(pageId) : `${label(elementId)} — ${label(pageId)}`).slice(0, 120);

      let sketchId = opened;
      if (!sketchId) {
        const made = await createSketchAnswer(fetcher, EXPLORATIONS, []);
        if (!made.ok) {
          return made.reason;
        }

        sketchId = made.value.sketch.id;
      }

      const written = await writeSketchAnswer(fetcher, sketchId, [
        {
          op: 'addPage',
          id: sketchPageId,
          title,
          breakpoint: pageWidthOf(getDisplayMode()),
          width: drawn.width,
          height: drawn.height,
          source
        },
        { op: 'put', pageId: sketchPageId, nodes: drawn.nodes }
      ]);
      if (!written.ok) {
        return written.reason;
      }

      setOpened(sketchId);
      openPanel('sketches');

      return undefined;
    },
    [fetcher, getDisplayMode, getSchema, openPanel, opened, setOpened, space.colors]
  );
};

export default useExploreInSketch;
