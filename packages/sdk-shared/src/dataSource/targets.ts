/**
 * Where a binding's transformer can land what it computes. Most compute a value any target takes; `styleSelector`
 * computes a class, and a class is the element's state at the slot it dresses — `initialState`, at
 * `styleSelectors.<key>`. Anywhere else it never reaches the element: in `style` it was written as inline CSS
 * (`style="base:qa-b"`). The builder offers a transformer only where it fits; authoring refuses one that does not.
 */
export const transformerFits = (action: string, category: string, to: string): boolean =>
  action !== 'styleSelector' || (category === 'initialState' && to.startsWith('styleSelectors.'));
