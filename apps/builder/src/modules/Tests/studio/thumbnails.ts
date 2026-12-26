import { thumbnailOf } from './thumbnail';

import type { PagePicture } from './pagePicture';
import type { Piece } from './thumbnail';

/** The image made of each picture: gone with it. One that could not be made is not tried again. */
const made = new WeakMap<PagePicture, string | undefined>();

/** One is made at a time: each takes the page's own thread for a moment. */
let last: Promise<unknown> = Promise.resolve();
let waiting = 0;

const listeners = new Set<() => void>();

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

export const thumbnailFor = (picture: PagePicture): string | undefined => made.get(picture);

export const wasTried = (picture: PagePicture): boolean => made.has(picture);

export const setThumbnail = (picture: PagePicture, image: string | undefined): void => void made.set(picture, image);

/** Told once those asked for are made — all of them, not each. */
export const onThumbnailsMade = (listener: () => void): (() => void) => {
  listeners.add(listener);

  return () => void listeners.delete(listener);
};

/** The image of a picture made from the frame that shows it, when the browser is idle; unless no longer `wanted`. */
export const makeThumbnail = (
  picture: PagePicture,
  frame: HTMLIFrameElement,
  piece: Piece,
  wanted: () => boolean
): Promise<void> => {
  const make = async () => {
    await idle();
    if (wanted() && frame.isConnected && !made.has(picture)) {
      made.set(picture, await thumbnailOf(frame, piece));
    }

    waiting -= 1;
    if (waiting === 0) {
      listeners.forEach(listener => listener());
    }
  };
  waiting += 1;
  const making = last.then(make);
  last = making;

  return making;
};
