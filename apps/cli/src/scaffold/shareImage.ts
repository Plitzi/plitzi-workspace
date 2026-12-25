import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import type { CreateAnswers } from './types';

/** The picture a link to a new project's site shows, as its space names it. */
export const SHARE_IMAGE = '/assets/share.png';

/**
 * The files of a new project that are not text, by path: the picture its links show. Nobody draws one for a server of
 * one's own as Plitzi does, so a project starts with one to replace. In `public/assets/`, which `space push` sends too.
 * One read from Plitzi, or made from a space there, has its own.
 */
export const scaffoldPictures = ({ source, fromSpace }: CreateAnswers): Record<string, Uint8Array> =>
  source === 'cloud' || fromSpace
    ? {}
    : {
        [`public${SHARE_IMAGE}`]: readFileSync(createRequire(import.meta.url).resolve('@plitzi/cli/assets/share.png'))
      };
