import { useCallback } from 'react';

import useSketchFetch from './useSketchFetch';
import { drawingAnswer } from '../helpers/api';
import { writePrintView } from '../helpers/print';

import type { SketchDrawing } from '../helpers/api';

/**
 * A page of a sketch, a flow or the whole sketch as a PDF (RFC 0022 § Exporting): each page drawn by the space's own
 * renderer, a sheet each, in the browser's print view. What it answers is why it could not, or nothing.
 */
const useExportPdf = () => {
  const fetcher = useSketchFetch();

  return useCallback(
    async (sketchId: string, title: string, pageIds: readonly string[]): Promise<string | undefined> => {
      // Opened in the click itself: a window opened after the answer is one the browser blocks.
      const target = window.open('', '_blank');
      if (!target) {
        return 'The browser blocked the print view: allow pop-ups for the builder.';
      }

      const drawings: SketchDrawing[] = [];
      for (const pageId of pageIds) {
        const drawn = await drawingAnswer(fetcher, sketchId, pageId);
        if (!drawn.ok) {
          target.close();

          return drawn.reason;
        }

        drawings.push(drawn.value);
      }

      writePrintView(target, title, drawings);

      return undefined;
    },
    [fetcher]
  );
};

export default useExportPdf;
