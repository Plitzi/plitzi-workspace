import { describe, expect, it } from 'vitest';

import { fixSpace, lintSpace } from '../../index';
import { addElement, withChange } from './tests/lintFixture';

import type { Documents } from './tests/lintFixture';

const messages = (documents: Documents, code: string): string[] =>
  lintSpace(documents)
    .errors.filter(issue => issue.code === code)
    .map(issue => issue.message);

/**
 * What an agent wrote meaning something the space reads under another name — an anchor among the attributes, an HTML
 * attribute's name, a heading's number in a link, an empty `alt` — said with what it meant, and fixed to it rather than
 * dropped.
 */
describe('a field of the element written as an attribute', () => {
  it('is said to go beside the attributes, where the check that asks for it finds it', () => {
    const documents = withChange(({ schema }) => {
      schema.flat.box.attributes.runtime = 'server';
    });

    expect(messages(documents, 'unknown-attribute')).toEqual([
      expect.stringContaining(
        "`runtime` is the element's own, beside its `attributes`, not one of them: `runtime: 'server'`."
      )
    ]);
  });
});

describe('an anchor written as an attribute', () => {
  const written = () =>
    withChange(({ schema }) => {
      schema.flat.box.attributes.anchor = 'policy-1';
      schema.flat['to-about'].attributes.href = '/';
      schema.flat['to-about'].attributes.hash = 'policy-1';
    });

  it('is said to be the element’s own, and the link to it names where it was written', () => {
    const documents = written();

    expect(messages(documents, 'unknown-attribute')).toEqual([
      expect.stringContaining(
        "`anchor` is the element's own, beside its `attributes`, not one of them: `anchor: 'policy-1'`."
      )
    ]);
    expect(messages(documents, 'anchor-missing')).toEqual([
      expect.stringMatching(/has "policy-1" written as an attribute `anchor`[^]*`anchor: 'policy-1'` on "box"/)
    ]);
  });

  it('is moved to the element’s own anchor by its fix, and the link lands on it', () => {
    const { schema, style, applied } = fixSpace(written());

    expect(schema.flat.box.definition.anchor).toBe('policy-1');
    expect(schema.flat.box.attributes).not.toHaveProperty('anchor');
    expect(applied.map(fix => fix.change)).toEqual([
      { on: 'attribute', op: 'remove', key: 'anchor' },
      { on: 'field', op: 'set', key: 'anchor', value: 'policy-1' }
    ]);
    expect(lintSpace({ schema, style }).errors).toEqual([]);
  });

  it('is dropped, as any attribute nothing reads, when the element already has another anchor', () => {
    const documents = withChange(({ schema }) => {
      schema.flat.box.definition.anchor = 'box';
      schema.flat.box.attributes.anchor = 'policy-1';
    });

    const { schema } = fixSpace(documents);

    expect(schema.flat.box.definition.anchor).toBe('box');
    expect(schema.flat.box.attributes).not.toHaveProperty('anchor');
  });
});

describe('an HTML attribute’s name', () => {
  const lazy = () =>
    withChange(({ schema }) => {
      addElement(schema, { id: 'photo', type: 'image', attributes: { src: '/a.webp', alt: 'A', loading: 'lazy' } });
    });

  it('names the attribute the element reads it as', () => {
    expect(messages(lazy(), 'unknown-attribute')).toEqual([
      expect.stringContaining('sets "loading", which a "image" never reads — did you mean "loadMode"?')
    ]);
  });

  it('is renamed to it by its fix, its value kept', () => {
    const { schema } = fixSpace(lazy());

    expect(schema.flat.photo.attributes).toMatchObject({ loadMode: 'lazy' });
    expect(schema.flat.photo.attributes).not.toHaveProperty('loading');
  });
});

describe('a link to a heading written with its number', () => {
  const numbered = () =>
    withChange(({ schema }) => {
      schema.flat['about-text'].definition.anchor = 'the-plan';
      schema.flat['to-about'].attributes.hash = '1-the-plan';
    });

  it('names the anchor the page carries', () => {
    expect(messages(numbered(), 'anchor-invalid')).toEqual([expect.stringContaining('carries "the-plan"')]);
  });

  it('is pointed at it by its fix — and left alone when the page carries no such anchor', () => {
    expect(fixSpace(numbered()).schema.flat['to-about'].attributes.hash).toBe('the-plan');

    const nowhere = withChange(({ schema }) => {
      schema.flat['to-about'].attributes.hash = '1-the-plan';
    });
    expect(fixSpace(nowhere).schema.flat['to-about'].attributes.hash).toBe('1-the-plan');
  });
});

describe('an empty alt', () => {
  // A marquee's second run of logos, written `alt: ''` to be skipped: said as a copy of the one that names it.
  it('on a second copy of a named picture is said as one, and fixed to decorative', () => {
    const documents = withChange(({ schema }) => {
      addElement(schema, { id: 'logo-a', type: 'image', attributes: { src: '/acme.png', alt: 'Acme' } });
      addElement(schema, { id: 'logo-b', type: 'image', attributes: { src: '/acme.png', alt: '' } });
    });
    const [issue] = lintSpace(documents).warnings.filter(each => each.code === 'image-without-alt');

    expect(issue.elementId).toBe('logo-b');
    expect(issue.message).toContain('shows the same picture as');
    expect(fixSpace(documents).schema.flat['logo-b'].attributes.decorative).toBe(true);
  });

  // A picture a Markdown document draws says its words between the brackets, and was read by no check at all.
  it('in a markdown is said, with the words it needs', () => {
    const documents = withChange(({ schema }) => {
      addElement(schema, {
        id: 'notes',
        type: 'markdown',
        attributes: { content: '# Notes\n\n![](/counter.jpg)\n\n![Beans](/beans.jpg)\n\n```\n![](/in-code.png)\n```' }
      });
      addElement(schema, { id: 'named', type: 'markdown', attributes: { content: '![The counter](/counter.jpg)' } });
    });
    const issues = lintSpace(documents).warnings.filter(issue => issue.code === 'image-without-alt');

    expect(issues.map(issue => issue.elementId)).toEqual(['notes']);
    expect(issues[0].message).toContain('draws a picture with no words — `![](/counter.jpg)`');
    expect(issues[0].message).toContain('`![The counter in the morning](/counter.jpg)`');
  });
});
