import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { serveLocalPage } from './localPage';

import type { LocalPage } from './localPage';

/** A page of this machine, served from its folder to the browser that reads it. */
describe('serveLocalPage', () => {
  let folder: string;
  let page: LocalPage;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'plitzi-local-page-'));
    await writeFile(path.join(folder, 'page.html'), '<img src="100%.png">');
    await writeFile(path.join(folder, 'a b.css'), 'body {}');
    page = await serveLocalPage(path.join(folder, 'page.html'));
  });

  afterEach(async () => {
    await page.close();
    await rm(folder, { recursive: true, force: true });
  });

  const statusOf = async (asked: string): Promise<number> => (await fetch(new URL(asked, page.url))).status;

  it('serves the page and the files beside it, and 404 for one that is not there', async () => {
    expect(await (await fetch(page.url)).text()).toContain('100%.png');
    expect(await statusOf('/a%20b.css')).toBe(200);
    expect(await statusOf('/none.css')).toBe(404);
  });

  // `<img src="100%.png">` threw in the request's listener, and the import ended with a stack trace.
  it('answers 400 to an address that does not decode, and goes on serving', async () => {
    expect(await statusOf('/100%.png')).toBe(400);
    expect(await statusOf('/page.html')).toBe(200);
  });
});
