import { afterEach, describe, expect, it, vi } from 'vitest';

import { endEditing, isEditingText, keepWordsOnEscape, selectWhenEdited } from './editingText';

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
  document.removeEventListener('keydown', keepWordsOnEscape, true);
  document.body.innerHTML = '';
});

describe('a text edited in place', () => {
  it('starts with the whole of it selected, so what is typed replaces it', () => {
    document.addEventListener('focusin', selectWhenEdited);
    const text = draw('<div contenteditable="true" tabindex="0">Welcome to Plitzi</div>');
    text.focus();

    expect(document.getSelection()?.toString()).toBe('Welcome to Plitzi');
  });

  it('ends, keeping its words, as the builder is left with the caret in it — and asks nothing when it is as it was', () => {
    document.addEventListener('focusin', selectWhenEdited);
    const text = draw('<div contenteditable="true" tabindex="0">Welcome</div>');
    const ended = vi.fn();
    text.addEventListener('blur', ended);
    text.focus();
    expect(endEditing(document)).toBe(false);
    expect(ended).not.toHaveBeenCalled();

    text.textContent = 'Welcome home';
    expect(endEditing(document)).toBe(true);
    expect(ended).toHaveBeenCalledOnce();
    expect(endEditing(document)).toBe(false);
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

  // The text's own Escape put its first words back, and what had been typed was gone with nothing asked.
  it('ends on Escape keeping what was typed, before the text hears the key', () => {
    document.addEventListener('keydown', keepWordsOnEscape, true);
    const element = draw('<div class="plitzi-component"><div contenteditable="true" tabindex="0">Welcome</div></div>');
    const text = element.firstElementChild as HTMLElement;
    const heard = vi.fn();
    text.addEventListener('keydown', heard);
    text.focus();
    text.textContent = 'Welcome home';

    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    text.dispatchEvent(escape);

    expect(document.activeElement).not.toBe(text);
    expect(text.textContent).toBe('Welcome home');
    expect(escape.defaultPrevented).toBe(true);
    expect(heard).not.toHaveBeenCalled();
  });

  it('leaves Escape to a name edited in the builder’s own interface, which cancels it, and to a finished text', () => {
    document.addEventListener('keydown', keepWordsOnEscape, true);
    const heard = vi.fn();
    for (const html of [
      '<div contenteditable="true" tabindex="0">Hero</div>',
      '<div class="plitzi-component" tabindex="0">Welcome</div>'
    ]) {
      const drawn = draw(html);
      drawn.addEventListener('keydown', heard);
      drawn.focus();
      drawn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    }

    expect(heard).toHaveBeenCalledTimes(2);
  });
});
