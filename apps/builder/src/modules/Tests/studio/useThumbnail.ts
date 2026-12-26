import { use, useCallback, useEffect, useState } from 'react';

import TestStudioContext from './TestStudioContext';
import { makeThumbnail, thumbnailFor, wasTried } from './thumbnails';

import type { PagePicture } from './pagePicture';
import type { Piece } from './thumbnail';

/**
 * The image of a small picture, once there is one: made from the frame that shows it, given as it is drawn (`onDrawn`),
 * when the browser has nothing better to do — never while a test plays, which is what the page is busy with.
 */
const useThumbnail = (picture: PagePicture, piece: Piece | undefined) => {
  const playing = use(TestStudioContext).mode === 'playing';
  const [frame, setFrame] = useState<HTMLIFrameElement>();
  const [, setMade] = useState(0);
  const image = piece && thumbnailFor(picture);
  const tried = wasTried(picture);

  useEffect(() => {
    if (!piece || !frame || playing || tried) {
      return undefined;
    }

    let wanted = true;
    void makeThumbnail(picture, frame, piece, () => wanted).then(() => {
      if (wanted) {
        setMade(count => count + 1);
      }
    });

    return () => {
      wanted = false;
    };
  }, [frame, picture, piece, playing, tried]);

  const onDrawn = useCallback((drawn: HTMLIFrameElement) => setFrame(drawn), []);

  return { image, onDrawn };
};

export default useThumbnail;
