import { describe, expect, it, vi } from 'vitest';

import {
  createSketchAnswer,
  deleteSketchAnswer,
  keepPictureAnswer,
  listSketches,
  newSpaceAnswer,
  readSketchAnswer,
  writeSketchAnswer
} from './api';

import type { SketchFetch } from './api';

const picture = { data: '', width: 1, height: 1, preview: '' };

const REQUESTS: readonly (readonly [string, (fetcher: SketchFetch) => Promise<{ ok: boolean }>])[] = [
  ['the list', fetcher => listSketches(fetcher)],
  ['a sketch', fetcher => readSketchAnswer(fetcher, 's1')],
  ['a new one', fetcher => createSketchAnswer(fetcher, 'Ideas')],
  ['a write', fetcher => writeSketchAnswer(fetcher, 's1', [])],
  ['a deletion', fetcher => deleteSketchAnswer(fetcher, 's1')],
  ['a picture', fetcher => keepPictureAnswer(fetcher, 's1', picture)],
  [
    'a space made of it',
    fetcher => newSpaceAnswer(fetcher, 's1', { name: 'Shop', pageIds: [], takeTries: false, components: [] })
  ]
];

describe('the answers of the sketches’ API', () => {
  // Thrown, a network gone for a moment went to nobody — and the write that threw stopped every one queued behind it.
  it.each(REQUESTS)('is a refusal that says why for %s that reached nobody, never thrown', async (_what, request) => {
    const answer = await request(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    expect(answer).toEqual({
      ok: false,
      reason: 'The server could not be reached. Check your connection and try again.',
      problems: []
    });
  });

  it.each(REQUESTS.filter(([what]) => what !== 'a deletion'))(
    'is a refusal for %s answered with something that is not its JSON',
    async (_what, request) => {
      const answer = await request(vi.fn().mockResolvedValue(new Response('<html>')));

      expect(answer).toMatchObject({ ok: false, reason: 'The server’s answer could not be read.' });
    }
  );

  it('says the reason the server gives', async () => {
    const refused = Response.json({ error: 'The plan includes 3 sketches.' }, { status: 402 });

    expect(await createSketchAnswer(vi.fn().mockResolvedValue(refused), 'Ideas')).toMatchObject({
      reason: 'The plan includes 3 sketches.'
    });
  });
});
