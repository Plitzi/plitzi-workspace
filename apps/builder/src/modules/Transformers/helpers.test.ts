import { describe, expect, it } from 'vitest';

import { AUTO_PROVIDER, editorModeOf, previewOf } from './helpers';

import type { Snippet } from '@plitzi/sdk-shared';

describe('Transformers/helpers', () => {
  it('draws a snippet as a space of its elements alone, rooted at its base element', () => {
    const snippet = {
      definition: { name: 'Imported', description: '', baseElementId: 'container-1' },
      schema: { flat: { 'container-1': { id: 'container-1' } }, variables: [] },
      style: { platform: { desktop: {}, tablet: {}, mobile: {} }, mode: 'desktop-first' }
    } as unknown as Snippet;
    const preview = previewOf(snippet);

    expect(preview.definition.rootId).toBe('container-1');
    expect(Object.keys(preview.schema.flat)).toEqual(['container-1']);
    expect(preview.style).toBe(snippet.style);
  });

  it('colours what is pasted by its format, read off the text when the format is detected', () => {
    expect(editorModeOf('webflow', '')).toBe('json');
    expect(editorModeOf(AUTO_PROVIDER, '{"type":"@webflow/XscpData"}')).toBe('json');
    expect(editorModeOf(AUTO_PROVIDER, '# Title')).toBe('text');
    expect(editorModeOf(AUTO_PROVIDER, '<div></div>')).toBe('html');
    expect(editorModeOf('html-tailwind', '')).toBe('html');
  });
});
