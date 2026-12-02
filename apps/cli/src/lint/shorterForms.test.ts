import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { lintSpaceSource } from '.';
import { changesByFile, passText } from './fix';

import type { LintFinding } from '.';

/**
 * The rules that find the space said longer than it needs — `longhand-css`, `longer-style-shape`,
 * `main-attribute-in-bind`, `plain-bind-array` — with the text their fix writes, and every place each leaves alone:
 * a fix that guesses would change a space, and a fix is only one when it never does.
 */

let root = '';
const FILE = 'src/space/page.ts';
const CODES = new Set([
  'longhand-css',
  'longer-style-shape',
  'main-attribute-in-bind',
  'plain-bind-array',
  'repeated-elements'
]);

const lintText = async (text: string): Promise<LintFinding[]> => {
  await fs.mkdir(path.join(root, 'src/space'), { recursive: true });
  await fs.writeFile(path.join(root, 'src/space/index.ts'), "import './page';\nexport const space = {};\n");
  await fs.writeFile(path.join(root, FILE), text);
  const { findings } = await lintSpaceSource(ts, {
    root,
    entry: 'src/space/index.ts',
    spaceDir: 'src/space',
    dataDir: 'src/data',
    excluded: []
  });

  return findings.filter(each => CODES.has(each.code));
};

/** The file with every fix of one pass written — what `--fix` writes before it formats. */
const fixed = async (text: string): Promise<string | undefined> => {
  const findings = await lintText(text);
  const pass = changesByFile(findings).get(FILE);

  return pass ? passText(ts, FILE, text, pass) : text;
};

beforeEach(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-lint-shorter-')));
});

