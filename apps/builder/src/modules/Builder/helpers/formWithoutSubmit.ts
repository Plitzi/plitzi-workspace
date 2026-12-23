import type { Element, Schema } from '@plitzi/sdk-shared';

const isSubmit = ({ definition, attributes }: Element): boolean =>
  definition.type === 'button' && attributes.subType === 'submit';

/** Whether an element stands in a form nothing sends yet. `id` is the form itself or anything in it. */
export const formWithoutSubmit = (flat: Schema['flat'], id: string): boolean => {
  const elements: Record<string, Element | undefined> = flat;
  let form = elements[id];
  while (form && form.definition.type !== 'form') {
    form = form.definition.parentId ? elements[form.definition.parentId] : undefined;
  }

  const holdsSubmit = (element: Element | undefined): boolean =>
    element !== undefined &&
    (isSubmit(element) || (element.definition.items ?? []).some(item => holdsSubmit(elements[item])));

  return form !== undefined && !holdsSubmit(form);
};
