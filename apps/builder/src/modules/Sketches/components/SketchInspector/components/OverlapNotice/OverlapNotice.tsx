import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo } from 'react';

import { sketchClearSpot, sketchPageOverlaps } from '@plitzi/sdk-authoring';
import Notice from '@pmodules/App/components/Notice';

import type { Sketch, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type OverlapNoticeProps = {
  page: SketchPage;
  sketch: Sketch;
  pages: Record<string, SketchPage>;
  change: (operations: SketchOperation[]) => void;
};

/**
 * Said when a page sits on another — or on the page drawn around a part — with the move that takes it clear: on purpose
 * it stays, by mistake one press moves it.
 */
const OverlapNotice = ({ page, sketch, pages, change }: OverlapNoticeProps) => {
  const overlaps = useMemo(() => sketchPageOverlaps({ sketch, pages }, page.id), [page.id, pages, sketch]);

  const handleMove = useCallback(() => {
    const spot = sketchClearSpot({ sketch, pages }, page, page.source, page.id);
    change([{ op: 'updatePage', pageId: page.id, x: Math.round(spot.x), y: Math.round(spot.y) }]);
  }, [change, page, pages, sketch]);

  if (overlaps.length === 0) {
    return null;
  }

  return (
    <Notice tone="caution">
      <span className="flex flex-col items-start gap-1">
        {`It sits on ${overlaps.map(each => `“${each.title}”`).join(', ')}.`}
        <Button size="xs" intent="secondary" onClick={handleMove}>
          Move it clear
        </Button>
      </span>
    </Notice>
  );
};

export default OverlapNotice;
