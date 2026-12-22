import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import Select from '@plitzi/plitzi-ui/Select';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { useCallback, useMemo, useState } from 'react';
import { useSWRConfig } from 'swr';

import { confirmFooter } from '@plitzi/sdk-style/builder';
import ViewSection from '@pmodules/App/components/ViewSection';
import { formatBytes } from '@pmodules/App/helpers/bytes';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { freedBy, GROUPS, olderThanLatest, removableOf, unusedOf } from '../../helpers';
import StorageGroup from './components/StorageGroup';

import type { SpaceStorageItems } from '@plitzi/sdk-shared';

export type StorageItemsProps = {
  content: SpaceStorageItems;
  /** Whether this person manages the space: removing is theirs alone. */
  editable: boolean;
  onRemoved: () => void;
};

const KEEP = [1, 5, 10, 20];

/** What the panels of Server keep of the draft: read again once some of it is removed here. */
const DRAFT_QUERIES: readonly unknown[] = ['SpaceFunctions', 'SpaceData', 'SpaceRuntime'];

const plural = (count: number, one: string, many: string): string => `${String(count)} ${count === 1 ? one : many}`;

/**
 * What the storage keeps, item by item, and how to take it out: one thing, several — by hand, everything nothing loads,
 * the versions older than the newest few — or all that may go at once. What goes and what it frees is said before
 * anything is removed: a version that shares its code with another frees none of it, and what stays says why.
 */
const StorageItems = ({ content, editable, onRemoved }: StorageItemsProps) => {
  const { items, files } = content;
  const { mutate } = useBuilderNetwork();
  const { mutate: readAgain } = useSWRConfig();
  const { showDialog } = useModal();
  const { addToast } = useToast();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [isRemoving, setIsRemoving] = useState(false);

  // What is chosen and may still go: the list is read again after a removal, and somebody else may have published.
  const going = useMemo(
    () => new Set(items.filter(({ id, heldBy }) => heldBy === null && chosen.has(id)).map(({ id }) => id)),
    [items, chosen]
  );
  const freed = useMemo(() => freedBy(going, files), [going, files]);
  const unused = useMemo(() => unusedOf(items), [items]);
  const removable = useMemo(() => removableOf(items), [items]);
  const canChoose = editable && removable.length > 0;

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

  const remove = useCallback(
    async (ids: ReadonlySet<string>) => {
      const leaving = items.filter(({ id }) => ids.has(id));
      const versions = leaving.filter(({ group }) => group === 'version').length;
      const draft = leaving.filter(({ group }) => group === 'draft').map(({ label }) => label.toLowerCase());
      const single = leaving.length === 1 ? leaving[0] : undefined;
      const title = single ? `Remove ${single.label}` : `Remove ${String(leaving.length)} items`;
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>{title}</h4>
        </Modal.Header>,
        <Modal.Body>
          <div className="flex flex-col gap-2 text-sm">
            <p>{`This frees ${formatBytes(freedBy(ids, files), 1)} and cannot be undone.`}</p>
            {draft.length > 0 && (
              <p>
                {`Your draft loses its ${draft.join(', ')}: what uses it stops working in the builder and at the space’s own address. Published versions keep theirs.`}
              </p>
            )}
            {versions > 0 && (
              <p>
                {versions === 1
                  ? 'The version is gone whole, its pages and styles too: it can no longer be published, compared or restored.'
                  : `${String(versions)} versions are gone whole, their pages and styles too: they can no longer be published, compared or restored.`}
              </p>
            )}
          </div>
        </Modal.Body>,
        confirmFooter('Remove', 'storage'),
        { size: 'sm' }
      );
      if (!confirmed) {
        return;
      }

      setIsRemoving(true);
      const answer = await mutate('SpaceCleanStorage', { items: [...ids] });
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
      if (draft.length > 0) {
        void readAgain(key => Array.isArray(key) && DRAFT_QUERIES.includes(key[0]));
      }
    },
    [addToast, files, items, mutate, onRemoved, readAgain, showDialog]
  );

  const handleRemove = useCallback(() => void remove(going), [going, remove]);
  const handleRemoveOne = useCallback((id: string) => void remove(new Set([id])), [remove]);
  const handleEmpty = useCallback(() => void remove(new Set(removable)), [remove, removable]);

  return (
    <ViewSection
      id="storage-items"
      title="What it keeps"
      description="Each version keeps the code it was made with. Versions with the same code share it, so removing one of them frees nothing."
      actions={
        editable && (
          <Button size="sm" intent="secondary" disabled={!canChoose || isRemoving} onClick={handleEmpty}>
            Empty storage
          </Button>
        )
      }
      rows
      footer={
        canChoose && (
          <>
            <span className="text-ui-fg-muted grow text-xs" role="status">
              {going.size === 0 && 'Select what to remove, or empty all of it.'}
              {going.size > 0 && `${plural(going.size, 'item', 'items')} selected, ${formatBytes(freed, 1)} freed`}
            </span>
            {going.size > 0 && (
              <Button size="sm" intent="secondary" disabled={isRemoving} onClick={handleClear}>
                Clear
              </Button>
            )}
            <Button size="sm" intent="danger" disabled={going.size === 0 || isRemoving} onClick={handleRemove}>
              {isRemoving ? 'Removing…' : 'Remove selected'}
            </Button>
          </>
        )
      }
    >
      {editable && !canChoose && (
        <p className="text-ui-fg-muted px-5 py-3 text-xs">
          {files.length === 0
            ? 'Nothing takes room here yet. The versions below have no server code.'
            : 'Everything here is in use. Each item says what uses it: change that first, then you can remove the item.'}
        </p>
      )}
      {canChoose && (
        <div className="flex flex-wrap items-center gap-2 px-5 py-3">
          <Select
            size="sm"
            id="storage-older"
            name="older"
            aria-label="Select old versions"
            value=""
            onChange={handleOlder}
          >
            <option value="">Select old versions…</option>
            {KEEP.map(keep => (
              <option key={keep} value={String(keep)}>
                {keep === 1 ? 'All but the latest of each environment' : `All but the latest ${String(keep)}`}
              </option>
            ))}
          </Select>
          <Button size="sm" intent="secondary" disabled={unused.length === 0} onClick={handleUnused}>
            {unused.length === 0 ? 'Nothing unused' : `Select what is not used (${String(unused.length)})`}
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
              onRemove={handleRemoveOne}
            />
          )
        );
      })}
    </ViewSection>
  );
};

export default StorageItems;
