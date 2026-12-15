import { useCallback, useState } from 'react';

import { SKETCH_BLOCKS } from '@plitzi/sdk-authoring';

import GapButton from './components/GapButton';
import { BAND_GAPS_APART, bandGaps, blockInserted } from '../../../../helpers/bands';
import useSketchSpace from '../../../../hooks/useSketchSpace';
import BlockPicker from '../../../BlockPicker';

import type { SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type BandGapsProps = {
  page: SketchPage;
  zoom: number;
  onChange: (operations: SketchOperation[]) => void;
  onSelect: (pageId: string, nodeIds: readonly string[], additive: boolean) => void;
};

/**
 * A selected page's "+" between its bands — at its top, between each two, under the last: a block of the library put
 * there in the space's colours, what is under it moved down to make room.
 */
const BandGaps = ({ page, zoom, onChange, onSelect }: BandGapsProps) => {
  const space = useSketchSpace();
  const [openAt, setOpenAt] = useState<number>();

  const handleOpen = useCallback((y: number) => setOpenAt(current => (current === y ? undefined : y)), []);

  const handleClose = useCallback(() => setOpenAt(undefined), []);

  const handlePick = useCallback(
    (blockId: string) => {
      const block = SKETCH_BLOCKS.find(each => each.id === blockId);
      if (!block || openAt === undefined) {
        return;
      }

      const put = blockInserted(page, block, space, openAt);
      onChange(put.operations);
      onSelect(page.id, [put.id], false);
      setOpenAt(undefined);
    },
    [onChange, onSelect, openAt, page, space]
  );

  return (
    <>
      {bandGaps(page, BAND_GAPS_APART / zoom).map(y => (
        <GapButton key={y} y={y} x={page.width / 2} zoom={zoom} open={openAt === y} onOpen={handleOpen} />
      ))}
      {openAt !== undefined && (
        <div
          className="absolute"
          style={{
            left: page.width / 2,
            top: openAt,
            transform: `translate(-50%, ${String(18 / zoom)}px) scale(${String(1 / zoom)})`,
            transformOrigin: 'top center',
            zIndex: 2147483000
          }}
        >
          <BlockPicker label="Put a block here" blocks={SKETCH_BLOCKS} onPick={handlePick} onClose={handleClose} />
        </div>
      )}
    </>
  );
};

export default BandGaps;
