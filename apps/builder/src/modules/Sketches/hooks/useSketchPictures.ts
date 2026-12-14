import { useCallback, useState } from 'react';

import useSketchFetch from './useSketchFetch';
import { keepPictureAnswer } from '../helpers/api';
import { newSketchNodeId } from '../helpers/ids';
import { pictureOf } from '../helpers/pictures';

import type { SketchDocument } from './useSketchDocument';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type UseSketchPictures = {
  /**
   * A picture pasted or dropped, kept for the sketch and placed at `at` (the sketch's coordinates): an image on the
   * page under it, a reference beside the pages where none is. It never reaches the space.
   */
  place: (file: Blob, at: { x: number; y: number }) => Promise<void>;
  /** Why the last picture was not kept. */
  refusal?: string;
};

/** Pictures put on a sketch: made WebP by the browser, kept by the platform, placed where they were let go. */
const useSketchPictures = (sketchId: string, document: SketchDocument): UseSketchPictures => {
  const fetcher = useSketchFetch();
  const [refusal, setRefusal] = useState<string>();
  const { change, kept, pages, sketch } = document;

  const place = useCallback(
    async (file: Blob, at: { x: number; y: number }) => {
      const made = await pictureOf(file);
      if ('refused' in made) {
        setRefusal(made.refused);

        return;
      }

      const answer = await keepPictureAnswer(fetcher, sketchId, made);
      if (!answer.ok) {
        setRefusal(answer.reason);

        return;
      }

      setRefusal(undefined);
      const picture = answer.value;
      kept(picture.id);
      // Shown at half the size it was kept at: sharp on a dense screen.
      const width = Math.round(picture.width / 2);
      const height = Math.round(picture.height / 2);
      const page = (sketch?.pageIds ?? [])
        .flatMap((id): SketchPage[] => (Object.hasOwn(pages, id) ? [pages[id]] : []))
        .find(each => at.x >= each.x && at.x <= each.x + each.width && at.y >= each.y && at.y <= each.y + each.height);
      if (page) {
        const scale = Math.min(1, page.width / width);
        change([
          {
            op: 'add',
            pageId: page.id,
            node: {
              type: 'object',
              kind: 'image',
              id: newSketchNodeId('image'),
              picture,
              alt: '',
              box: {
                x: Math.round(Math.max(0, at.x - page.x - (width * scale) / 2)),
                y: Math.round(Math.max(0, at.y - page.y - (height * scale) / 2)),
                width: Math.round(width * scale),
                height: Math.round(height * scale),
                rotation: 0
              }
            }
          }
        ]);

        return;
      }

      change([
        {
          op: 'addReference',
          id: newSketchNodeId('reference'),
          title: file instanceof File ? file.name : 'Pasted picture',
          picture,
          x: Math.round(at.x - width / 2),
          y: Math.round(at.y - height / 2),
          width,
          height
        }
      ]);
    },
    [change, fetcher, kept, pages, sketch?.pageIds, sketchId]
  );

  return { place, refusal };
};

export default useSketchPictures;
