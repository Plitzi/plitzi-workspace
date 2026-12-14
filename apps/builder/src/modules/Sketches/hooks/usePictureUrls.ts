import { useEffect, useRef, useState } from 'react';

import useSketchFetch from './useSketchFetch';
import { picturePath } from '../helpers/api';

/**
 * The pictures of a sketch as addresses the canvas can draw: each one's bytes read once with the builder's token, and
 * let go when the sketch closes. Until one arrives, its preview is drawn.
 */
const usePictureUrls = (sketchId: string, pictureIds: ReadonlySet<string>): Record<string, string> => {
  const fetcher = useSketchFetch();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());

  useEffect(() => {
    for (const pictureId of pictureIds) {
      if (asked.current.has(pictureId)) {
        continue;
      }

      asked.current.add(pictureId);
      void fetcher(picturePath(sketchId, pictureId))
        .then(response => (response.ok ? response.blob() : undefined))
        .then(blob => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            setUrls(previous => ({ ...previous, [pictureId]: url }));
          }
        })
        .catch(() => asked.current.delete(pictureId));
    }
  }, [fetcher, pictureIds, sketchId]);

  useEffect(
    () => () => {
      setUrls(previous => {
        Object.values(previous).forEach(url => URL.revokeObjectURL(url));

        return {};
      });
    },
    []
  );

  return urls;
};

export default usePictureUrls;
