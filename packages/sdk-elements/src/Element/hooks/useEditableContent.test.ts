import { renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import useEditableContent, { contentText } from './useEditableContent';
import { EditedRowContext } from '../EditedRow';

import type { ElementLayout } from '@plitzi/sdk-shared';
import type { PropsWithChildren } from 'react';

const element = vi.hoisted(
  (): { current: { id: string; definition: object; plitziElementLayout?: ElementLayout } } => ({
    current: {
      id: 'dish-name',
      definition: { bindings: { attributes: [{ id: 'b1', to: 'content', source: 'list_menu.item.values.title' }] } }
    }
  })
);

vi.mock('./useElement', () => ({ default: () => element.current }));

vi.mock('@plitzi/sdk-shared/hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/hooks')>()),
  usePlitzi: () => ({ settings: { previewMode: false } })
}));

describe('contentText', () => {
  it('draws text as written and a number written out, 0 included', () => {
    expect(contentText('Hello')).toBe('Hello');
    expect(contentText('')).toBe('');
    expect(contentText(0)).toBe('0');
    expect(contentText(42)).toBe('42');
  });

  it('draws nothing for a binding that resolved to nothing', () => {
    expect(contentText(undefined)).toBe('');
    expect(contentText(null)).toBe('');
  });

  it('draws anything else as its JSON, so a wrong binding is visible rather than blank', () => {
    expect(contentText({ name: 'Nova' })).toBe('{"name":"Nova"}');
    expect(contentText(true)).toBe('true');
  });
});

describe('useEditableContent — a bound text with nothing to read yet', () => {
  const markIn = (within: 'none' | 'row' | 'placeholder', content?: string) =>
    renderHook(() => useEditableContent(content), {
      wrapper: ({ children }: PropsWithChildren) => createElement(EditedRowContext, { value: within }, children)
    }).result.current.emptyMark;

  it('names the field that will fill it, in the row a list with none is edited through', () => {
    expect(markIn('placeholder')).toEqual({ 'data-plitzi-waits': 'title' });
  });

  it('says nothing where the data is there, or outside such a row', () => {
    expect(markIn('placeholder', 'Paella')).toEqual({});
    expect(markIn('row')).toEqual({});
    expect(markIn('none')).toEqual({});
  });
});

describe('useEditableContent — whose words are edited where they are', () => {
  const editableIn = (plitziElementLayout?: ElementLayout): boolean => {
    element.current = { id: 'title', definition: {}, plitziElementLayout };

    return renderHook(() => useEditableContent('Welcome')).result.current.editable;
  };

  it('edits the page’s, and its layout’s', () => {
    expect(editableIn()).toBe(true);
    expect(editableIn({ slots: [], rootId: 'shell', type: 'layout' })).toBe(true);
  });

  // The page has no such element: what was typed was drawn, never saved, and gone on the next load.
  it('only draws those inside an instance of a component', () => {
    expect(editableIn({ slots: [], rootId: 'card-1', type: 'component' })).toBe(false);
  });
});
