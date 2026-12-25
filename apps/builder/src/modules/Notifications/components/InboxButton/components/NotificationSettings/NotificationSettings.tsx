import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useEffect, useState } from 'react';

import { isDigestFrequency, NOTIFICATION_KINDS } from '@plitzi/sdk-shared/notifications';
import Notice from '@pmodules/App/components/Notice';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { KIND_SAID } from '../../../../helpers';

import type { Follow, NotificationKind, NotificationPrefs } from '@plitzi/sdk-shared/notifications';
import type { ChangeEvent } from 'react';

type SpaceMode = 'follow' | 'mute' | 'none';

const spaceModeOf = (follows: readonly Follow[]): SpaceMode =>
  follows.find(follow => follow.target.kind === 'space')?.mode ?? 'none';

/**
 * What reaches the reader: each kind mailed or not, how often the digest comes, the Slack member ID a space's channel
 * mentions them by — and this space followed, muted, or left as it comes (it is followed once they work on it).
 */
const NotificationSettings = () => {
  const { query, mutate } = useBuilderNetwork();
  const [prefs, setPrefs] = useState<NotificationPrefs | undefined>();
  const [space, setSpace] = useState<SpaceMode>('none');
  const [slackId, setSlackId] = useState('');
  const [slackRefused, setSlackRefused] = useState<string | undefined>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void Promise.all([
      query('NotificationPrefs', {}, 'network-only', true),
      query('SpaceFollows', {}, 'network-only', true)
    ]).then(([read, follows]) => {
      if (!live) {
        return;
      }

      if (!read.result || !follows.result) {
        setFailed(true);

        return;
      }

      setPrefs(read.result.NotificationPrefs);
      setSlackId(read.result.NotificationPrefs.slackId ?? '');
      setSpace(spaceModeOf(follows.result.SpaceFollows));
    });

    return () => {
      live = false;
    };
  }, [query]);

  const handleKind = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const kind = NOTIFICATION_KINDS.find(each => each === e.target.value);
      if (!kind) {
        return;
      }

      const answer = await mutate('SetNotificationPrefs', { email: { [kind]: e.target.checked } });
      if (answer.result) {
        setPrefs(answer.result);
      }
    },
    [mutate]
  );

  const handleDigest = useCallback(
    async (value: string) => {
      if (!isDigestFrequency(value)) {
        return;
      }

      const answer = await mutate('SetNotificationPrefs', { digest: value });
      if (answer.result) {
        setPrefs(answer.result);
      }
    },
    [mutate]
  );

  const handleSlackId = useCallback((value: string) => setSlackId(value), []);

  const handleSlackSave = useCallback(async () => {
    const value = slackId.trim();
    if (value === (prefs?.slackId ?? '')) {
      return;
    }

    const answer = await mutate('SetNotificationPrefs', { slackId: value }, true);
    setSlackRefused(answer.error ? (refusalOf(answer.error) ?? 'Your Slack member ID could not be saved.') : undefined);
    if (answer.result) {
      setPrefs(answer.result);
    }
  }, [mutate, prefs?.slackId, slackId]);

  const handleSpace = useCallback(
    async (value: string) => {
      const mode = value === 'follow' || value === 'mute' ? value : undefined;
      const answer = await mutate('SpaceFollow', { kind: 'space', ...(mode ? { mode } : {}) });
      if (answer.result) {
        setSpace(spaceModeOf(answer.result));
      }
    },
    [mutate]
  );

  if (failed) {
    return (
      <Notice tone="danger" className="p-3">
        Your settings could not be loaded. Close this and open it again.
      </Notice>
    );
  }

  if (!prefs) {
    return <p className="text-ui-fg-subtle p-3">Loading your settings…</p>;
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      <Select size="xs" label="This space" value={space} onChange={handleSpace}>
        <option value="follow">Follow: get publishes and the digest</option>
        <option value="none">Automatic: follow it once you work on it</option>
        <option value="mute">Mute: only get what needs you</option>
      </Select>
      <fieldset className="flex flex-col gap-1">
        <legend className="text-ui-fg-muted mb-1">Email me when</legend>
        {NOTIFICATION_KINDS.map((kind: NotificationKind) => (
          <Checkbox
            key={kind}
            size="xs"
            id={`mail-${kind}`}
            label={KIND_SAID[kind]}
            value={kind}
            checked={prefs.email[kind]}
            onChange={handleKind}
          />
        ))}
      </fieldset>
      <Select size="xs" label="Digest of the spaces you follow" value={prefs.digest} onChange={handleDigest}>
        <option value="daily">Every morning at 8:00</option>
        <option value="weekly">Monday mornings at 8:00</option>
        <option value="never">Never</option>
      </Select>
      <p className="text-ui-fg-subtle text-[11px]">
        At 8:00 in your time zone ({prefs.timeZone}). Everything also appears here.
      </p>
      <Input
        size="xs"
        label="Your Slack member ID"
        placeholder="U0123ABCD"
        value={slackId}
        onChange={handleSlackId}
        onBlur={handleSlackSave}
      />
      {slackRefused && <Notice tone="caution">{slackRefused}</Notice>}
      <p className="text-ui-fg-subtle text-[11px]">
        With it, a space’s Slack channel can mention you and Slack notifies you. Without it, only your name is written.
        To find it in Slack: your profile → ⋮ → Copy member ID.
      </p>
    </div>
  );
};

export default NotificationSettings;
