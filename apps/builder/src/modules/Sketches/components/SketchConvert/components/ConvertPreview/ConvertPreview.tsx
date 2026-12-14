import { useRef } from 'react';

import TransformPreview from '@pmodules/Transformers/TransformPreview';

import useMeasuredWidth from '../../../../hooks/useMeasuredWidth';

import type { Schema, Style } from '@plitzi/sdk-shared';

export type ConvertPreviewProps = {
  preview: { schema: Schema; style: Style; definition: { rootId: string } };
  /** The width it is drawn at: the page's own, a tablet's or a phone's — its media queries answer to it. */
  width: number;
  /**
   * How tall the frame is: a frame is no taller than it is told, and its page is never measured from outside it —
   * the sketch page's height, grown as it narrows, where what sat side by side comes to stand one under another.
   */
  height: number;
};

/**
 * What the page will be, drawn by the space's own renderer in a frame of the width chosen — shrunk to fit when wider
 * than the room, never laid out narrower than it is.
 */
const ConvertPreview = ({ preview, width, height }: ConvertPreviewProps) => {
  const roomRef = useRef<HTMLDivElement>(null);
  const room = useMeasuredWidth(roomRef);
  const scale = room > 0 ? Math.min(1, room / width) : 1;

  return (
    <div ref={roomRef} className="bg-ui-backdrop flex min-h-0 grow justify-center overflow-auto p-4">
      <div
        className="border-ui-line bg-ui-panel flex shrink-0 origin-top overflow-hidden rounded border shadow-sm"
        style={{ width, height, transform: `scale(${String(scale)})` }}
      >
        <TransformPreview preview={preview} />
      </div>
    </div>
  );
};

export default ConvertPreview;
