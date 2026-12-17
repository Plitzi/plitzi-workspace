/**
 * Where a binding's transformer can land what it computes. Most compute a value any target takes; two compute what only
 * the element's state holds: `styleSelector` a class, kept at the slot it dresses (`initialState`, at
 * `styleSelectors.<key>`), and `styleVariant` the variants its classes use (`initialState`, at `styleVariant`).
 * Anywhere else what they compute never reaches the element — in `style` a class was written as inline CSS
 * (`style="base:qa-b"`). The builder offers a transformer only where it fits; authoring refuses one that does not.
 */
const TRANSFORMER_TARGETS: Record<string, { fits: (category: string, to: string) => boolean; where: string }> = {
  styleSelector: {
    fits: (category, to) => category === 'initialState' && to.startsWith('styleSelectors.'),
    where: "`category: 'initialState'`, `to: 'styleSelectors.base'` (or the slot's key)"
  },
  styleVariant: {
    fits: (category, to) => category === 'initialState' && to === 'styleVariant',
    where: "`category: 'initialState'`, `to: 'styleVariant'`"
  }
};

/** Whether a transformer can land what it computes on a binding's target. */
export const transformerFits = (action: string, category: string, to: string): boolean =>
  !Object.hasOwn(TRANSFORMER_TARGETS, action) || TRANSFORMER_TARGETS[action].fits(category, to);

/** Where a transformer with a target of its own lands, as a binding is written — none for one that fits anywhere. */
export const transformerTargetOf = (action: string): string | undefined =>
  Object.hasOwn(TRANSFORMER_TARGETS, action) ? TRANSFORMER_TARGETS[action].where : undefined;
