import { isRecord } from '@plitzi/sdk-shared/helpers';
import { readSketch, readSketchPage } from '@plitzi/sdk-shared/sketch';

import type {
  Sketch,
  SketchIssue,
  SketchOperation,
  SketchPage,
  SketchPicture,
  SketchSummary,
  SketchUsageRead
} from '@plitzi/sdk-shared/sketch';

/**
 * The space's sketches as the platform keeps them (`/spaces/:spaceId/sketches`): every answer read whole against its
 * type before it is believed, every refusal answered as the reason it gives.
 */

export type Answer<T> = { ok: true; value: T } | { ok: false; reason: string; problems: SketchIssue[] };

/** How a request reaches the platform: the builder's `platformFetch`, its token and its instance in the headers. */
export type SketchFetch = (path: string, init?: { method?: string; body?: unknown }) => Promise<Response>;

const isIssue = (value: unknown): value is SketchIssue =>
  isRecord(value) && typeof value.code === 'string' && typeof value.message === 'string';

const bodyOf = (response: Response): Promise<unknown> => response.json().catch(() => undefined);

/**
 * A request sent, one that reached nobody answered as a refusal like any other: what asks here is told why, and what
 * queues its writes behind this one goes on with the next.
 */
const ask = (fetcher: SketchFetch, ...request: Parameters<SketchFetch>): Promise<Response> =>
  fetcher(...request).catch(() =>
    Response.json({ error: 'The server could not be reached. Check your connection and try again.' }, { status: 503 })
  );

const refusalOf = async (response: Response): Promise<{ ok: false; reason: string; problems: SketchIssue[] }> => {
  const body: unknown = await bodyOf(response);
  const reason =
    isRecord(body) && typeof body.error === 'string'
      ? body.error
      : `The server answered with an error: ${String(response.status)}.`;
  const problems = isRecord(body) && Array.isArray(body.problems) ? body.problems.filter(isIssue) : [];

  return { ok: false, reason, problems };
};

const unreadable = { ok: false as const, reason: 'The server’s answer could not be read.', problems: [] };

const pagesOf = (value: unknown): SketchPage[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const pages: SketchPage[] = [];
  for (const item of value) {
    const page = readSketchPage(item);
    if (!page) {
      return undefined;
    }

    pages.push(page);
  }

  return pages;
};

export type SketchList = { sketches: SketchSummary[]; usage: SketchUsageRead };

export const listSketches = async (fetcher: SketchFetch): Promise<Answer<SketchList>> => {
  const response = await ask(fetcher, '');
  if (!response.ok) {
    return refusalOf(response);
  }

  const body: unknown = await bodyOf(response);
  if (!isRecord(body) || !Array.isArray(body.sketches) || !isRecord(body.usage)) {
    return unreadable;
  }

  // A summary is the list's: its fields are read where they are shown, a missing title as none.
  const sketches = body.sketches.filter(
    (item): item is SketchSummary => isRecord(item) && typeof item.id === 'string' && typeof item.title === 'string'
  );
  const usage = body.usage;
  const allowance = isRecord(usage.allowance) ? usage.allowance : {};
  const numberOr = (value: unknown, fallback: number | null) => (typeof value === 'number' ? value : fallback);

  return {
    ok: true,
    value: {
      sketches,
      usage: {
        sketches: numberOr(usage.sketches, 0) ?? 0,
        pictureBytes: numberOr(usage.pictureBytes, 0) ?? 0,
        allowance: {
          sketches: numberOr(allowance.sketches, null),
          pictureBytes: numberOr(allowance.pictureBytes, null)
        }
      }
    }
  };
};

export type SketchRead = {
  sketch: Sketch;
  pages: SketchPage[];
  problems: Record<string, SketchIssue[]>;
  /** Pages the sketch lists that do not read: nothing else is written to it until they are deleted. */
  unreadable: string[];
};

