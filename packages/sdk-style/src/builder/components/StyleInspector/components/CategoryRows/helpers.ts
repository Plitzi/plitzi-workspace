/**
 * The panel holds a hundred fields: each is a quiet fill, with its edge drawn only under the pointer or with the focus.
 * Said once, on what holds the fields, through the colours the kit's inputs and the inspector's own controls read.
 */
export const QUIET_FIELDS = '[--color-ui-raised:var(--color-ui-hover)] [--color-ui-line-strong:transparent]';

/** On what holds a row's fields: each shows its edge under the pointer. */
export const FIELD_EDGES =
  '*:hover:[--color-ui-line-strong:color-mix(in_oklab,var(--color-ui-fg-subtle)_50%,transparent)]';

/** On a row that takes the whole line of its category, however many columns it is in. */
export const WHOLE_ROW = 'col-span-full';
