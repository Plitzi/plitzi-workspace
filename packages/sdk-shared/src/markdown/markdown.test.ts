import { describe, expect, it } from 'vitest';

import { codeLanguage, fencedCode, hastText, rehypeHeadingAnchors } from './index';

import type { HastNode } from './index';

const text = (value: string): HastNode => ({ type: 'text', value });

const element = (tagName: string, children: HastNode[], properties?: Record<string, unknown>): HastNode => ({
  type: 'element',
  tagName,
  children,
  ...(properties ? { properties } : {})
});

describe('markdown', () => {
  it('reads a node’s words, at any depth, and nothing that is not text', () => {
    expect(hastText(element('p', [text('a '), element('strong', [text('b')]), element('img', [], { alt: 'c' })]))).toBe(
      'a b'
    );
    expect(hastText({ type: 'text' })).toBe('');
  });

  it('gives each heading its id in order, told the ones given, and keeps what it had', () => {
    const tree: HastNode = {
      type: 'root',
      children: [
        element('h1', [text(' One ')], { title: 'kept' }),
        element('section', [element('h2', [text('One')])]),
        element('p', [text('One')])
      ]
    };

    rehypeHeadingAnchors((words, taken) => {
      const id = taken.has(words) ? `${words}-${String(taken.size + 1)}` : words;
      taken.add(id);

      return id;
    })()(tree);

    expect(tree.children?.[0].properties).toEqual({ title: 'kept', id: 'One' });
    expect(tree.children?.[1].children?.[0].properties).toEqual({ id: 'One-2' });
    expect(tree.children?.[2].properties).toBeUndefined();
  });

  it('reads a fenced block’s code and language off its `pre`', () => {
    const block = element('pre', [element('code', [text('const a = 1;\n')], { className: ['wide', 'language-ts'] })]);

    expect(fencedCode(block)).toEqual({ code: 'const a = 1;', language: 'ts' });
    expect(fencedCode(element('pre', [element('code', [text('plain')])]))).toEqual({
      code: 'plain',
      language: undefined
    });
    expect(fencedCode(element('pre', [text('no code')]))).toBeUndefined();
    expect(fencedCode(undefined)).toBeUndefined();
    expect(codeLanguage('language-html other')).toBe('html');
    expect(codeLanguage(undefined)).toBeUndefined();
  });
});
