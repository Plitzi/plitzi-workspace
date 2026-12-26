import { PREVIEW_TOKEN_PARAM, TEST_PAGE_PATH } from '@plitzi/sdk-kernel/identity';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { PreviewClient, PreviewRequestBody } from './types';
import type { E2eResult, E2eStepResult } from '@plitzi/sdk-authoring';
import type { E2eTest } from '@plitzi/sdk-shared';
import type { SpaceEventMap } from '@plitzi/sdk-shared/network';

/**
 * A space's journeys played on the server, with nothing installed where this runs: the page server draws the draft and
 * the page that plays it (`TEST_PAGE_PATH`), and the browser service — the one that takes the pictures — opens that
 * page and says how each step goes (`POST /play`). What cannot be played is not run, and said so — never passed.
 */

export type JourneyPlayerConfig = {
  preview: PreviewClient;
  /** The browser service, at the address it takes pictures at: it plays beside it. */
  serviceUrl: string;
  /** Where that browser reaches the page server. */
  renderBaseUrl: string;
  /** Injectable fetch (tests / non-global runtimes). Defaults to the global fetch. */
  fetchImpl?: typeof fetch;
};

/** How a journey is going, told after each step and once when it ends — a live event without its run. */
export type JourneyPlaying = Omit<SpaceEventMap['SPACE_TESTS_PLAYING'], 'run'>;

export type JourneysAsked = Pick<PreviewRequestBody, 'spaceId' | 'environment' | 'branch' | 'operations'> & {
  journeys: readonly E2eTest[];
  /**
   * A tests session made already (`mode: 'tests'`), for documents kept in no place — a branch joined with the draft —:
   * played on it, and none is made.
   */
  token?: string;
  /** What the page's address says beside its token: the space's own, on a host that serves many. */
  query?: Record<string, string>;
  /** A picture of the page after each step, kept on it (`frame`). */
  pictures?: boolean;
  onPlaying?: (playing: JourneyPlaying) => void;
};

export type JourneysPlayed = { results: E2eResult[] } | { notRun: string };

export type JourneyPlayer = { play: (asked: JourneysAsked) => Promise<JourneysPlayed> };

/** How many times a browser that is busy is asked again, and how long it is left when it does not say. */
const TURNS = 4;
const BUSY_MS = 10_000;

/** What the browser service says, a line at a time. */
type Told = { step: E2eStepResult; index: number; frame?: string } | { result: E2eResult } | { error: string };

const linesOf = async function* (body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let rest = '';
  for await (const chunk of body) {
    rest += decoder.decode(chunk, { stream: true });
    const lines = rest.split('\n');
    rest = lines.pop() ?? '';
    yield* lines.filter(line => line !== '');
  }

  if (rest !== '') {
    yield rest;
  }
};

const refusalOf = async (response: Response): Promise<string> => {
  const body: unknown = await response.json().catch(() => undefined);
  if (response.status === 404) {
    return 'the browser service of this deployment does not play journeys yet: update it';
  }

  if (isRecord(body) && body.error === 'RENDER_FAILED') {
    return `the page that plays them answered ${String(body.status)}`;
  }

  return `the browser service answered ${String(response.status)}${isRecord(body) && typeof body.error === 'string' ? ` (${body.error})` : ''}`;
};

export const createJourneyPlayer = ({
  preview,
  serviceUrl,
  renderBaseUrl,
  fetchImpl = fetch
}: JourneyPlayerConfig): JourneyPlayer => {
  const playUrl = new URL('play', serviceUrl).href;

  /** The browser asked, and asked again while it is busy with others' pages. */
  const asked = async (body: string): Promise<Response | { notRun: string }> => {
    for (let turn = 1; ; turn += 1) {
      let response: Response;
      try {
        response = await fetchImpl(playUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body
        });
      } catch (error) {
        return { notRun: `the browser service could not be reached: ${String(error)}` };
      }

      if (response.status !== 503 || turn === TURNS) {
        return response;
      }

      const seconds = Number(response.headers.get('retry-after'));
      await response.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, seconds > 0 ? seconds * 1000 : BUSY_MS));
    }
  };

  const playOne = async (
    url: string,
    journey: E2eTest,
    {
      spaceId,
      pictures = false,
      onStep
    }: { spaceId: number; pictures?: boolean; onStep: (told: E2eStepResult) => void }
  ): Promise<E2eResult | { notRun: string }> => {
    const response = await asked(
      JSON.stringify({ url, test: journey, pictures, subject: `space ${String(spaceId)}, a journey` })
    );
    if ('notRun' in response) {
      return response;
    }

    if (!response.ok || !response.body) {
      return { notRun: await refusalOf(response) };
    }

    const frames = new Map<number, string>();
    try {
      for await (const line of linesOf(response.body)) {
        // The service's own lines, written as `Told` says.
        const told = JSON.parse(line) as Told;
        if ('error' in told) {
          return { notRun: `"${journey.id}" did not end: ${told.error}` };
        }

        if ('result' in told) {
          const steps = told.result.steps.map((step, index) => {
            const frame = frames.get(index);

            return frame === undefined ? step : { ...step, frame };
          });

          return { ...told.result, steps };
        }

        if (told.frame !== undefined) {
          frames.set(told.index, told.frame);
        }

        onStep(told.frame === undefined ? told.step : { ...told.step, frame: told.frame });
      }
    } catch (error) {
      return { notRun: `the browser service left "${journey.id}" half played: ${String(error)}` };
    }

    return { notRun: `the browser service left "${journey.id}" half played` };
  };

  return {
    play: async ({ journeys, token: made, query = {}, pictures, onPlaying, ...place }) => {
      if (journeys.length === 0) {
        return { results: [] };
      }

      // One session for them all, followed from page to page: a journey that goes to another page reads the same draft.
      const session =
        made === undefined ? await preview.render({ ...place, includeHtml: false, mode: 'tests' }) : undefined;
      const token = made ?? (session?.ok ? session.token : undefined);
      if (token === undefined) {
        return {
          notRun: `the draft could not be drawn for a browser: ${session?.ok === false ? session.message : 'no token'}`
        };
      }

      const url = new URL(TEST_PAGE_PATH, renderBaseUrl);
      Object.entries({ ...query, [PREVIEW_TOKEN_PARAM]: token }).forEach(([name, value]) =>
        url.searchParams.set(name, value)
      );
      const results: E2eResult[] = [];
      for (const [at, journey] of journeys.entries()) {
        const where = { test: journey.id, at, of: journeys.length, steps: journey.steps.length };
        let played = 0;
        const result = await playOne(url.href, journey, {
          spaceId: place.spaceId,
          pictures,
          onStep: ({ ok, frame }) => {
            played += 1;
            onPlaying?.({ ...where, played, ok, ...(frame ? { frame } : {}) });
          }
        });
        if ('notRun' in result) {
          return result;
        }

        onPlaying?.({ ...where, played, ok: result.ok, ended: true });
        results.push(result);
      }

      return { results };
    }
  };
};
