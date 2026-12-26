import { use, useCallback, useEffect, useRef, useState } from 'react';

import { placeKey } from '@plitzi/sdk-shared/branches';
import { NetworkContext } from '@plitzi/sdk-shared/network/react';

import { keep, readKept } from './keptPlays';
import { onThumbnailsMade, setThumbnail, thumbnailFor } from './thumbnails';

import type { PagePicture } from './pagePicture';
import type { Pictures, PicturesOfTest } from './pictures';
import type { FlowState, PlayedTest } from './TestStudioContext';
import type { E2eTest, SpaceTests } from '@plitzi/sdk-shared';
import type { Dispatch, SetStateAction } from 'react';

export type KeptPlaysOptions = {
  pictures: Pictures;
  setPictures: Dispatch<SetStateAction<Pictures>>;
  states: Partial<Record<string, FlowState>>;
  tests: SpaceTests;
  /** The test open, as edited so far: its pictures are of it, not of the one saved. */
  flow: E2eTest | undefined;
  /** How a test last went, and how one kept is told to have. */
  playedAs: (id: string) => PlayedTest | undefined;
  recall: (id: string, how: PlayedTest) => void;
};

/** How a test was last written: which pictures, how many of them had their image, and how it had gone. */
type Written = { pictures: PicturesOfTest; images: number; played: PlayedTest | undefined };

const NO_PICTURES: PicturesOfTest = {};

const imagesIn = (pictures: PicturesOfTest): number =>
  Object.values(pictures).filter(picture => picture && thumbnailFor(picture)).length;

/**
 * How the tests went and their pictures, kept in the browser as they are played — each test once it is not playing, and
 * again once its images are made — and read again as the area opens (`restore`), under what was played since.
 */
const useKeptPlays = ({ pictures, setPictures, states, tests, flow, playedAs, recall }: KeptPlaysOptions) => {
  const { webId, place } = use(NetworkContext);
  const where = `${String(webId)}/${placeKey(place)}`;
  const written = useRef(new Map<string, Written>());
  const [made, setMade] = useState(0);

  useEffect(() => onThumbnailsMade(() => setMade(count => count + 1)), []);

  useEffect(() => {
    for (const id of new Set([...Object.keys(pictures), ...Object.keys(states)])) {
      const own = pictures[id] ?? NO_PICTURES;
      const played = playedAs(id);
      const state = states[id]?.state;
      const test = flow?.id === id ? flow : tests.e2e?.find(each => each.id === id);
      if (!test || state === 'playing' || state === 'queued') {
        continue;
      }

      const last = written.current.get(id);
      const images = imagesIn(own);
      const isSame = (last?.pictures ?? NO_PICTURES) === own && (last?.images ?? 0) === images;
      // One forgotten here is not written so: what is kept of it still holds of the test as it was saved.
      if (isSame && (played === undefined || played === last?.played)) {
        continue;
      }

      written.current.set(id, { pictures: own, images, played });
      void keep(where, test, { pictures: own, played });
    }
  }, [flow, made, pictures, playedAs, states, tests, where]);

  const restore = useCallback(
    async (entered: SpaceTests): Promise<void> => {
      const restored = (await readKept(where, entered.e2e ?? [])).map(({ id, pictures: kept, played }) => {
        const own: Partial<Record<string, PagePicture>> = {};
        for (const [step, each] of Object.entries(kept)) {
          if (each) {
            own[step] = each.picture;
            if (each.small) {
              setThumbnail(each.picture, each.small);
            }
          }
        }

        return { id, own, played };
      });
      if (restored.length === 0) {
        return;
      }

      setPictures(current => {
        const missing = restored.filter(({ id }) => !current[id]);
        missing.forEach(({ id, own, played }) =>
          written.current.set(id, { pictures: own, images: imagesIn(own), played })
        );

        return { ...Object.fromEntries(missing.map(({ id, own }) => [id, own])), ...current };
      });
      restored.forEach(({ id, played }) => played && recall(id, played));
    },
    [recall, setPictures, where]
  );

  return restore;
};

export default useKeptPlays;
