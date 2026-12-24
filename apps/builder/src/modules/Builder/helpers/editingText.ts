import { elementOf } from '@plitzi/sdk-shared/helpers';

const EDITED = '[contenteditable="true"]';

/** The element whose words are being edited in place, when `target` is in it. */
export const editedTextOf = (target: EventTarget | null): HTMLElement | null =>
  elementOf(target)?.closest<HTMLElement>(EDITED) ?? null;

/** Whether words are being typed where an event comes from: copying and pasting there are the text's, not the element's. */
export const isEditingText = (target: EventTarget | null): boolean =>
  (elementOf(target)?.closest(`input, textarea, select, ${EDITED}`) ?? null) !== null;

/** What each text said as its editing started. */
const saidAtFirst = new WeakMap<Element, string>();

/**
 * Selects the whole of a text as its editing starts: what is typed replaces it, and a click in it places the caret. It
 * started with the caret before the first letter, and what was typed ran into the words there were.
 */
export const selectWhenEdited = (event: FocusEvent): void => {
  const edited = editedTextOf(event.target);
  if (edited && edited === event.target) {
    saidAtFirst.set(edited, edited.textContent);
    edited.ownerDocument.defaultView?.getSelection()?.selectAllChildren(edited);
  }
};

/**
 * Ends the editing of a text still being typed as the builder is left, and says whether it had changed: a text is kept
 * once its editing ends, so a reload with the caret in it lost the words with nothing asked.
 */
export const endEditing = (canvas: Document | undefined): boolean => {
  const edited = editedTextOf(canvas?.activeElement ?? null);
  if (!edited || !(saidAtFirst.has(edited) && saidAtFirst.get(edited) !== edited.textContent)) {
    return false;
  }

  edited.blur();

  return true;
};

/**
 * Escape ends the editing of an element's words and keeps them, as clicking away does: it threw away what had been typed,
 * with nothing asked, and undo is what takes a change back. A name being edited in the builder's own interface is not an
 * element's words: Escape still cancels it there. Heard before the text's own keys, which is where they were dropped.
 */
export const keepWordsOnEscape = (event: KeyboardEvent): void => {
  const edited = event.key === 'Escape' ? editedTextOf(event.target) : null;
  // Mid-composition (an accent, an input method) Escape is the composition's.
  if (!edited?.closest('.plitzi-component') || event.isComposing) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  edited.blur();
};
