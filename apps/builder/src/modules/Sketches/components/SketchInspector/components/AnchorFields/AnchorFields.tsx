import { useCallback } from 'react';

import { anchorChoicesOf, anchorWith, holderSizeOf } from '../../../../helpers/anchors';
import ChoiceField from '../ChoiceField';

import type { SketchIssue, SketchNode, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type AnchorFieldsProps = {
  page: SketchPage;
  node: SketchNode;
  change: (operations: SketchOperation[]) => readonly SketchIssue[];
  onDone: () => void;
};

/**
 * How a layer or an object follows its page, or the free layer it is in, as that is resized: across and down. Nothing
 * for one an arranged layer places.
 */
const AnchorFields = ({ page, node, change, onDone }: AnchorFieldsProps) => {
  const holder = holderSizeOf(page, node);

  const handleChange = useCallback(
    (axis: string, value: string) => {
      if (axis !== 'x' && axis !== 'y') {
        return;
      }

      change([{ op: 'update', pageId: page.id, id: node.id, anchor: anchorWith(node.anchor, axis, value) }]);
      onDone();
    },
    [change, node.anchor, node.id, onDone, page.id]
  );

  if (!holder) {
    return null;
  }

  return (
    <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-1">
      <ChoiceField
        name="x"
        label="Follows the width"
        value={node.anchor?.x ?? ''}
        options={anchorChoicesOf('x', node, holder)}
        onChange={handleChange}
      />
      <ChoiceField
        name="y"
        label="Follows the height"
        value={node.anchor?.y ?? ''}
        options={anchorChoicesOf('y', node, holder)}
        onChange={handleChange}
      />
    </div>
  );
};

export default AnchorFields;
