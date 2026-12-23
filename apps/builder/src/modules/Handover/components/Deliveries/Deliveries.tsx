import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useState } from 'react';

import { notesWriterOf } from '@plitzi/sdk-shared/handover';
import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import { snapshotKey, snapshotOfKey, versionTitle } from '@pmodules/Reviews/helpers';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import MarkdownDoc from '../MarkdownDoc';

import type { SpaceSnapshot } from '@plitzi/sdk-shared';
import type { DeliveryNotes } from '@plitzi/sdk-shared/handover';
import type { TSpaceDelivery } from '@plitzi/sdk-shared/network';

// Named as none: the builder fills in its own environment — the draft's — where a query names none.
const RECENT = { environment: null, limit: 30 };

const snapshotsOf = (response: { SpaceSnapshots: SpaceSnapshot[] } | undefined) => response?.SpaceSnapshots ?? [];

const deliveriesOf = (response: { SpaceDeliveries: TSpaceDelivery[] } | undefined) => response?.SpaceDeliveries ?? [];

/**
 * The versions handed over, with their notes — and marking one delivered: a snapshot, its notes drafted from what it
 * brings since the last one, edited, then kept. Marking takes the right to publish.
 */
const Deliveries = () => {
  const { query, mutate } = useBuilderNetwork();
  const { may } = useSpaceAccess();
  const { data: snapshots = [] } = useGraphQL('SpaceSnapshots', snapshotsOf, RECENT, { revalidateOnMount: true });
  const {
    data,
    error,
    mutate: refresh
  } = useGraphQL('SpaceDeliveries', deliveriesOf, undefined, {
    revalidateOnMount: true
  });
  const deliveries = data ?? [];
  const [picked, setPicked] = useState('');
  const [notes, setNotes] = useState('');
  const [drafted, setDrafted] = useState<DeliveryNotes['drafted']>();
  const [refused, setRefused] = useState<string | undefined>();

  const handlePick = useCallback(
    async (value: string) => {
      setPicked(value);
      const version = snapshotOfKey(value);
      setDrafted(undefined);
      if (!version) {
        setNotes('');

        return;
      }

      const answer = await query('SpaceDeliveryNotes', version, 'network-only', true);
      setNotes(answer.result?.SpaceDeliveryNotes.notes ?? '');
      setDrafted(answer.result?.SpaceDeliveryNotes.drafted ?? undefined);
    },
    [query]
  );

  const handleNotes = useCallback((value: string) => setNotes(value), []);

  const handleDeliver = useCallback(async () => {
    const version = snapshotOfKey(picked);
    if (!version) {
      return;
    }

    const answer = await mutate('SpaceMarkDelivered', { ...version, notes }, true);
    if (!answer.result) {
      setRefused(refusalOf(answer.error) ?? 'The version could not be marked as delivered.');

      return;
    }

    setRefused(undefined);
    setPicked('');
    setNotes('');
    setDrafted(undefined);
    await refresh();
  }, [mutate, notes, picked, refresh]);

  return (
    <ViewPage title="Deliveries" description="The versions delivered to the client, with what is new in each one.">
      {may('spacePublish') && (
        <ViewSection
          title="Mark a version as delivered"
          description="Its notes are drafted for you from the changes. Edit them first."
        >
          {refused && <Notice tone="caution">{refused}</Notice>}
          <Select size="xs" label="Version" value={picked} onChange={handlePick}>
            <option value="">Pick a version…</option>
            {snapshots.map(snapshot => (
              <option key={snapshotKey(snapshot)} value={snapshotKey(snapshot)}>
                {versionTitle(snapshot)}
                {snapshot.description ? ` — ${snapshot.description}` : ''}
              </option>
            ))}
          </Select>
          {picked && <TextArea size="xs" label="Notes" rows={10} value={notes} onChange={handleNotes} />}
          {picked && (
            <p className="text-ui-fg-subtle text-[11px]">
              {drafted
                ? `Written by ${notesWriterOf(drafted)}, ${new Date(drafted.at).toLocaleDateString()}. Read them before delivering.`
                : 'Drafted from the changes in the version.'}
            </p>
          )}
          <Button size="xs" className="self-end" disabled={!picked || !notes.trim()} onClick={handleDeliver}>
            Mark as delivered
          </Button>
        </ViewSection>
      )}
      {error && !data && <ReadFailed what="The deliveries" onRetry={refresh} />}
      {data && deliveries.length === 0 && (
        <EmptyState
          icon="fa-solid fa-box-open"
          title="No versions delivered yet"
          description="Each version you mark as delivered is listed here with its notes: what the client received, and when."
        />
      )}
      {deliveries.map(delivery => (
        <ViewSection
          key={delivery.id}
          title={versionTitle(delivery)}
          description={`Delivered by @${delivery.by.name}, ${new Date(delivery.at).toLocaleDateString()}`}
        >
          <MarkdownDoc markdown={delivery.notes} />
        </ViewSection>
      ))}
    </ViewPage>
  );
};

export default Deliveries;
