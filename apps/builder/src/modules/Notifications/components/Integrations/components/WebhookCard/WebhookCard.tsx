import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { useCallback, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { agoShort } from '../../../../helpers';

import type { SpaceWebhook, WebhookDelivery } from '@plitzi/sdk-shared/notifications';
import type { ChangeEvent } from 'react';

export type WebhookCardProps = {
  webhook: SpaceWebhook;
  onChanged: () => void;
  /** A secret to show once: what a turn answers. */
  onSecret: (secret: string) => void;
};

/** One webhook: where it sends, how its last send went, and what to do with it — test, turn its secret, switch, remove. */
const WebhookCard = ({ webhook, onChanged, onSecret }: WebhookCardProps) => {
  const { query, mutate } = useBuilderNetwork();
  const [deliveries, setDeliveries] = useState<WebhookDelivery[] | 'failed' | undefined>();

  const handleEnabled = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      await mutate('SpaceWebhookUpdate', { id: webhook.id, enabled: e.target.checked });
      onChanged();
    },
    [mutate, onChanged, webhook.id]
  );

  const handleDeliveries = useCallback(async () => {
    if (deliveries) {
      setDeliveries(undefined);

      return;
    }

    const answer = await query('SpaceWebhookDeliveries', { webhookId: webhook.id }, 'network-only', true);
    setDeliveries(answer.result?.SpaceWebhookDeliveries ?? 'failed');
  }, [deliveries, query, webhook.id]);

  const handlePing = useCallback(async () => {
    await mutate('SpaceWebhookPing', { id: webhook.id });
    onChanged();
  }, [mutate, onChanged, webhook.id]);

  const handleTurn = useCallback(async () => {
    const answer = await mutate('SpaceWebhookTurnSecret', { id: webhook.id });
    if (answer.result) {
      onSecret(answer.result);
    }
  }, [mutate, onSecret, webhook.id]);

  const handleRemove = useCallback(async () => {
    await mutate('SpaceWebhookRemove', { id: webhook.id });
    onChanged();
  }, [mutate, onChanged, webhook.id]);

  const last = webhook.lastDelivery;

  return (
    <li className="border-ui-line flex flex-col gap-2 rounded border p-3 text-xs">
      <span className="flex items-center gap-2">
        <span className="min-w-0 grow truncate font-medium">{webhook.url}</span>
        <Checkbox
          size="xs"
          id={`webhook-${webhook.id}`}
          label="On"
          checked={webhook.enabled}
          onChange={handleEnabled}
        />
      </span>
      <span className="text-ui-fg-muted">{webhook.events.join(', ')}</span>
      {last && (
        <span className={last.ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}>
          Last send {agoShort(last.at)} ago:{' '}
          {last.ok ? `answered ${String(last.status ?? 200)}` : (last.error ?? `answered ${String(last.status ?? '')}`)}
        </span>
      )}
      <span className="flex flex-wrap justify-end gap-1">
        <Button size="xs" intent="secondary" onClick={handleDeliveries}>
          {deliveries ? 'Hide deliveries' : 'Deliveries'}
        </Button>
        <Button size="xs" intent="secondary" onClick={handlePing}>
          Send a test
        </Button>
        <Button size="xs" intent="secondary" onClick={handleTurn}>
          Replace secret
        </Button>
        <Button size="xs" intent="secondary" onClick={handleRemove}>
          Remove
        </Button>
      </span>
      {deliveries === 'failed' && (
        <span className="text-red-700 dark:text-red-400">The deliveries could not be loaded.</span>
      )}
      {Array.isArray(deliveries) && deliveries.length === 0 && (
        <span className="text-ui-fg-subtle">Nothing sent yet.</span>
      )}
      {Array.isArray(deliveries) && deliveries.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {deliveries.map(delivery => (
            <li key={delivery.id} className="flex gap-2">
              <span className="w-40 shrink-0 truncate">{delivery.event}</span>
              <span className="grow">
                {delivery.status}
                {delivery.lastStatus === undefined ? '' : ` · ${String(delivery.lastStatus)}`}
                {delivery.lastError ? ` · ${delivery.lastError}` : ''}
                {` · ${String(delivery.attempts)} ${delivery.attempts === 1 ? 'try' : 'tries'}`}
              </span>
              <span className="text-ui-fg-subtle">{agoShort(delivery.at)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export default WebhookCard;
