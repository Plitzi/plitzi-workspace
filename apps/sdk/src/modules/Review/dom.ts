import { ELEMENT_MARKER, GUEST_KEY } from './helpers';

/** A node of the overlay, its text set as text: nothing a person wrote is ever read as markup. */
export const node = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  text?: string
): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
};

export const readGuestToken = (): string | undefined => {
  try {
    return window.localStorage.getItem(GUEST_KEY) ?? undefined;
  } catch {
    return undefined;
  }
};

export const dropGuestToken = (): void => {
  try {
    window.localStorage.removeItem(GUEST_KEY);
  } catch {
    // Nothing kept, nothing to drop.
  }
};

export const keepGuestToken = (guestToken: string): void => {
  try {
    window.localStorage.setItem(GUEST_KEY, guestToken);
  } catch {
    // A browser that keeps nothing asks for the name again on the next visit: the comments are kept either way.
  }
};

export const elementOnPage = (elementId: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[${ELEMENT_MARKER}="${CSS.escape(elementId)}"]`);
