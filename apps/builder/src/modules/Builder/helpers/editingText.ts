import { elementOf } from '@plitzi/sdk-shared/helpers';

const EDITED = '[contenteditable="true"]';

/** The element whose words are being edited in place, when `target` is in it. */
export const editedTextOf = (target: EventTarget | null): Element | null => elementOf(target)?.closest(EDITED) ?? null;

/** Whether words are being typed where an event comes from: copying and pasting there are the text's, not the element's. */
export const isEditingText = (target: EventTarget | null): boolean =>
  (elementOf(target)?.closest(`input, textarea, select, ${EDITED}`) ?? null) !== null;

/**
 * Selects the whole of a text as its editing starts: what is typed replaces it, and a click in it places the caret. It
 * started with the caret before the first letter, and what was typed ran into the words there were.
 */
export const selectWhenEdited = (event: FocusEvent): void => {
  const edited = editedTextOf(event.target);
  if (edited && edited === event.target) {
    edited.ownerDocument.defaultView?.getSelection()?.selectAllChildren(edited);
  }
};
