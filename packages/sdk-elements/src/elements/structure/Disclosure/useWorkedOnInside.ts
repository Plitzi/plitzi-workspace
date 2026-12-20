import { useBuilderStore, useCommonStoreGetter } from '@plitzi/sdk-shared/store';

import type { Schema } from '@plitzi/sdk-shared';

/** Whether `id` is `target` or holds it, however deep: read up the target's parents. */
export const holds = (flat: Schema['flat'], id: string, target: string | undefined): boolean => {
  for (let at = target; at !== undefined && Object.hasOwn(flat, at); at = flat[at].definition.parentId) {
    if (at === id) {
      return true;
    }
  }

  return false;
};

/**
 * Whether what is being worked on in the builder is this element or inside it: the person's selection, or what the
 * collaborator they follow — an agent at work — changed last. What opens a disclosure on the canvas while it is
 * edited, and closes it once the work moves elsewhere: drawn open the whole time, a menu that floats over the page hid
 * the page under it for as long as anyone edited the space. Nothing on a page a visitor sees: no builder state there.
 */
const useWorkedOnInside = (id: string): boolean => {
  const [[selected, following, collaborators]] = useBuilderStore([
    'elementSelected',
    'collaboration.following',
    'collaboration.collaborators'
  ]);
  const getFlat = useCommonStoreGetter('schema.flat');
  // Both are only ever set in the builder, whose store holds the rest: a page's store reads neither.
  const followed = following
    ? collaborators.find(collaborator => collaborator.instanceId === following)?.elementState?.selected?.elementId
    : undefined;
  if (selected === undefined && followed === undefined) {
    return false;
  }

  const flat = getFlat();

  return holds(flat, id, selected) || holds(flat, id, followed);
};

export default useWorkedOnInside;
