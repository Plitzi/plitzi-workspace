import { describe, expect, it, vi } from 'vitest';

import { createJourneyPlayer } from './journeyPlayer';

import type { JourneyPlaying } from './journeyPlayer';
import type { PreviewClient } from './types';
import type { E2eTest } from '@plitzi/sdk-shared';

const journey: E2eTest = { id: 'opens', title: 'Opens', page: '/', steps: [{ kind: 'expectShown', element: 'hero' }] };
const step = { said: 'hero shows', ok: true, ms: 3 };
const result = { id: 'opens', title: 'Opens', ok: true, ms: 9, steps: [step] };

const preview: PreviewClient = {
  render: vi.fn(() => Promise.resolve({ ok: true as const, token: 'tok', pagePath: '/', html: '', stateVersion: 'v' }))
};

/** The browser service answering `lines`, cut where no line ends: a stream is read in any pieces. */
const serviceSaying = (...lines: unknown[]): typeof fetch => {
  const text = lines.map(line => `${JSON.stringify(line)}\n`).join('');
  const pieces = [text.slice(0, 7), text.slice(7, 40), text.slice(40)];

  return vi.fn(() =>
    Promise.resolve(
      new Response(
        new ReadableStream({
          start: controller => {
            pieces.forEach(piece => controller.enqueue(new TextEncoder().encode(piece)));
            controller.close();
          }
        })
      )
    )
  );
};

const playerWith = (fetchImpl: typeof fetch) =>
  createJourneyPlayer({
    preview,
    serviceUrl: 'http://browser:3100/screenshot',
    renderBaseUrl: 'http://pages:4000',
    fetchImpl
  });

describe('the journeys of a draft, played by the browser service', () => {
  it('opens the test page of the draft beside the pictures, and says each step as it ends', async () => {
    const service = serviceSaying({ step, index: 0, frame: 'data:image/jpeg;base64,AA' }, { result });
    const told: JourneyPlaying[] = [];
    const played = await playerWith(service).play({
      spaceId: 4,
      journeys: [journey],
      query: { 'access-token': 'k' },
      pictures: true,
      onPlaying: playing => told.push(playing)
    });

    expect(played).toEqual({ results: [{ ...result, steps: [{ ...step, frame: 'data:image/jpeg;base64,AA' }] }] });
    expect(told.map(({ played: steps, ok, ended }) => ({ steps, ok, ended }))).toEqual([
      { steps: 1, ok: true },
      { steps: 1, ok: true, ended: true }
    ]);
    expect(preview.render).toHaveBeenCalledWith({ spaceId: 4, includeHtml: false, mode: 'tests' });
    const [url, init] = vi.mocked(service).mock.calls[0];
    expect(url).toBe('http://browser:3100/play');
    expect(JSON.parse(init?.body as string)).toMatchObject({
      url: 'http://pages:4000/_plitzi/tests?access-token=k&__pt=tok',
      test: journey,
      pictures: true
    });
  });

  it('plays on a session made already, for documents kept in no place, and makes none', async () => {
    vi.mocked(preview.render).mockClear();
    const service = serviceSaying({ result });
    expect(await playerWith(service).play({ spaceId: 4, journeys: [journey], token: 'joined' })).toEqual({
      results: [result]
    });

    expect(preview.render).not.toHaveBeenCalled();
    expect(JSON.parse(vi.mocked(service).mock.calls[0][1]?.body as string)).toMatchObject({
      url: 'http://pages:4000/_plitzi/tests?__pt=joined'
    });
  });

  it('is not run, never failed, when it did not end', async () => {
    expect(
      await playerWith(serviceSaying({ step, index: 0 }, { error: 'the page crashed' })).play({
        spaceId: 4,
        journeys: [journey]
      })
    ).toEqual({ notRun: '"opens" did not end: the page crashed' });
    expect(await playerWith(serviceSaying({ step, index: 0 })).play({ spaceId: 4, journeys: [journey] })).toEqual({
      notRun: 'the browser service left "opens" half played'
    });
  });

  it('asks a busy browser again, and says what refused it', async () => {
    vi.useFakeTimers();
    const service = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{}', { status: 503, headers: { 'retry-after': '2' } }))
      .mockResolvedValueOnce(Response.json({ error: 'RENDER_FAILED', status: 404 }, { status: 502 }));
    const playing = playerWith(service).play({ spaceId: 4, journeys: [journey] });
    await vi.advanceTimersByTimeAsync(2000);

    expect(await playing).toEqual({ notRun: 'the page that plays them answered 404' });
    expect(service).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('is not run where the browser cannot be reached', async () => {
    const player = playerWith(() => Promise.reject(new TypeError('fetch failed')));

    expect(await player.play({ spaceId: 4, journeys: [journey] })).toEqual({
      notRun: 'the browser service could not be reached: TypeError: fetch failed'
    });
  });
});
