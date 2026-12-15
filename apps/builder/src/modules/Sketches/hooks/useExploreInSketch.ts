import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useMemo } from 'react';

import { sketchNodesFromSpace, sketchTakenOf } from '@plitzi/sdk-authoring';
import { descendants } from '@plitzi/sdk-schema';
import { useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { SKETCH_OPEN_KEY } from '@pmodules/App/helpers/activeView';
import SidebarPanelContext from '@pmodules/App/SidebarPanelContext';

import useSketchFetch from './useSketchFetch';
import useSketchSpace from './useSketchSpace';
import { createSketchAnswer, writeSketchAnswer } from '../helpers/api';
import { pageWidthOf } from '../helpers/convert';
import { newSketchNodeId } from '../helpers/ids';
import { componentNodes, measureInCanvas, placeOnPage } from '../helpers/measure';

import type { SketchFromSpace } from '@plitzi/sdk-authoring';
import type { SketchPageSource } from '@plitzi/sdk-shared/sketch';

/** Where a page of the space is drawn into when no sketch is open. */
const EXPLORATIONS = 'Explorations';

export type ExploreInSketch = {
  /** A page of the space, or a container of one. */
  explore: (elementId: string, pageId: string, canvas: Document) => Promise<string | undefined>;
  /**
   * A component of the space, as the canvas draws it — wherever an instance of it is, or open on its own: its elements
   * carry its root wherever they are drawn.
   */
  exploreComponent: (componentId: string, canvas: Document) => Promise<string | undefined>;
};

/**
 * "Explore in a sketch": a page of the space, a container of one, or a component, drawn into a sketch as the canvas
 * shows it — into the sketch open, or a new one — and that sketch opened on it. The space is untouched. What each
 * answers is why it could not, or nothing.
 */
const useExploreInSketch = (): ExploreInSketch => {
  const fetcher = useSketchFetch();
  const space = useSketchSpace();
  const getSchema = useBuilderStoreGetter('schema');
  const getDisplayMode = useBuilderStoreGetter('displayMode');
  const { openPanel } = use(SidebarPanelContext);
  const [opened, setOpened] = useStorage<string>(SKETCH_OPEN_KEY, '');

  /** What was drawn, written into the sketch open (or a new one) as a page of it, and the sketch opened. */
  const drawInto = useCallback(
    async (
      title: string,
      drawn: SketchFromSpace,
      sketchPageId: string,
      source: SketchPageSource
    ): Promise<string | undefined> => {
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
    [fetcher, getDisplayMode, openPanel, opened, setOpened]
  );

  const explore = useCallback(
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

      return drawInto(title, drawn, sketchPageId, source);
    },
    [drawInto, getSchema, space.colors]
  );

  const exploreComponent = useCallback(
    async (componentId: string, canvas: Document): Promise<string | undefined> => {
      const { components } = getSchema();
      const component = Object.hasOwn(components, componentId) ? components[componentId] : undefined;
      if (!component) {
        return `The space has no component "${componentId}".`;
      }

      const { flat, rootId } = component;
      const find = componentNodes(canvas, rootId);
      if (!find) {
        return 'The component is not drawn on the canvas: open a page that places it, or the component itself.';
      }

      const measured = measureInCanvas(canvas, flat, rootId, rootId, space.colors, find);
      const sketchPageId = newSketchNodeId('page');
      const drawn = sketchNodesFromSpace({ flat, rootId, pageId: sketchPageId, measured });
      if (drawn.nodes.length === 0) {
        return 'The component is not drawn on the canvas: open a page that places it, or the component itself.';
      }

      const taken = sketchTakenOf(flat, [rootId, ...descendants(flat, rootId)], drawn.nodes, Date.now());
      const title = `Component ${component.label || componentId}`.slice(0, 120);

      return drawInto(title, drawn, sketchPageId, { kind: 'space-component', componentId, taken });
    },
    [drawInto, getSchema, space.colors]
  );

  return useMemo(() => ({ explore, exploreComponent }), [explore, exploreComponent]);
};

export default useExploreInSketch;
