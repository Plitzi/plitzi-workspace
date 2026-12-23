/** What the editor called a step before anything was chosen for it; stored so by older spaces. */
const PLACEHOLDER_TITLE = /^New (flow|trigger|step|callback|globalCallback|task|utility)$/i;

const isUntitled = (title: string, action: string): boolean =>
  title.trim() === '' || title === action || PLACEHOLDER_TITLE.test(title);

/**
 * What a step is called where it is listed: its own title — or, never titled (left empty, its task's id, `New Trigger`),
 * what its kind is called, as its picker names it. Never `transform.template`.
 */
export const stepTitle = (title: string, action: string, definitionTitle: string | undefined): string =>
  isUntitled(title, action) ? (definitionTitle ?? title) : title;

/** What a step is called once another kind is chosen for it: its new kind, unless a person had named it. */
export const titleAfterChoosing = (
  title: string,
  action: string,
  definitionTitle: string | undefined,
  chosenTitle: string
): string => (isUntitled(title, action) || title === definitionTitle ? chosenTitle : title);
