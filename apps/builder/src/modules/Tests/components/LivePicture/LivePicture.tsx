import clsx from 'clsx';
import { useCallback, useEffect, useState } from 'react';

import PictureOfPage from '../PictureOfPage';

import type { PagePicture } from '../../studio/pagePicture';

export type LivePictureProps = { picture: PagePicture; width: number; height: number };

/** The longest the next picture is waited for: one image slow to arrive holds back none of the page. */
const READY_MS = 400;

type Layer = { id: number; picture: PagePicture };

/**
 * The picture of a page that changes as its test is played: the next one is drawn under the one shown and takes its
 * place once it is there, so nothing blinks. One at a time — of those taken meanwhile, the last.
 */
const LivePicture = ({ picture, width, height }: LivePictureProps) => {
  const [shown, setShown] = useState<Layer>({ id: 0, picture });
  const [coming, setComing] = useState<Layer>();
  if (!coming && shown.picture !== picture) {
    setComing({ id: shown.id + 1, picture });
  }

  const handleReady = useCallback(() => {
    if (coming) {
      setShown(coming);
      setComing(undefined);
    }
  }, [coming]);

  useEffect(() => {
    if (!coming) {
      return undefined;
    }

    const late = setTimeout(handleReady, READY_MS);

    return () => clearTimeout(late);
  }, [coming, handleReady]);

  return (
    <span className="relative block" style={{ width, height }}>
      {[shown, ...(coming ? [coming] : [])].map(layer => (
        <span key={layer.id} className={clsx('absolute inset-0', { 'opacity-0': layer === coming })}>
          <PictureOfPage
            picture={layer.picture}
            width={width}
            height={height}
            onReady={layer === coming ? handleReady : undefined}
          />
        </span>
      ))}
    </span>
  );
};

export default LivePicture;
