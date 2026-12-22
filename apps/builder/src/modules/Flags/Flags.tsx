import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useMemo, useState } from 'react';

import { flagRuleFields } from '@plitzi/sdk-elements/builder';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { withForcedFlag } from '@plitzi/sdk-shared/flags';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';
import PanelSearch from '@pmodules/App/components/PanelSearch';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import PlanNotice from '@pmodules/Space/components/PlanNotice';

import FlagForm from './components/FlagForm';
import FlagItem from './components/FlagItem';
import PublishFlagsForm from './components/PublishFlagsForm';

import type { PublishFlagsValues } from './components/PublishFlagsForm';
import type { SchemaFlag } from '@plitzi/sdk-shared';

const NONE: Record<string, boolean> = {};

/**
 * The space's feature flags: declared and ruled here, previewed in the canvas, and published on their own.
 *
 * Forcing one here is the canvas's `qa` layer — what the author looks at, never saved. Flags are not part of a
 * snapshot: each environment has one set, shared by every revision it serves, and publishing them switches what the
 * environment serves now without shipping whatever else the draft holds.
 */
const Flags = () => {
  const { showDialog, showModal } = useModal();
  const { addToast } = useToast();
  const { builderHandler } = use(BuilderContext);
  const { mutate } = useBuilderNetwork();
  const [filter, setFilter] = useState('');
  const [adding, setAdding] = useState(false);
  const [[declared, resolved, routeParams = {}, queryParams = {}, visitorRoles]] = useBuilderStore([
    'schema.flags',
    'flags.resolved',
    'navigation.routeParams',
    'navigation.queryParams',
    'schema.settings.visitorRoles'
  ]);
  const [forced = NONE, setForced] = useBuilderStore('flags.overrides.qa');
  const fields = useMemo(
    () => flagRuleFields({ routeParams, queryParams, visitorRoles: Object.keys(visitorRoles ?? {}) }),
    [routeParams, queryParams, visitorRoles]
  );
  const names = useMemo(
    () => Object.keys(declared ?? {}).filter(name => name.toLowerCase().includes(filter.toLowerCase())),
    [declared, filter]
  );

  const handleSet = useCallback(
    (name: string, flag: SchemaFlag) => {
      builderHandler('schemaSetFlag', name, flag);
      setAdding(false);
    },
    [builderHandler]
  );

  const handleRemove = useCallback(
    async (name: string) => {
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>Remove feature flag</h4>
        </Modal.Header>,
        <Modal.Body>
          <p>
            Elements that depend on <b>{name}</b> will not be shown until you add it again.
          </p>
        </Modal.Body>,
        confirmFooter('Remove', name),
        { size: 'sm' }
      );

      if (confirmed) {
        builderHandler('schemaRemoveFlag', name);
      }
    },
    [builderHandler, showDialog]
  );

  const handleForce = useCallback(
    (name: string, value: boolean | undefined) => setForced(withForcedFlag(forced, name, value)),
    [forced, setForced]
  );

  const handleAdd = useCallback(() => setAdding(true), []);
  const handleCancelAdd = useCallback(() => setAdding(false), []);

  const handlePublish = useCallback(async () => {
    const values = await showModal<PublishFlagsValues>(
      <Modal.Header>
        <h4>Publish flags</h4>
      </Modal.Header>,
      ({ onSubmit, onClose }) => (
        <Modal.Body>
          <PublishFlagsForm onClose={onClose} onSubmit={onSubmit} />
        </Modal.Body>
      )
    );

    if (!values) {
      return;
    }

    const { result, error } = await mutate('SpacePublishFlags', values, true);
    if (result) {
      addToast(
        <div>
          Flags published to <b>{result.environment}</b>
        </div>,
        { appeareance: 'success', autoDismiss: true, placement: 'top-right' }
      );
    } else if (error) {
      addToast(error instanceof Error ? error.message : error, {
        appeareance: 'error',
        autoDismiss: true,
        placement: 'top-right'
      });
    }
  }, [addToast, mutate, showModal]);

  return (
    <div className="flex h-full w-full flex-col gap-2 px-3 pt-2 pb-3">
      <PlanNotice
        capability="flagsPerEnvironment"
        meanwhile="Flags are still sent to an environment each time you publish."
      />
      <PanelToolbar action={adding ? undefined : { label: 'New flag', onClick: handleAdd }}>
        <PanelSearch placeholder="Search flags" value={filter} onChange={setFilter} />
      </PanelToolbar>
      <Notice>
        Flags are separate from versions. Each environment has its own set, so going back to an older version does not
        change the flags. Publish flags updates them without a new version. Each version only keeps a copy, in case the
        environment's flags cannot be loaded.
      </Notice>
      {adding && (
        <FlagForm
          isNewRecord
          takenNames={Object.keys(declared ?? {})}
          fields={fields}
          onSubmit={handleSet}
          onClose={handleCancelAdd}
        />
      )}
      <div className="flex min-h-0 grow basis-0 flex-col gap-1 overflow-y-auto">
        {names.length === 0 && !adding && (
          <EmptyState
            size="panel"
            icon="fa-solid fa-flag"
            title="No feature flags yet"
            description="A switch that shows a feature to some visitors, or to none, without a new version."
          />
        )}
        {declared &&
          names.map(name => (
            <FlagItem
              key={name}
              name={name}
              flag={declared[name]}
              resolution={resolved?.[name]}
              forced={forced[name]}
              fields={fields}
              onUpdate={handleSet}
              onRemove={handleRemove}
              onForce={handleForce}
            />
          ))}
      </div>
      <Button size="sm" intent="secondary" iconPlacement="before" onClick={handlePublish}>
        <Button.Icon icon="fa-solid fa-rocket" />
        Publish flags
      </Button>
    </div>
  );
};

export default Flags;
