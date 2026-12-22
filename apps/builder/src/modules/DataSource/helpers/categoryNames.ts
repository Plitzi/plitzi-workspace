import type { BindingCategory } from '@plitzi/sdk-shared';

/** What each kind of binding is called: what it changes on the element, not the field that keeps it. */
export const CATEGORY_NAMES: Record<BindingCategory, string> = {
  attributes: 'Attributes',
  style: 'Style',
  initialState: 'Visibility and variants'
};