afterEach(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

describe('longhand-css', () => {
  it('folds the longhands of one shorthand, in the spelling they were written in', async () => {
    const text = [
      "export const card = styles('card', {",
      "  display: 'flex',",
      "  paddingTop: '8px',",
      "  paddingRight: '16px',",
      "  paddingBottom: '8px',",
      "  paddingLeft: '16px',",
      "  'border-bottom-width': '1px',",
      "  'border-bottom-style': 'solid',",
      "  'border-bottom-color': 'var(--line)'",
      '});'
    ].join('\n');

    expect((await lintText(text)).map(each => [each.code, each.fix !== undefined])).toEqual([['longhand-css', true]]);
    expect(await fixed(text)).toBe(
      [
        "export const card = styles('card', {",
        "  display: 'flex',",
        "  padding: '8px 16px',",
        "  'border-bottom': '1px solid var(--line)'",
        '});'
      ].join('\n')
    );
  });

  it('reads the rules a class list ends with', async () => {
    const text = "export const a = text('', { class: [body, { rowGap: '4px', columnGap: '8px' }] });";

    expect(await fixed(text)).toBe("export const a = text('', { class: [body, { gap: '4px 8px' }] });");
  });

  it('leaves alone an object of data, longhands apart or out of order, and a comment beside one', async () => {
    expect(
      await lintText(
        [
          "export const margins = { paddingTop: '1px', paddingRight: '1px', paddingBottom: '1px', paddingLeft: '1px' };",
          "export const a = styles('a', { rowGap: '4px', display: 'grid', columnGap: '4px' });",
          "export const b = styles('b', { columnGap: '4px', rowGap: '8px' });"
        ].join('\n')
      )
    ).toEqual([]);

    const commented = await lintText(
      [
        "export const c = styles('c', {",
        "  rowGap: '4px',",
        '  // the gutter the cards were measured with',
        "  columnGap: '4px'",
        '});'
      ].join('\n')
    );
    expect(commented.map(each => [each.code, each.fix])).toEqual([['longhand-css', undefined]]);
  });
});

describe('longer-style-shape', () => {
  it('unwraps a style that is `{ css }` alone and rules that are `{ desktop }` alone', async () => {
    const text = [
      "export const a = styles('a', { css: { display: 'flex' } });",
      "export const b = text('', { css: { desktop: { color: 'var(--ink)' } } });"
    ].join('\n');

    expect(await fixed(text)).toBe(
      [
        "export const a = styles('a', { display: 'flex' });",
        "export const b = text('', { css: { color: 'var(--ink)' } });"
      ].join('\n')
    );
  });

  it('leaves alone a shape that says more, and an element’s `css` holding `{ css }`', async () => {
    expect(
      await lintText(
        [
          "export const a = styles('a', { css: { display: 'flex' }, states: { hover: { opacity: '0.8' } } });",
          "export const b = text('', { css: { desktop: { color: 'red' }, mobile: { color: 'blue' } } });",
          "export const c = text('', { css: { css: { color: 'red' } } });"
        ].join('\n')
      )
    ).toEqual([]);
  });
});

describe('main-attribute-in-bind', () => {
  it('writes the main attribute as `from`, a template as `as`, and the rest as the map', async () => {
    const text = [
      "import { bindTemplate, link, text } from '@plitzi/sdk-authoring';",
      '',
      "export const a = text('', { id: 'a', bind: [{ to: 'content', source: 'state.title' }] });",
      "export const b = link({ id: 'b', href: '#', bind: [{ to: 'label', source: 'post.name' }, bindTemplate('href', 'post.slug', '/posts/{{ source }}')] });"
    ].join('\n');

    expect((await lintText(text)).map(each => each.code)).toEqual(['main-attribute-in-bind', 'main-attribute-in-bind']);
    expect(await fixed(text)).toBe(
      [
        "import { link, text } from '@plitzi/sdk-authoring';",
        '',
        "export const a = text('', { id: 'a', from: 'state.title' });",
        "export const b = link({ id: 'b', href: '#', bind: { label: 'post.name' }, from: 'post.slug', as: '/posts/{{ source }}' });"
      ].join('\n')
    );
  });

  it('leaves alone what would author to another document', async () => {
    const findings = await lintText(
      [
        // Not last: a binding's id is its place.
        "export const a = text('', { bind: [{ to: 'content', source: 's.a' }, { to: 'title', source: 's.b', category: 'attributes' }] });",
        // The main attribute not written: `from` would leave it empty instead of its default.
        "export const b = text({ bind: [{ to: 'content', source: 's.a' }] });",
        // A list's `from` makes it controlled.
        "export const c = list({ items: [], bind: [{ to: 'items', source: 's.rows', category: 'attributes' }] });",
        // A spread may hold the main attribute or `from`.
        "export const d = text('', { ...common, bind: [{ to: 'content', source: 's.a' }] });",
        // A binding the rule cannot read.
        "export const e = text('', { bind: [helper('content'), { to: 'content', source: 's.a' }] });"
      ].join('\n')
    );

    // Only `b`, the second line: its one binding is still the map.
    expect(findings.map(each => [each.line, each.code])).toEqual([[2, 'plain-bind-array']]);
  });
});

describe('plain-bind-array', () => {
  it('writes attributes bound as they are as the map, and keeps the array for a category or a transformer', async () => {
    const text = [
      "export const a = link({ href: '#', bind: [{ to: 'label', source: 'p.name' }, { to: 'hash', source: `${r.item}.id` }] });",
      "export const b = link({ href: '#', bind: [{ to: 'label', source: 'p.name', transformers: [{ action: 'not', params: {} }] }] });"
    ].join('\n');

    expect(await fixed(text)).toBe(
      [
        "export const a = link({ href: '#', bind: { label: 'p.name', hash: `${r.item}.id` } });",
        "export const b = link({ href: '#', bind: [{ to: 'label', source: 'p.name', transformers: [{ action: 'not', params: {} }] }] });"
      ].join('\n')
    );
  });
});

describe('repeated-elements', () => {
  /** A card of ten lines, its texts and ids given: what a person writes again and again. */
  const card = (id: string, title: string, body: string): string =>
    [
      'container({',
      `  id: '${id}',`,
      "  class: 'card',",
      "  meta: { label: 'Card' },",
      '  children: [',
      `    heading('${title}', { id: '${id}-title' }),`,
      `    paragraph('${body}', { id: '${id}-body' }),`,
      "    link('More', { href: '#' })",
      '  ]',
      '})'
    ].join('\n');

  it('finds the same tree written again with other words, once for its largest copy', async () => {
    const text = [
      `export const a = ${card('a', 'One', 'First')};`,
      `export const b = ${card('b', 'Two', 'Second')};`,
      `export const c = ${card('c', 'Three', 'Third')};`
    ].join('\n');
    const findings = await lintText(text);

    expect(findings.map(each => [each.code, each.line, each.others?.map(other => other.line)])).toEqual([
      ['repeated-elements', 1, [11, 21]]
    ]);
    expect(findings[0].message).toContain('written 3 times (10 lines each)');
    expect(findings[0].fix).toBeUndefined();
  });

  it('leaves alone a tree written once in a map, short trees, and trees that differ in more than their words', async () => {
    const other = card('b', 'Two', 'Second').replace("link('More', { href: '#' })", "button('More')");
    expect(
      await lintText(
        [
          "export const rows = ['a', 'b', 'c'].map(id => container({ id, children: [text(id)] }));",
          "export const x = container({ id: 'x', children: [text('x')] });",
          "export const y = container({ id: 'y', children: [text('y')] });",
          `export const a = ${card('a', 'One', 'First')};`,
          `export const b = ${other};`
        ].join('\n')
      )
    ).toEqual([]);
  });
});
