import { describe, expect, it } from 'vitest';

/**
 * What an element runs with when an attribute was left out is what its declaration says it holds: whoever wrote it
 * without the attribute — an agent, a project — read that declaration. A form's field declared optional and drawn
 * optional was required by the hook that judges it: the form refused every visitor over a note nobody had to write.
 */
const declarations = import.meta.glob<string>('./*/*/declaration.ts', {
  query: '?raw',
  import: 'default',
  eager: true
});
const components = import.meta.glob<string>(['./*/*/**/*.tsx', '!./**/*.test.tsx', '!./**/Settings.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true
});

const FLAG_DECLARED = /^\s+(\w+): (true|false),?$/gm;
const FLAG_DEFAULT = /^\s+(\w+)(?:: \w+)? = (true|false),?$/gm;

/** The body of the declaration's own `attributes: { … }`. */
const attributesOf = (source: string): string => {
  const start = source.indexOf('attributes: {');
  let depth = 0;
  for (let at = source.indexOf('{', start); start >= 0 && at < source.length; at++) {
    depth += source[at] === '{' ? 1 : source[at] === '}' ? -1 : 0;
    if (depth === 0) {
      return source.slice(start, at);
    }
  }

  return '';
};

describe('a flag an element was written without', () => {
  it('runs as its declaration says', () => {
    const flags = Object.entries(declarations).map(([path, source]) => ({
      folder: path.replace('declaration.ts', ''),
      declared: new Map([...attributesOf(source).matchAll(FLAG_DECLARED)].map(([, name, value]) => [name, value]))
    }));
    const otherwise = flags.flatMap(({ folder, declared }) =>
      Object.entries(components)
        .filter(([path]) => path.startsWith(folder))
        .flatMap(([path, source]) =>
          [...source.matchAll(FLAG_DEFAULT)]
            .filter(([, name, value]) => declared.has(name) && declared.get(name) !== value)
            .map(([, name, value]) => `${path}: ${name} runs ${value}`)
        )
    );

    expect(flags.some(({ declared }) => declared.size > 0)).toBe(true);
    expect(otherwise).toEqual([]);
  });
});
