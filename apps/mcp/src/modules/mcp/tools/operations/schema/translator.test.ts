import { describe, expect, it } from 'vitest';

import { EMPTY_STYLE_SCHEMA } from '@plitzi/sdk-shared/style';

import { elementDetailToAI, elementView, pageSkeletonToAI, pageStylesToAI } from './translator';
import { computeVersion } from '../../../helpers';

import type { Schema, Style, StyleItem } from '@plitzi/sdk-shared';

const item = (name: string): StyleItem => ({
  name,
  type: 'class',
  cache: '',
  attributes: { base: { default: { color: 'red' } } }
});

const schema: Schema = {
  flat: {
    home: {
      id: 'home',
      attributes: { slug: '', name: 'Home', default: true },
      definition: { rootId: 'home', label: 'Page', type: 'page', items: ['field'], styleSelectors: { base: '' } }
    },
    field: {
      id: 'field',
      attributes: {},
      definition: {
        rootId: 'home',
        parentId: 'home',
        label: 'Field',
        type: 'formControl',
        items: [],
        styleSelectors: { base: 'panel wide', input: 'control compact' }
      }
    }
  },
  definition: { name: 'Stacked', permanentUrl: 'stacked' },
  variables: [],
  settings: { customCss: '' },
  pages: ['home'],
  pageFolders: [],
  components: {}
};

const style: Style = {
  ...EMPTY_STYLE_SCHEMA,
  platform: {
    desktop: Object.fromEntries(['panel', 'wide', 'control', 'compact', 'unused'].map(name => [name, item(name)])),
    tablet: {},
    mobile: {}
  }
};

describe('several classes on one selector', () => {
  it('lists each class of the base and of a slot on the element', () => {
    const detail = elementDetailToAI(schema, schema.flat.field, style);

    expect(detail.style).toEqual({ base: ['panel', 'wide'], slots: { input: ['control', 'compact'] } });
  });

  it('reads the rules of every class the page names, one by one, and none it does not', () => {
    const { definitions } = pageStylesToAI(schema, style, schema.flat.home);

    expect(definitions.map(definition => definition.ref).sort()).toEqual(['compact', 'control', 'panel', 'wide']);
  });
});

// Read back as it is written, either way: an agent that rewrites a provider it read keeps how long the page waits for it.
describe('how long the page waits for a server element', () => {
  const provider = (defer: boolean | undefined) => ({
    ...schema.flat.field,
    definition: {
      ...schema.flat.field.definition,
      runtime: 'server' as const,
      ...(defer === undefined ? {} : { defer })
    }
  });

  it('reads `defer` true and false, and nothing where it is left out', () => {
    expect(elementDetailToAI(schema, provider(true), style).defer).toBe(true);
    expect(elementDetailToAI(schema, provider(false), style).defer).toBe(false);
    expect(elementDetailToAI(schema, provider(undefined), style)).not.toHaveProperty('defer');
  });
});

/** What an op writes, a read says — and its version moves with it: a change nobody could read was one nobody could check. */
describe('what a read says of what was written', () => {
  it('an element’s anchor, motion and quiet, in its detail and its version', () => {
    const written = structuredClone(schema);
    Object.assign(written.flat.field.definition, {
      anchor: 'contact',
      motion: { enter: { effect: 'fade' } },
      quiet: ['repeated-shape']
    });

    expect(elementDetailToAI(written, written.flat.field)).toMatchObject({
      anchor: 'contact',
      motion: { enter: { effect: 'fade' } },
      quiet: ['repeated-shape']
    });
    expect(elementView(written, written.flat.field, style).version).not.toBe(
      elementView(schema, schema.flat.field, style).version
    );
  });

  it('a page’s folder, layout and own classes, in its skeleton and its version', () => {
    const written = structuredClone(schema);
    Object.assign(written.flat.home.attributes, { folder: 'blog', layout: 'shell', layoutContainer: 'main' });
    written.flat.home.definition.styleSelectors.base = 'panel';
    const skeleton = pageSkeletonToAI(written, written.flat.home, style);

    expect(skeleton).toMatchObject({
      folder: 'blog',
      layout: 'shell',
      layoutSlot: 'main',
      style: { base: ['panel'], slots: {} }
    });
    expect(computeVersion(skeleton)).not.toBe(computeVersion(pageSkeletonToAI(schema, schema.flat.home, style)));
    expect(pageSkeletonToAI(schema, schema.flat.home, style)).not.toHaveProperty('folder');
  });
});
