import { useCallback } from 'react';

import { narrowerVersions } from '../helpers/responsive';
import { variationOf } from '../helpers/variations';

import type { SketchSelection } from '../helpers/selection';
import type { SketchVariation } from '../helpers/variations';
import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { Sketch, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type PageVaryOptions = {
  /** The page selected, if one is. */
  page: SketchPage | undefined;
  sketch: Sketch | undefined;
  pages: Record<string, SketchPage>;
  ordered: readonly SketchPage[];
  space: Pick<SketchSpace, 'colors'>;
  change: (operations: SketchOperation[]) => readonly unknown[];
  setSelection: (selection: SketchSelection) => void;
};

/**
 * Another take on the page selected, made beside it and selected — another colour, mirrored, or its tablet and phone
 * versions — or why it cannot be made.
 */
const usePageVary = ({ page, sketch, pages, ordered, space, change, setSelection }: PageVaryOptions) =>
  useCallback(
    (variation: SketchVariation): string | undefined => {
      if (!page) {
        return undefined;
      }

      if (variation === 'widths') {
        const versions = sketch ? narrowerVersions(page, { sketch, pages }) : undefined;
        if (!versions || versions.ids.length === 0) {
          return 'A phone’s page has no narrower width to be tried at.';
        }

        if (change(versions.operations).length === 0) {
          setSelection({ kind: 'page', pageId: versions.ids[0], nodeIds: [] });
        }

        return undefined;
      }

      const made = variationOf(
        page,
        variation,
        space,
        ordered.map(each => each.title)
      );
      if (!made.ok) {
        return made.reason;
      }

      if (change(made.operations).length === 0) {
        setSelection({ kind: 'page', pageId: made.id, nodeIds: [] });
      }

      return undefined;
    },
    [change, ordered, page, pages, setSelection, sketch, space]
  );

export default usePageVary;
