import Button from '@plitzi/plitzi-ui/Button';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import SettingRow from '@pmodules/App/components/SettingRow';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { SpaceTarget } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

export type DomainAutomationProps = {
  target: SpaceTarget;
  /** The plan that includes it, when the space's does not. */
  lockedBy: string | undefined;
  onChanged: () => void;
};

/**
 * What runs a domain without a person at the builder: protected — only whoever manages the space moves it — and, for
 * a copy on a provider, a deploy hook: a secret address a CI calls as its last step, shown the once it is made.
 */
const DomainAutomation = ({ target, lockedBy, onChanged }: DomainAutomationProps) => {
  const { mutate } = useBuilderNetwork();
  const [hookUrl, setHookUrl] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  const change = useCallback(
    async (asked: { protected?: boolean; hook?: 'create' | 'remove' }) => {
      setBusy(true);
      setProblem(undefined);
      const response = await mutate('SpaceTargetAutomation', { domain: target.domain, ...asked }, true);
      setBusy(false);
      if (!response.result) {
        setProblem(messageOf(response.error, 'It could not be changed.'));

        return;
      }

      const { hook } = response.result;
      // Its address is shown the once: another setting changed meanwhile never takes it from who has not copied it.
      if (asked.hook) {
        setHookUrl(hook && 'url' in hook ? hook.url : undefined);
      }

      onChanged();
    },
    [mutate, onChanged, target.domain]
  );

  const handleProtected = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => void change({ protected: event.target.checked }),
    [change]
  );

  const handleMakeHook = useCallback(() => void change({ hook: 'create' }), [change]);

  const handleRemoveHook = useCallback(() => void change({ hook: 'remove' }), [change]);

  return (
    <ViewSection
      id="domain-automation"
      title="Automation"
      description={lockedBy ? `Included in the ${lockedBy} plan.` : undefined}
      rows
    >
      <SettingRow
        label="Protected"
        description="Only people who manage the space can publish here, deploy it or roll it back."
        htmlFor="domainProtected"
      >
        <div className="flex justify-end">
          <Switch
            id="domainProtected"
            name="protected"
            size="sm"
            checked={target.protected}
            disabled={busy || (lockedBy !== undefined && !target.protected)}
            onChange={handleProtected}
          />
        </div>
      </SettingRow>
      {target.mode !== 'ssr' && (
        <SettingRow
          label="Deploy hook"
          description={
            target.hook
              ? 'A secret address that deploys it when called, for example as the last step of your CI.'
              : 'A secret address your CI calls to deploy it. Add ?publish=latest to publish the newest version first.'
          }
        >
          <div className="flex justify-end gap-2">
            {target.hook && (
              <Button size="xs" intent="secondary" disabled={busy} onClick={handleRemoveHook}>
                Remove
              </Button>
            )}
            <Button size="xs" intent="secondary" disabled={busy || lockedBy !== undefined} onClick={handleMakeHook}>
              {target.hook ? 'Create a new one' : 'Create one'}
            </Button>
          </div>
        </SettingRow>
      )}
      {hookUrl && (
        <div className="px-5 py-3">
          <Notice tone="caution">
            <span className="flex flex-col gap-1">
              <span>Copy it now: it is only shown once. Call it with POST:</span>
              <code className="bg-ui-raised rounded px-1.5 py-1 font-mono text-[11px] break-all select-all">
                {hookUrl}
              </code>
            </span>
          </Notice>
        </div>
      )}
      {problem && (
        <div className="px-5 py-3">
          <Notice tone="danger">{problem}</Notice>
        </div>
      )}
    </ViewSection>
  );
};

export default DomainAutomation;
