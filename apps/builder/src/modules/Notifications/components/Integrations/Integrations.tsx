import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useEffect, useState } from 'react';

import { SPACE_EVENT_KINDS } from '@plitzi/sdk-shared/notifications';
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
  const manages = may('spaceManage');

  const refresh = useCallback(async () => {
    const answer = await query('SpaceIntegrations', {}, 'network-only', true);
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
      setRefused(refusalOf(answer.error) ?? 'The webhook could not be made.');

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

  const handleCopy = useCallback(() => {
    if (secret) {
      void navigator.clipboard.writeText(secret);
    }
  }, [secret]);

  const handleHide = useCallback(() => setSecret(undefined), []);

  if (!manages) {
    return (
      <ViewPage title="Webhooks & Slack">
        <Notice tone="info">Where the space&apos;s events are sent is set by who manages the space.</Notice>
      </ViewPage>
    );
  }

  return (
    <ViewPage
      title="Webhooks & Slack"
      description="Comments, reviews and publishes sent to your own tools as they happen."
    >
      {refused && <Notice tone="caution">{refused}</Notice>}
      {secret && (
        <Notice tone="success" onClose={handleHide}>
          The webhook&apos;s secret, shown this once — each send carries <code>X-Plitzi-Signature</code>, the
          body&apos;s HMAC-SHA256 under it: <code className="break-all">{secret}</code>{' '}
          <button type="button" className="cursor-pointer underline" onClick={handleCopy}>
            Copy
          </button>
        </Notice>
      )}
      <ViewSection
        title="Webhooks"
        description="An https address receives each event it asks for as JSON, signed; one that does not answer 2xx is tried again for hours."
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
        title="Slack"
        description="Make an incoming webhook in Slack (Apps → Incoming Webhooks) for the channel, and paste it here."
      >
        {slack !== undefined && <SlackChannel slack={slack} onSave={handleSlack} />}
      </ViewSection>
    </ViewPage>
  );
};

export default Integrations;
