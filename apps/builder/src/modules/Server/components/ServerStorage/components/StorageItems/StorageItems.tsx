import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import Select from '@plitzi/plitzi-ui/Select';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useMemo, useState } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';
import ViewSection from '@pmodules/App/components/ViewSection';
import { formatBytes } from '@pmodules/App/helpers/bytes';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { freedBy, GROUPS, olderThanLatest, unusedOf } from '../../helpers';
import StorageGroup from './components/StorageGroup';

import type { SpaceStorageItems } from '@plitzi/sdk-shared';

export type StorageItemsProps = {
  content: SpaceStorageItems;
  /** Whether this person manages the space: removing is theirs alone. */
  editable: boolean;
  onRemoved: () => void;
};

const KEEP = [1, 5, 10, 20];

const plural = (count: number, one: string, many: string): string => `${String(count)} ${count === 1 ? one : many}`;

/**
 * What the storage keeps, item by item, to choose what goes: by hand, or everything nothing loads, or the versions older
 * than the newest few. What the choice frees is said before anything is removed — a version that shares its code with
 * another frees none of it.
 */
const StorageItems = ({ content, editable, onRemoved }: StorageItemsProps) => {
  const { items, files } = content;
  const { mutate } = useBuilderNetwork();
  const { showDialog } = useModal();
  const { addToast } = useToast();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [isRemoving, setIsRemoving] = useState(false);

  // What is chosen and may still go: the list is read again after a removal, and somebody else may have published.
  const going = useMemo(
    () => new Set(items.filter(({ id, heldBy }) => heldBy === null && chosen.has(id)).map(({ id }) => id)),
    [items, chosen]
  );
  const versions = items.filter(({ id, group }) => group === 'version' && going.has(id)).length;
  const freed = useMemo(() => freedBy(going, files), [going, files]);
  const unused = useMemo(() => unusedOf(items), [items]);
  const canChoose = editable && items.some(({ heldBy }) => heldBy === null);

  const handleToggle = useCallback(
    (id: string) =>
      setChosen(state => {
        const next = new Set(state);
        if (!next.delete(id)) {
          next.add(id);
        }

        return next;
      }),
    []
  );

  const handleUnused = useCallback(() => setChosen(state => new Set([...state, ...unused])), [unused]);

  const handleOlder = useCallback(
    (keep: string) => {
      if (keep !== '') {
        setChosen(
          state =>
            new Set([...[...state].filter(id => !id.startsWith('version:')), ...olderThanLatest(items, Number(keep))])
        );
      }
    },
    [items]
  );

  const handleClear = useCallback(() => setChosen(new Set()), []);

  const handleRemove = useCallback(async () => {
    const others = going.size - versions;
    const what = [
      ...(versions > 0 ? [plural(versions, 'version', 'versions')] : []),
      ...(others > 0 ? [plural(others, 'other item', 'other items')] : [])
    ].join(' and ');
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>{`Remove ${what}`}</h4>
      </Modal.Header>,
      <Modal.Body>
        <p>{`This frees ${formatBytes(freed, 1)} and cannot be undone.`}</p>
        {versions > 0 && (
          <p>
            A removed version is gone whole, its pages and styles too: it can no longer be published, compared or
            restored.
          </p>
        )}
      </Modal.Body>,
      confirmFooter('Remove', 'storage'),
      { size: 'sm' }
    );
    if (!confirmed) {
      return;
    }

    setIsRemoving(true);
    const answer = await mutate('SpaceCleanStorage', { items: [...going] });
    setIsRemoving(false);
    if (!answer.success || !answer.result) {
      return;
    }

    const { removed, freed: freedNow, kept } = answer.result;
    const names = new Map(items.map(({ id, label }) => [id, label]));
    addToast(
      <div>
        <div>{`Removed ${plural(removed.length, 'item', 'items')} (${formatBytes(freedNow, 1)}).`}</div>
        {kept.map(({ id, why }) => (
          <div key={id}>{`${names.get(id) ?? id} stayed: ${why}`}</div>
        ))}
      </div>,
      { appeareance: kept.length > 0 ? 'warning' : 'success', autoDismiss: kept.length === 0, placement: 'top-right' }
    );
    setChosen(new Set());
    onRemoved();
  }, [addToast, freed, going, items, mutate, onRemoved, showDialog, versions]);

  return (
    <ViewSection
      id="storage-items"
      title="What it keeps"
      description="Each version keeps the code it was made with. Versions with the same code share it, so removing one of them frees nothing."
      rows
      footer={
        canChoose && (
          <>
            <span className="text-ui-fg-muted grow text-xs" role="status">
              {going.size === 0 && 'Choose what to remove.'}
              {going.size > 0 && `${plural(going.size, 'item', 'items')} chosen, ${formatBytes(freed, 1)} freed`}
            </span>
            {going.size > 0 && (
              <Button size="sm" intent="secondary" disabled={isRemoving} onClick={handleClear}>
                Clear
              </Button>
            )}
            <Button size="sm" intent="danger" disabled={going.size === 0 || isRemoving} onClick={handleRemove}>
              {isRemoving ? 'Removing…' : 'Remove'}
            </Button>
          </>
        )
      }
    >
      {editable && !canChoose && (
        <p className="text-ui-fg-muted px-5 py-3 text-xs">Nothing to remove: the space uses all of it.</p>
      )}
      {canChoose && (
        <div className="flex flex-wrap items-center gap-2 px-5 py-3">
          <Select
            size="sm"
            id="storage-older"
            name="older"
            aria-label="Choose old versions"
            value=""
            onChange={handleOlder}
          >
            <option value="">Choose old versions…</option>
            {KEEP.map(keep => (
              <option key={keep} value={String(keep)}>
                {keep === 1 ? 'All but the latest of each environment' : `All but the latest ${String(keep)}`}
              </option>
            ))}
          </Select>
          <Button size="sm" intent="secondary" disabled={unused.length === 0} onClick={handleUnused}>
            {unused.length === 0 ? 'Nothing unused' : `Choose what is not used (${String(unused.length)})`}
          </Button>
        </div>
      )}
      {GROUPS.map(({ id, title }) => {
        const own = items.filter(({ group }) => group === id);

        return (
          own.length > 0 && (
            <StorageGroup
              key={id}
              title={title}
              items={own}
              files={files}
              going={going}
              editable={editable}
              onToggle={handleToggle}
            />
          )
        );
      })}
    </ViewSection>
  );
};

export default StorageItems;
