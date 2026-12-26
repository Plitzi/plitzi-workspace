// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { canvasDocument } from './tests/canvasDocument';
import { pageAsSvg } from './thumbnail';

const frameOf = (html: string, css = ''): [Document, Window] => {
  const page = canvasDocument(html);
  const style = page.createElement('style');
  style.textContent = css;
  page.head.append(style);
  Object.assign(page, { getAnimations: () => [], fonts: [] });
  const view = page.defaultView;
  if (!view) {
    throw new Error('no window');
  }

  return [page, view];
};

const answering = (ok: boolean) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      ok
        ? Promise.resolve({ ok, blob: () => Promise.resolve(new Blob(['a'])) })
        : Promise.reject(new TypeError('Failed to fetch'))
    )
  );

describe('a page as an image that needs nothing from outside', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('holds the files it draws with, and none of the rules for what it has not', async () => {
    answering(true);
    const css =
      '.hero { background: url("https://files.test/hero.png") } .gone { background: url("https://files.test/x.png") }';
    const svg = await pageAsSvg(...frameOf('<div class="hero">Hi</div>', css));

    expect(svg).toMatch(/^<svg /);
    expect(svg).toContain('Hi');
    expect(svg).toContain('data:');
    expect(svg).not.toContain('files.test');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('looks for its files in the groups of rules too', async () => {
    answering(true);
    const css =
      '@media all { .hero { background: url("https://files.test/hero.png") } .gone { background: url("https://files.test/x.png") } }';
    const svg = await pageAsSvg(...frameOf('<div class="hero">Hi</div>', css));

    expect(svg).toMatch(/@media all\s*{\s*\.hero/);
    expect(svg).not.toContain('files.test');
    expect(fetch).toHaveBeenCalledTimes(0);
  });

  it('stands as the page was scrolled', async () => {
    answering(true);
    const [page, view] = frameOf('<p>Hi</p>');
    Object.defineProperty(view, 'scrollY', { value: 300 });

    expect(await pageAsSvg(page, view)).toMatch(/<body style="[^"]*top: -300px/);
    expect(page.body.getAttribute('style')).toBeNull();
  });

  it('is none when a file of it cannot be read', async () => {
    answering(false);
    const css = '.photo { background: url("https://closed.test/a.png") }';

    await expect(pageAsSvg(...frameOf('<p class="photo">Hi</p>', css))).rejects.toThrow('Failed to fetch');
  });
});
