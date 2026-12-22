import Badge from '@plitzi/plitzi-ui/Badge';
import Button from '@plitzi/plitzi-ui/Button';
import Heading from '@plitzi/plitzi-ui/Heading';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import RuntimePower from '../RuntimePower';
import RuntimeSize from '../RuntimeSize';
import RuntimeTooSmall from '../RuntimeTooSmall';

import type { SpaceRuntimeEnvironment, SpaceRuntimeSizeOption, SpaceRuntimeWaiting } from '@plitzi/sdk-shared';

export type RuntimeEnvironmentsProps = {
  environments: SpaceRuntimeEnvironment[];
  /** Every size there is, and which the space's plan includes. */
  sizes: SpaceRuntimeSizeOption[];
  /** How long a runtime may go unused before it is stopped; 0 when the platform never stops one. */
  idleMinutes: number;
  /** Asked once something changed, to read the runtime again. */
  onChange: () => Promise<void>;
};

const STATUS: Record<
  SpaceRuntimeEnvironment['status'],
  { label: string; intent: 'success' | 'info' | 'error' | 'default' }
> = {
  ready: { label: 'Running', intent: 'success' },
  starting: { label: 'Starting', intent: 'info' },
  waiting: { label: 'Waiting to start', intent: 'default' },
  failed: { label: 'Not running', intent: 'error' },
  stopping: { label: 'Stopping', intent: 'info' },
  stopped: { label: 'Stopped', intent: 'default' }
};

/** Why a runtime waits for its code, in words for whoever manages the space. */
const WAITING_WORDS: Record<SpaceRuntimeWaiting['reason'], string> = {
  'platform-maintenance': 'Plitzi is under maintenance',
  'space-maintenance': 'this environment is under maintenance',
  'platform-down': 'the platform cannot be reached'
};

/**
 * When it last started, as the clock on this wall reads it: to the second, because a restart on a laptop takes less than
 * one — a new time is how a restart is seen at all.
 */
const clockOf = (seconds: number): string => new Date(seconds * 1000).toLocaleTimeString();

/** A runtime starting that waits for its code: why, since when and how many times it asked. */
const waitingLine = ({ reason, since, attempts }: SpaceRuntimeWaiting): string =>
  `Waiting for its code: ${WAITING_WORDS[reason]}, since ${clockOf(since)}, ${String(attempts)} ${
    attempts === 1 ? 'try' : 'tries'
  }. It starts by itself once the code arrives.`;

/** A runtime starting that waits for its code reads as waiting: it is not starting yet, and says why below. */
const statusOf = (runtime: SpaceRuntimeEnvironment): SpaceRuntimeEnvironment['status'] =>
  runtime.status === 'starting' && runtime.waitingFor ? 'waiting' : runtime.status;

/** Every environment's runtime: which code, how it is, and what it serves — and taking the runtime away. */
const RuntimeEnvironments = ({ environments, sizes, idleMinutes, onChange }: RuntimeEnvironmentsProps) => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const { showDialog } = useModal();

  const handleRemove = useCallback(async () => {
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Remove the runtime</h4>
      </Modal.Header>,
      <Modal.Body>
        <div className="px-3 py-2">
          <h4>Every environment will stop running the space’s own code, and its tasks will stop working. Remove it?</h4>
        </div>
      </Modal.Body>,
      confirmFooter('Remove', true),
      { size: 'sm' }
    );
    if (!confirmed) {
      return;
    }

    const response = await mutateNetwork('SpaceRemoveRuntime', {});
    if (response.success) {
      await onChange();
    }
  }, [mutateNetwork, onChange, showDialog]);

  return (
    <div className="flex flex-col gap-3">
      <Heading as="h6">Environments</Heading>
      {environments.map(runtime => (
        <div key={runtime.environment} className="border-ui-line flex flex-col gap-2 rounded-sm border px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-medium">{runtime.environment}</span>
              <span className="text-ui-fg-subtle truncate text-xs">
                {runtime.revision === 0 && 'The draft'}
                {runtime.revision > 0 && `Version ${String(runtime.revision)}`} · code {runtime.digest.slice(0, 12)}
              </span>
            </div>
            <Badge intent={STATUS[statusOf(runtime)].intent} size="xs" solid={false}>
              {STATUS[statusOf(runtime)].label}
            </Badge>
          </div>
          <RuntimePower runtime={runtime} idleMinutes={idleMinutes} onChange={onChange} />
          <RuntimeSize
            environment={runtime.environment}
            size={runtime.size}
            status={runtime.status}
            sizes={sizes}
            onChange={onChange}
          />
          {runtime.waitingFor && <Notice tone="caution">{waitingLine(runtime.waitingFor)}</Notice>}
          {runtime.error && <Notice tone="danger">{runtime.error}</Notice>}
          {runtime.tooSmall && <RuntimeTooSmall tooSmall={runtime.tooSmall} sizes={sizes} />}
          {runtime.status === 'ready' && (
            <span className="text-ui-fg-subtle text-xs">
              {runtime.tasks.length} tasks
              {runtime.endpoints.length > 0 && ` · answers ${runtime.endpoints.join(', ')}`}
              {runtime.startedAt !== null && ` · started ${clockOf(runtime.startedAt)}`}
            </span>
          )}
        </div>
      ))}
      <div>
        <Button size="sm" intent="danger" onClick={handleRemove}>
          Remove runtime
        </Button>
      </div>
    </div>
  );
};

export default RuntimeEnvironments;
