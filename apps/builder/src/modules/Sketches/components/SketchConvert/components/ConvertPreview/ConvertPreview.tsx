import { useMemo, useRef } from 'react';

import { loggerMiddleware as loggerMw } from '@plitzi/nexus';
import { StoreProvider } from '@plitzi/nexus/react';
import { createStoreDevToolsLogger } from '@plitzi/sdk-shared/devTools';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import BuilderAreaPreview from '@pmodules/Builder/components/BuilderAreaPreview';

import useMeasuredWidth from '../../../../hooks/useMeasuredWidth';

import type { BuilderState, Schema, Style } from '@plitzi/sdk-shared';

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
  // The space's pages, as the store it is drawn from holds them: a link reads its page's path off them, and without
  // them every link of the preview broke ("Something broke!").
  const [[pageDefinitions]] = useBuilderStore(['pageDefinitions']);
  const storeValue = useMemo(
    () => ({ schema: preview.schema, style: preview.style, pageDefinitions }),
    [pageDefinitions, preview.schema, preview.style]
  );

  return (
    <div ref={roomRef} className="bg-ui-backdrop flex min-h-0 grow justify-center overflow-auto p-4">
      <div
        className="border-ui-line bg-ui-panel flex shrink-0 origin-top overflow-hidden rounded border shadow-sm"
        style={{ width, height, transform: `scale(${String(scale)})` }}
      >
        <div className="flex w-full grow overflow-y-auto">
          <StoreProvider
            value={storeValue}
            middlewares={[loggerMw(createStoreDevToolsLogger<BuilderState>('sketch-convert-preview'))]}
          >
            <BuilderAreaPreview id={preview.definition.rootId} previewMode className="min-h-full w-full" />
          </StoreProvider>
        </div>
      </div>
    </div>
  );
};

export default ConvertPreview;
