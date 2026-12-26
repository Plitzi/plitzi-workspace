import { use, useCallback, useEffect, useState } from 'react';

import TestStudioContext from './TestStudioContext';
import { thumbnailOf } from './thumbnail';

import type { PagePicture } from './pagePicture';
import type { Piece } from './thumbnail';

/** The images made of each picture, by their size: gone with it. One that could not be made is not tried again. */
const made = new WeakMap<PagePicture, Map<string, string | undefined>>();

/** One is made at a time: each takes the page's own thread for a moment. */
let last: Promise<unknown> = Promise.resolve();

const idle = (): Promise<void> =>
  new Promise(resolve => {
    // Not in every browser.
    const ask = (window as { requestIdleCallback?: Window['requestIdleCallback'] }).requestIdleCallback;
    if (ask) {
      ask(() => resolve(), { timeout: 2000 });
    } else {
      setTimeout(resolve, 50);
    }
  });

/**
 * The image of a small picture, once there is one: made from the frame that shows it, given as it is drawn (`onDrawn`),
 * when the browser has nothing better to do — never while a test plays, which is what the page is busy with.
 */
const useThumbnail = (picture: PagePicture, piece: Piece | undefined) => {
  const playing = use(TestStudioContext).mode === 'playing';
  const [frame, setFrame] = useState<HTMLIFrameElement>();
  const [, setMade] = useState(0);
  const size = piece ? `${String(piece.width)}x${String(piece.height)}` : '';
  const image = made.get(picture)?.get(size);
  const tried = made.get(picture)?.has(size) === true;

  useEffect(() => {
    if (!piece || !frame || playing || tried) {
      return undefined;
    }

    let wanted = true;
    const isWanted = () => wanted;
    const make = async () => {
      await idle();
      if (!isWanted() || !frame.isConnected) {
        return;
      }

      const thumbnail = await thumbnailOf(frame, piece);
      const sizes = made.get(picture) ?? new Map<string, string | undefined>();
      made.set(picture, sizes.set(size, thumbnail));
      if (isWanted()) {
        setMade(count => count + 1);
      }
    };
    last = last.then(make);

    return () => {
      wanted = false;
    };
  }, [frame, picture, piece, playing, size, tried]);

  const onDrawn = useCallback((drawn: HTMLIFrameElement) => setFrame(drawn), []);

  return { image, onDrawn };
};

export default useThumbnail;
