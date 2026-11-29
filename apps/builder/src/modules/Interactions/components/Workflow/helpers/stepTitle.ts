/**
 * What a step is called where it is listed: its own title — or, never titled (left empty, or its task's id), what its
 * kind is called, as its picker names it. Never `transform.template`.
 */
export const stepTitle = (title: string, action: string, definitionTitle: string | undefined): string =>
  title.trim() === '' || title === action ? (definitionTitle ?? title) : title;
