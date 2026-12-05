import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * Every code editor of the builder is the panels' size, `xs` — plitzi-ui's `CodeMirror` defaults to its largest, and an
 * editor written without a size read at twice the text around it (Data's did, after Functions' was made small). The
 * builder's panels of other packages count too: an element's settings, the style inspector.
 */
const WORKSPACE = path.resolve(import.meta.dirname, '../../..');
const SOURCES = ['apps/builder/src', 'packages/sdk-elements/src', 'packages/sdk-style/src'];

const sourcesIn = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'node_modules' ? [] : sourcesIn(full);
    }

    return /\.tsx$/.test(entry.name) && !/\.(test|stories)\.tsx$/.test(entry.name) ? [full] : [];
  });

/** Each `<CodeMirror …>` opening tag of a source — up to its first `>` outside braces. */
const editorTags = (source: string): string[] =>
  [...source.matchAll(/<CodeMirror\b/g)].map(({ index }) => {
    let depth = 0;
    for (let at = index; at < source.length; at += 1) {
      const char = source[at];
      depth += char === '{' ? 1 : char === '}' ? -1 : 0;
      if (depth === 0 && char === '>') {
        return source.slice(index, at + 1);
      }
    }

    return source.slice(index);
  });

describe('the builder’s code editors', () => {
  it('are all the panels’ size, xs', () => {
    const files = SOURCES.flatMap(dir => sourcesIn(path.join(WORKSPACE, dir)));
    const editors = files.flatMap(file =>
      editorTags(readFileSync(file, 'utf8')).map(tag => ({ file: path.relative(WORKSPACE, file), tag }))
    );
    const unsized = editors.filter(({ tag }) => !/\bsize="xs"/.test(tag)).map(({ file }) => file);

    expect(editors.length).toBeGreaterThan(10);
    expect(unsized).toEqual([]);
  });
});
