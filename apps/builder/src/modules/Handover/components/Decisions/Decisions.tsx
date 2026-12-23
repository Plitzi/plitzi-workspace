import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import ViewPage from '@pmodules/App/components/ViewPage';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import { pageNameOf } from '@pmodules/Reviews/helpers';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import DecisionCard from './components/DecisionCard';
import DecisionForm from './components/DecisionForm';
import { aboutLabelOf, decisionsOf } from '../../helpers';

/**
 * The decisions kept with the space: what was decided and why, for whoever comes to the project later — the next
 * designer, the client, an agent (which reads them, and writes them for the person it acts for). Who designs the space
 * writes, changes and removes them; the handover page names the latest.
 */
const Decisions = () => {
  const [[flat, pageIds, elementSelected]] = useBuilderStore(['schema.flat', 'schema.pages', 'elementSelected']);
  const { mutate } = useBuilderNetwork();
  const { may } = useSpaceAccess();
  const {
    data,
    error,
    mutate: refresh
  } = useGraphQL('SpaceDecisions', decisionsOf, undefined, {
    revalidateOnMount: true
  });
  const decisions = useMemo(() => data ?? [], [data]);
  // `new` for a decision not written yet; a decision's id while it is changed.
  const [writing, setWriting] = useState<string | undefined>();
  const [refused, setRefused] = useState<string | undefined>();
  const editable = may('spaceUpdate');
  const editing = decisions.find(note => note.id === writing);

  const pages = useMemo(() => pageIds.map(id => ({ id, name: pageNameOf(flat, id) })), [flat, pageIds]);

  const selected = useMemo(() => {
    if (!elementSelected || !Object.hasOwn(flat, elementSelected)) {
      return undefined;
    }

    return { id: elementSelected, label: flat[elementSelected].definition.label || elementSelected };
  }, [elementSelected, flat]);

  const handleNew = useCallback(() => {
    setRefused(undefined);
    setWriting('new');
  }, []);

  const handleEdit = useCallback((id: string) => {
    setRefused(undefined);
    setWriting(id);
  }, []);

  const handleCancel = useCallback(() => setWriting(undefined), []);

  const handleSave = useCallback(
    async (written: { title: string; body: string; about: { pageId?: string; elementId?: string } }) => {
      const answer = await mutate(
        'SpaceDecisionWrite',
        {
          ...(editing ? { id: editing.id } : {}),
          title: written.title,
          body: written.body,
          pageId: written.about.pageId ?? null,
          elementId: written.about.elementId ?? null,
          environment: null
        },
        true
      );
      if (answer.error) {
        setRefused(refusalOf(answer.error) ?? 'The decision could not be saved.');

        return;
      }

      setWriting(undefined);
      await refresh();
    },
    [editing, mutate, refresh]
  );

  const handleRemove = useCallback(
    async (id: string) => {
      await mutate('SpaceDecisionRemove', { id, environment: null }, true);
      await refresh();
    },
    [mutate, refresh]
  );

  return (
    <ViewPage
      title="Decisions"
      description="What was decided and why, for anyone who joins the project later: the client, the next designer or an agent."
      actions={
        editable &&
        !writing && (
          <Button size="xs" onClick={handleNew}>
            New decision
          </Button>
        )
      }
    >
      {error && !data && <ReadFailed what="The decisions" onRetry={refresh} />}
      {writing && (
        <DecisionForm
          key={writing}
          {...(editing ? { editing } : {})}
          pages={pages}
          {...(selected ? { selected } : {})}
          {...(refused ? { refused } : {})}
          onSave={handleSave}
          onCancel={handleCancel}
        />
      )}
      {data && decisions.length === 0 && !writing && (
        <EmptyState
          icon="fa-solid fa-scale-balanced"
          title="No decisions yet"
          description="When something is settled, such as a typeface or why prices exclude tax, write it down here so that nobody undoes it by mistake. Agents read these too."
        />
      )}
      {decisions.length > 0 && (
        <ul className="flex flex-col gap-2">
          {decisions.map(note => (
            <DecisionCard
              key={note.id}
              note={note}
              {...(note.about ? { about: aboutLabelOf(note.about, flat) } : {})}
              editable={editable}
              onEdit={handleEdit}
              onRemove={handleRemove}
            />
          ))}
        </ul>
      )}
    </ViewPage>
  );
};

export default Decisions;
