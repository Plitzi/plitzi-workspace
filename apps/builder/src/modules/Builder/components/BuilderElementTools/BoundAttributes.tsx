import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';

const LIST_SOURCE = /^list_([^.]+)\.item\b/;

type BoundAttributeProps = { name: string; source: string };

const BoundAttribute = ({ name, source }: BoundAttributeProps) => {
  const setSelected = useBuilderStoreGetter('setSelected');
  const listId = LIST_SOURCE.exec(source)?.[1];
  const [list = undefined] = useBuilderStore(`schema.flat.${listId ?? ''}`);
  // Written in the list itself: from an element of its row, a press away.
  const writtenInList =
    list !== undefined &&
    !list.definition.bindings?.attributes?.some(({ to, enabled }) => to === 'items' && enabled !== false);

  const handleClick = useCallback(() => setSelected()(listId), [listId, setSelected]);

  return (
    <li className="flex items-center justify-between gap-2">
      <span className="min-w-0">
        <span className="text-ui-fg inline-block font-medium first-letter:uppercase">{name}</span> comes from{' '}
        <code className="text-ui-fg break-all">{source}</code>
      </span>
      {writtenInList && (
        <Button size="xs" intent="secondary" onClick={handleClick} className="shrink-0">
          Edit the items
        </Button>
      )}
    </li>
  );
};

export type BoundAttributesProps = { attributes: Record<string, string> };

/**
 * The attributes a binding fills, above the fields that would write them: what is typed there is never what is shown.
 * Each says where its value comes from, and an element of a repeated row leads to the list whose items hold it.
 */
const BoundAttributes = ({ attributes }: BoundAttributesProps) => {
  const bound = Object.entries(attributes);
  if (bound.length === 0) {
    return null;
  }

  return (
    <ul className="border-ui-line bg-ui-raised text-ui-fg-subtle m-0 mt-1 flex list-none flex-col gap-2 rounded-md border p-2 text-xs">
      {bound.map(([name, source]) => (
        <BoundAttribute key={name} name={name} source={source} />
      ))}
    </ul>
  );
};

export default BoundAttributes;
