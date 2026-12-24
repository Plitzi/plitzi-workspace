import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { titled, writeIn, writeProject } from './tests/project';
import { outcomeLines, SPACE_PART, watchSpace } from './watchSpace';

let root = '';
let stop: (() => void) | undefined;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-watch-'));
  await writeProject(root);
});

afterEach(async () => {
  stop?.();
  vi.restoreAllMocks();
  await fs.rm(root, { recursive: true, force: true });
});

describe('watchSpace, in a terminal', () => {
  it('says each save in the one place, and prints none of it', async () => {
    const printed = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    const shown: string[] = [];
    const authored = vi.fn();
    const refused = vi.fn();
    const screen = {
      show: (part: string, lines: readonly string[]) => {
        expect(part).toBe(SPACE_PART);
        shown.push(lines.join('\n'));
      },
      close: () => undefined
    };
    stop = watchSpace(root, authored, refused, screen);

    // Saved until it is heard: macOS drops what is written while a watch starts.
    await vi.waitFor(
      async () => {
        await writeIn(root, 'src/space/index.ts', `export const space = ${String(Date.now())};\n`);
        await new Promise(resolve => setTimeout(resolve, 400));
        expect(refused).toHaveBeenCalled();
      },
      { timeout: 8000 }
    );
    expect(shown[0]).toMatch(/… authoring the space \(save 1\)/);
    expect(shown.at(-1)).toMatch(/✗ \d\d:\d\d:\d\d · the last save was refused/);
    expect(shown.at(-1)).toContain('[author] refused: the space does not author');

    await writeIn(root, 'next.json', JSON.stringify(titled('whole')));
    await writeIn(root, 'src/space/index.ts', 'export const space = {};\n');
    await vi.waitFor(() => expect(authored).toHaveBeenCalled(), { timeout: 8000 });
    // What the save before was refused for stays in sight while the next one authors, and goes once it has.
    expect(shown.at(-2)).toContain('[author] refused: the space does not author');
    expect(shown.at(-1)).toMatch(/✓ \d\d:\d\d:\d\d · the space as last saved \(save \d+\)$/);
    expect(printed).not.toHaveBeenCalled();
  });

  it('names the suggestions and says the warnings whole', () => {
    const said = [
      '[author] contrast · The title reads at 2.1:1',
      '[suggest] unavailable-page · The space has none (saves 0)',
      '[suggest] repeated-block · Six cards are one (saves 40) · home',
      '[suggest] repeated-block · Four rows are one (saves 12) · about',
      '[suggestions] Not part of what was asked',
      'ok · 2 pages · 1 warnings · 3 suggestions'
    ].join('\n');
    expect(outcomeLines('served', 3, '10:00:00', said)).toEqual([
      '',
      '✓ 10:00:00 · the space as last saved (save 3)',
      '[author] contrast · The title reads at 2.1:1',
      'ok · 2 pages · 1 warnings · 3 suggestions',
      '  suggested: unavailable-page, repeated-block — npm run author says each'
    ]);
  });
});
