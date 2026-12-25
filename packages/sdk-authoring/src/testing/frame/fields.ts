import type { PageWindow } from '../e2e';

/** A field of the page given a value as typing gives it, so what listens — React's value tracking — takes it for an edit. */

/** Writes the value through the field's own setter, or says it has none: it is no field. */
export const writeValue = (node: Element, text: string): boolean => {
  const editable = node.getAttribute('contenteditable');
  if (editable !== null && editable !== 'false') {
    node.textContent = text;

    return true;
  }

  // The prototype's setter, not the node's own: React keeps the last value it saw on the node, and a value written past
  // it is what it takes for an edit.
  const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value');
  const setter: unknown = descriptor ? Reflect.get(descriptor, 'set') : undefined;
  if (typeof setter !== 'function') {
    return false;
  }

  Reflect.apply(setter, node, [text]);

  return true;
};

/** The page told the field changed: what each key tells, and what leaving the field does. */
export const tellChanged = (view: PageWindow, node: Element): void => {
  node.dispatchEvent(new view.InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  node.dispatchEvent(new view.Event('change', { bubbles: true }));
};

/** Why a visitor could not type in it, or nothing. */
export const untypable = (node: Element): string | undefined =>
  Reflect.get(node, 'readOnly') === true ? 'the field is read-only: a visitor cannot type in it' : undefined;

/** The value of a select's option named by its value or its label — as a browser driver chooses one — or none. */
export const optionValue = (node: Element, wanted: string): string | undefined => {
  const options = [...node.querySelectorAll('option')];

  return (options.find(option => option.value === wanted) ?? options.find(option => option.label === wanted))?.value;
};
