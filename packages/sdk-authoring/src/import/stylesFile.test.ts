import { describe, expect, it } from 'vitest';

import { importedStyles } from './stylesFile';
import { importedFiles } from './write';

import type { ImportProbe } from './probe';
import type { ImportClassStyles, ImportStyles } from './styles';

const entry = (selector: string, css: Record<string, string>, more: Partial<ImportClassStyles> = {}) => ({
  selector,
  tag: selector.split('.')[0],
  count: 1,
  varies: 0,
  css,
  states: {},
  ...more
});

const at = (width: number, classes: ImportClassStyles[], more: Partial<ImportStyles> = {}): ImportStyles => ({
  url: 'http://127.0.0.1:4100/landing.html',
  width,
  classes,
  fallback: { 'font-size': 'inherit', 'padding-top': '0px' },
  unread: 0,
  truncated: false,
  ...more
});

const read = (styles: readonly ImportStyles[]) => {
  const { file } = importedStyles(styles);

  return JSON.parse(file.content) as { widths: number[]; unreadStylesheets?: number; classes: unknown[] };
};

describe('styles.json', () => {
  it('writes each set of classes as the rules styles() takes: the widest width whole, the others as what they change', () => {
    const written = read([
      at(390, [entry('a.btn.btn-primary', { color: 'rgb(255, 255, 255)', 'padding-top': '6px' })]),
      at(1440, [
        entry(
          'a.btn.btn-primary',
          { color: 'rgb(255, 255, 255)', 'padding-top': '8px', 'font-size': '20px' },
          { count: 2, states: { hover: { 'background-color': 'rgb(11, 94, 215)' } } }
        )
      ]),
      at(768, [entry('a.btn.btn-primary', { color: 'rgb(255, 255, 255)', 'padding-top': '8px', 'font-size': '20px' })])
    ]);

    expect(written.widths).toEqual([1440, 768, 390]);
    expect(written.classes).toEqual([
      {
        selector: 'a.btn.btn-primary',
        tag: 'a',
        count: 2,
        varies: 0,
        rules: {
          css: {
            desktop: { color: 'rgb(255, 255, 255)', 'padding-top': '8px', 'font-size': '20px' },
            // What the phone sets otherwise, and what only the desktop sets, back to what it falls back to.
            mobile: { 'padding-top': '6px', 'font-size': 'inherit' }
          },
          states: { hover: { 'background-color': 'rgb(11, 94, 215)' } }
        }
      }
    ]);
  });

  it('hides a set of classes where a width does not draw it, and keeps one only a narrower width draws', () => {
    const written = read([
      at(1440, [entry('nav.menu', { display: 'flex' })]),
      at(390, [entry('button.menu-toggle', { display: 'inline-flex' })])
    ]);

    expect(written.classes).toEqual([
      expect.objectContaining({
        selector: 'nav.menu',
        rules: { css: { desktop: { display: 'flex' }, mobile: { display: 'none' } } }
      }),
      expect.objectContaining({
        selector: 'button.menu-toggle',
        rules: { css: { desktop: { display: 'none' }, mobile: { display: 'inline-flex' } } }
      })
    ]);
  });

  it('says once what every element is drawn with, and leaves it out of each set', () => {
    const written = read([
      at(1440, [
        entry('body', { 'box-sizing': 'border-box', 'font-family': 'system-ui' }),
        entry('div.card', { 'box-sizing': 'border-box', 'padding-top': '16px' })
      ]),
      at(390, [
        entry('body', { 'box-sizing': 'border-box', 'font-family': 'system-ui' }),
        entry('div.card', { 'box-sizing': 'border-box', 'padding-top': '8px' })
      ])
    ]);

    expect(written).toMatchObject({ everywhere: { 'box-sizing': 'border-box' } });
    expect(written.classes).toEqual([
      expect.objectContaining({ selector: 'body', rules: { css: { desktop: { 'font-family': 'system-ui' } } } }),
      expect.objectContaining({
        selector: 'div.card',
        rules: { css: { desktop: { 'padding-top': '16px' }, mobile: { 'padding-top': '8px' } } }
      })
    ]);
  });

  it('says the stylesheets whose states it could not read, and a page cut short', () => {
    const written = read([at(1440, [entry('div.card', {})], { unread: 2, truncated: true })]);

    expect(written).toMatchObject({ unreadStylesheets: 2, truncated: true });
  });

  it('is written beside the rest of an import, and said in IMPORT.md', () => {
    const probe: ImportProbe = {
      url: 'http://127.0.0.1:4100/landing.html',
      title: 'Landing',
      width: 1440,
      customProperties: {},
      unusedCustomProperties: [],
      colors: { accents: [], samples: {} },
      fonts: { google: [], loaded: [] },
      radii: [],
      shadows: [],
      outline: [],
      lists: [],
      assets: [],
      read: []
    };
    const { files, summary } = importedFiles({
      probes: [probe],
      styles: [at(1440, [entry('a.btn', { color: 'red' })], { unread: 1 })]
    });

    expect(files.map(file => file.path)).toContain('styles.json');
    expect(summary.styles).toEqual({ classes: 1, unread: 1 });
    const notes = files.find(file => file.path === 'IMPORT.md')?.content ?? '';
    expect(notes).toContain('`styles.json` — the rules each set of classes of the page draws (1)');
    expect(notes).toContain('the states of 1 stylesheet of another origin');
    expect(notes).not.toContain('Hover and focus states');
  });
});