export const readSketchAnswer = async (fetcher: SketchFetch, sketchId: string): Promise<Answer<SketchRead>> => {
  const response = await ask(fetcher, `/${encodeURIComponent(sketchId)}`);
  if (!response.ok) {
    return refusalOf(response);
  }

  const body: unknown = await bodyOf(response);
  const sketch = isRecord(body) ? readSketch(body.sketch) : undefined;
  const pages = isRecord(body) ? pagesOf(body.pages) : undefined;
  if (!isRecord(body) || !sketch || !pages) {
    return unreadable;
  }

  const problems: Record<string, SketchIssue[]> = {};
  if (isRecord(body.problems)) {
    for (const [pageId, list] of Object.entries(body.problems)) {
      problems[pageId] = Array.isArray(list) ? list.filter(isIssue) : [];
    }
  }

  const unreadablePages = Array.isArray(body.unreadable)
    ? body.unreadable.filter((each): each is string => typeof each === 'string')
    : [];

  return { ok: true, value: { sketch, pages, problems, unreadable: unreadablePages } };
};

export type SketchWritten = {
  sketch: Sketch;
  pages: SketchPage[];
  deletedPages: string[];
  answers: string[];
  problems: SketchIssue[];
};

const writtenOf = async (response: Response): Promise<Answer<SketchWritten>> => {
  if (!response.ok) {
    return refusalOf(response);
  }

  const body: unknown = await bodyOf(response);
  const sketch = isRecord(body) ? readSketch(body.sketch) : undefined;
  const pages = isRecord(body) ? pagesOf(body.pages) : undefined;
  if (!isRecord(body) || !sketch || !pages) {
    return unreadable;
  }

  const strings = (value: unknown) =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

  return {
    ok: true,
    value: {
      sketch,
      pages,
      deletedPages: strings(body.deletedPages),
      answers: strings(body.answers),
      problems: Array.isArray(body.problems) ? body.problems.filter(isIssue) : []
    }
  };
};

export const createSketchAnswer = async (
  fetcher: SketchFetch,
  title: string,
  pages: readonly string[] = ['Page 1']
): Promise<Answer<SketchWritten>> => writtenOf(await ask(fetcher, '', { method: 'POST', body: { title, pages } }));

export const writeSketchAnswer = async (
  fetcher: SketchFetch,
  sketchId: string,
  operations: readonly SketchOperation[]
): Promise<Answer<SketchWritten>> =>
  writtenOf(
    await ask(fetcher, `/${encodeURIComponent(sketchId)}/operations`, { method: 'POST', body: { operations } })
  );

export const deleteSketchAnswer = async (fetcher: SketchFetch, sketchId: string): Promise<Answer<undefined>> => {
  const response = await ask(fetcher, `/${encodeURIComponent(sketchId)}`, { method: 'DELETE' });

  return response.ok ? { ok: true, value: undefined } : refusalOf(response);
};

export const keepPictureAnswer = async (
  fetcher: SketchFetch,
  sketchId: string,
  picture: { data: string; width: number; height: number; preview: string }
): Promise<Answer<SketchPicture>> => {
  const response = await ask(fetcher, `/${encodeURIComponent(sketchId)}/pictures`, { method: 'POST', body: picture });
  if (!response.ok) {
    return refusalOf(response);
  }

  const body: unknown = await bodyOf(response);

  return isRecord(body) &&
    typeof body.id === 'string' &&
    typeof body.width === 'number' &&
    typeof body.height === 'number' &&
    typeof body.preview === 'string'
    ? { ok: true, value: { id: body.id, width: body.width, height: body.height, preview: body.preview } }
    : unreadable;
};

/** Where a picture's bytes are read from, under the sketches' path. */
export const picturePath = (sketchId: string, pictureId: string): string =>
  `/${encodeURIComponent(sketchId)}/pictures/${encodeURIComponent(pictureId)}`;

/** A new space made of pages of a sketch: which, and how many images it is left to set. */
export type SketchNewSpace = { id: number; name: string; imagesToSet: number };

export const newSpaceAnswer = async (
  fetcher: SketchFetch,
  sketchId: string,
  request: { name: string; pageIds: readonly string[]; takeTries: boolean; components: readonly string[] }
): Promise<Answer<SketchNewSpace>> => {
  const response = await ask(fetcher, `/${encodeURIComponent(sketchId)}/space`, { method: 'POST', body: request });
  if (!response.ok) {
    return refusalOf(response);
  }

  const body: unknown = await bodyOf(response);
  const space = isRecord(body) && isRecord(body.space) ? body.space : undefined;
  if (!isRecord(body) || !space || typeof space.id !== 'number' || typeof space.name !== 'string') {
    return unreadable;
  }

  return {
    ok: true,
    value: { id: space.id, name: space.name, imagesToSet: typeof body.imagesToSet === 'number' ? body.imagesToSet : 0 }
  };
};
