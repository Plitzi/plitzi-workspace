/**
 * Whether the page is shown as a guest while a journey is on the canvas: unless its test account is laid over it, or
 * the session is no longer the editor's — one the journey signed in to, which is then what it reads. Told by who it is
 * of: the editor's own is renewed at any moment, with another token.
 */
export const playsAsGuest = (
  onCanvas: boolean,
  accountLaid: boolean,
  person: number | undefined,
  editor: number | undefined
): boolean => onCanvas && !accountLaid && person === editor;
