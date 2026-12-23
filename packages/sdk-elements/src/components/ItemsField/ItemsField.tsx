import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { useCallback, useMemo, useState } from 'react';

import ItemFields from './ItemFields';
import { copyOf, itemFields, itemTitle, movedItem, newItem, withItem } from './items';

export type ItemsFieldProps = {
  items: readonly unknown[];
  /** The field that names each row; left out, `id`. */
  itemKey?: string;
  /** Where the items come from when they are bound: written there, and only shown as such here. */
  boundTo?: string;
  onChange: (items: unknown[]) => void;
};

type ItemActionProps = { title: string; icon: string; disabled?: boolean; onClick: () => void };

const ItemAction = ({ title, icon, disabled = false, onClick }: ItemActionProps) => (
  <Button size="xs" intent="secondary" title={title} aria-label={title} disabled={disabled} onClick={onClick}>
    <Button.Icon icon={icon} />
  </Button>
);

/**
 * What a list repeats, written here: a menu's dishes, a team's people. On the canvas only the first row is the template
 * — its words are each item's — so this is the one place those words are changed, added, put in order and taken out.
 */
const ItemsField = ({ items, itemKey = '', boundTo, onChange }: ItemsFieldProps) => {
  const [open, setOpen] = useState<number>();
  const fields = useMemo(() => itemFields(items), [items]);

  const handleChange = useCallback(
    (index: number, item: unknown) => onChange(withItem(items, index, item)),
    [items, onChange]
  );

  const handleAdd = useCallback(() => {
    onChange([...items, newItem(items, itemKey)]);
    setOpen(items.length);
  }, [items, itemKey, onChange]);

  const handleMove = (index: number, to: number) => () => {
    onChange(movedItem(items, index, to));
    setOpen(to);
  };

  const handleDuplicate = (index: number) => () => {
    onChange([...items.slice(0, index + 1), copyOf(items[index], items, itemKey), ...items.slice(index + 1)]);
    setOpen(index + 1);
  };

  const handleRemove = (index: number) => () => {
    onChange(items.filter((_item, at) => at !== index));
    setOpen(undefined);
  };

  const handleToggle = (index: number) => () => setOpen(current => (current === index ? undefined : index));

  if (boundTo !== undefined) {
    return (
      <p className="text-ui-fg-subtle m-0 text-xs">
        Its items come from <code className="text-ui-fg break-all">{boundTo}</code>, chosen in Bindings: change them
        where that data is kept.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-ui-fg text-xs font-medium">
          Items <span className="text-ui-fg-subtle font-normal">{items.length}</span>
        </span>
        <Button size="xs" intent="secondary" onClick={handleAdd}>
          Add item
        </Button>
      </div>
      {items.length === 0 && (
        <p className="text-ui-fg-subtle m-0 text-xs">
          Nothing to repeat yet: add an item here, or bind Items to your data in Bindings.
        </p>
      )}
      {items.length > 0 && (
        <ul className="border-ui-line divide-ui-line m-0 flex list-none flex-col divide-y rounded-md border p-0">
          {items.map((item, index) => {
            const isOpen = open === index;

            return (
              <li key={index}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={handleToggle(index)}
                  className="text-ui-fg hover:bg-ui-hover focus-visible:ring-primary-500 flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs outline-none focus-visible:ring-2"
                >
                  <i
                    aria-hidden
                    className={clsx('fa-solid fa-chevron-right text-ui-fg-subtle text-[10px] transition-transform', {
                      'rotate-90': isOpen
                    })}
                  />
                  <span className="truncate">{itemTitle(item, index)}</span>
                </button>
                {isOpen && (
                  <div className="flex flex-col gap-3 px-2 pt-1 pb-3">
                    <ItemFields item={item} index={index} fields={fields} onChange={handleChange} />
                    <div className="flex justify-end gap-1">
                      <ItemAction
                        title="Move up"
                        icon="fa-solid fa-arrow-up"
                        disabled={index === 0}
                        onClick={handleMove(index, index - 1)}
                      />
                      <ItemAction
                        title="Move down"
                        icon="fa-solid fa-arrow-down"
                        disabled={index === items.length - 1}
                        onClick={handleMove(index, index + 1)}
                      />
                      <ItemAction title="Duplicate" icon="fa-regular fa-copy" onClick={handleDuplicate(index)} />
                      <ItemAction title="Remove" icon="fa-regular fa-trash-can" onClick={handleRemove(index)} />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default ItemsField;
