import { afterEach, describe, expect, it } from 'vitest';

import { isEditingText, selectWhenEdited } from './editingText';

const draw = (html: string): HTMLElement => {
  document.body.innerHTML = html;
  const first = document.body.firstElementChild;
  if (!(first instanceof HTMLElement)) {
    throw new Error('Nothing was drawn');
  }

  return first;
};

afterEach(() => {
  document.removeEventListener('focusin', selectWhenEdited);
  document.body.innerHTML = '';
});

describe('a text edited in place', () => {
  it('starts with the whole of it selected, so what is typed replaces it', () => {
    document.addEventListener('focusin', selectWhenEdited);
    const text = draw('<div contenteditable="true" tabindex="0">Welcome to Plitzi</div>');
    text.focus();

    expect(document.getSelection()?.toString()).toBe('Welcome to Plitzi');
  });

  it('leaves the selection alone when what is focused is no text being edited', () => {
    document.getSelection()?.removeAllRanges();
    document.addEventListener('focusin', selectWhenEdited);
    draw('<button>Buy</button>').focus();

    expect(document.getSelection()?.toString()).toBe('');
  });

  it('keeps copying and pasting to itself, as a field does', () => {
    expect(isEditingText(draw('<div contenteditable="true">x</div>'))).toBe(true);
    expect(isEditingText(draw('<input />'))).toBe(true);
    expect(isEditingText(draw('<div contenteditable="false">x</div>'))).toBe(false);
    expect(isEditingText(null)).toBe(false);
  });
});
