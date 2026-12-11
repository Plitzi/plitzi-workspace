import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import { SPACE_EVENT_KINDS } from '@plitzi/sdk-shared/notifications';

import EventPicker from '../EventPicker';

import type { SpaceEventKind, SpaceSlack } from '@plitzi/sdk-shared/notifications';

export type SlackChannelProps = {
  slack: SpaceSlack | null;
  onSave: (url: string, events: SpaceEventKind[]) => Promise<boolean>;
};

/** The space's Slack channel: an incoming webhook made in Slack, pasted here, and what is posted to it. */
const SlackChannel = ({ slack, onSave }: SlackChannelProps) => {
  const [url, setUrl] = useState(slack?.url ?? '');
  const [events, setEvents] = useState<SpaceEventKind[]>(slack?.events ?? [...SPACE_EVENT_KINDS]);
  const [saving, setSaving] = useState(false);

  const handleUrl = useCallback((value: string) => setUrl(value), []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    await onSave(url.trim(), events);
    setSaving(false);
  }, [events, onSave, url]);

  const handleRemove = useCallback(async () => {
    setSaving(true);
    if (await onSave('', [])) {
      setUrl('');
    }

    setSaving(false);
  }, [onSave]);

  return (
    <div className="flex flex-col gap-2">
      <Input
        size="xs"
        label="Incoming webhook"
        placeholder="https://hooks.slack.com/services/…"
        value={url}
        onChange={handleUrl}
      />
      <EventPicker id="slack" value={events} onChange={setEvents} />
      <span className="flex justify-end gap-1">
        {slack && (
          <Button size="xs" intent="secondary" disabled={saving} onClick={handleRemove}>
            Remove
          </Button>
        )}
        <Button size="xs" disabled={saving || !url.trim() || events.length === 0} onClick={handleSave}>
          Save
        </Button>
      </span>
    </div>
  );
};

export default SlackChannel;
