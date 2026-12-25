import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useEffect, useState } from 'react';

import { SPACE_EVENT_KINDS } from '@plitzi/sdk-shared/notifications';
import CopyButton from '@pmodules/App/components/CopyButton';
import Notice from '@pmodules/App/components/Notice';
import ViewPage from '@pmodules/App/components/ViewPage';
import ViewSection from '@pmodules/App/components/ViewSection';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import EventPicker from './components/EventPicker';
import SlackChannel from './components/SlackChannel';
import WebhookCard from './components/WebhookCard';

import type { SpaceEventKind, SpaceSlack, SpaceWebhook } from '@plitzi/sdk-shared/notifications';

/**
 * Where the space's events go besides the builder: webhooks — any URL, each send signed and tried again until it
 * lands — and a Slack channel. Set by who manages the space; they come with the plan that gives it its comments.
 */
const Integrations = () => {
  const { query, mutate } = useBuilderNetwork();
  const { may } = useSpaceAccess();
  const [webhooks, setWebhooks] = useState<SpaceWebhook[]>([]);
  const [slack, setSlack] = useState<SpaceSlack | null | undefined>();
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<SpaceEventKind[]>([...SPACE_EVENT_KINDS]);
  const [secret, setSecret] = useState<string | undefined>();
  const [refused, setRefused] = useState<string | undefined>();
  const [failed, setFailed] = useState(false);
  const manages = may('spaceManage');

  const refresh = useCallback(async () => {
    const answer = await query('SpaceIntegrations', {}, 'network-only', true);
    setFailed(!answer.result);
    if (answer.result) {
      setWebhooks(answer.result.SpaceIntegrations.webhooks);
      setSlack(answer.result.SpaceIntegrations.slack);
    }
  }, [query]);

  useEffect(() => {
    if (manages) {
      void refresh();
    }
  }, [manages, refresh]);

  const handleUrl = useCallback((value: string) => setUrl(value), []);

  const handleAdd = useCallback(async () => {
    const answer = await mutate('SpaceWebhookCreate', { url: url.trim(), events }, true);
    if (!answer.result) {
      setRefused(refusalOf(answer.error) ?? 'The webhook could not be created.');

      return;
    }

    setRefused(undefined);
    setSecret(answer.result.secret);
    setUrl('');
    void refresh();
  }, [events, mutate, refresh, url]);

  const handleChanged = useCallback(() => void refresh(), [refresh]);

  const handleSlack = useCallback(
    async (slackUrl: string, slackEvents: SpaceEventKind[]) => {
      const answer = await mutate('SpaceSetSlack', { url: slackUrl, events: slackEvents }, true);
      if (answer.error) {
        setRefused(refusalOf(answer.error) ?? 'The Slack channel could not be saved.');

        return false;
      }

      setRefused(undefined);
      setSlack(answer.result ?? null);

      return true;
    },
    [mutate]
  );

  const handleHide = useCallback(() => setSecret(undefined), []);

  if (!manages) {
    return (
      <ViewPage title="Webhooks & Slack">
        <Notice tone="info">Only people who manage the space can choose where its events are sent.</Notice>
      </ViewPage>
    );
  }

  // Read once, a later read that fails leaves what is shown — a new webhook's secret too, which is shown only once.
  if (failed && slack === undefined) {
    return (
      <ViewPage title="Webhooks & Slack">
        <Notice tone="danger">Where the events are sent could not be loaded. Close this and open it again.</Notice>
      </ViewPage>
    );
  }

  return (
    <ViewPage
      title="Webhooks & Slack"
      description="Send comments, reviews and publishes to your own tools as they happen."
    >
      {refused && <Notice tone="caution">{refused}</Notice>}
      {secret && (
        <Notice tone="success" onClose={handleHide}>
          The webhook&apos;s secret, shown only once. Each request carries <code>X-Plitzi-Signature</code>, the
          HMAC-SHA256 of its body signed with this secret: <code className="break-all">{secret}</code>{' '}
          <CopyButton value={secret} label="Copy" title="Copy the webhook’s secret" />
        </Notice>
      )}
      <ViewSection
        id="webhooks"
        title="Webhooks"
        description="Each event you choose is sent to an https address as signed JSON. If the address does not answer with a 2xx, it is retried for several hours."
      >
        {webhooks.length > 0 && (
          <ul className="flex flex-col gap-2">
            {webhooks.map(webhook => (
              <WebhookCard key={webhook.id} webhook={webhook} onChanged={handleChanged} onSecret={setSecret} />
            ))}
          </ul>
        )}
        <Input
          size="xs"
          label="New webhook"
          placeholder="https://example.com/hooks/plitzi"
          value={url}
          onChange={handleUrl}
        />
        <EventPicker id="new-webhook" value={events} onChange={setEvents} />
        <Button size="xs" className="self-end" disabled={!url.trim() || events.length === 0} onClick={handleAdd}>
          Add webhook
        </Button>
      </ViewSection>
      <ViewSection
        id="slack-channel"
        title="Slack"
        description="Create an incoming webhook for the channel in Slack (Apps → Incoming Webhooks) and paste it here."
      >
        {slack !== undefined && <SlackChannel slack={slack} onSave={handleSlack} />}
      </ViewSection>
    </ViewPage>
  );
};

export default Integrations;
