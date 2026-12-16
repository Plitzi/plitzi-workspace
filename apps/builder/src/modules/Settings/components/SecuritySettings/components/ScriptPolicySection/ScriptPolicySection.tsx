import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo, useState } from 'react';

import ChoiceCards from '@pmodules/App/components/ChoiceCards';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import { SCRIPT_POLICIES, SCRIPT_POLICY_WORDS } from '../../helpers';
import ScriptPolicyReports from '../ScriptPolicyReports';

import type { ScriptPolicyChoice } from '../../helpers';
import type { SpaceSecurity } from '@plitzi/sdk-shared';
import type { ChoiceCardsOption } from '@pmodules/App/components/ChoiceCards';

export type ScriptPolicySectionProps = {
  security: SpaceSecurity;
  onSaved: () => void;
};

/**
 * The site's script policy, against cross-site scripting: every address of the site keeps to it but a domain that says
 * its own. Beside it, what it reported this week — what decides whether to enforce it. Saved apart from the draft: it
 * holds the published pages at once.
 */
const ScriptPolicySection = ({ security, onSaved }: ScriptPolicySectionProps) => {
  const { mutate } = useBuilderNetwork();
  const kept: ScriptPolicyChoice = security.scriptPolicy ?? 'default';
  const [choice, setChoice] = useState<ScriptPolicyChoice>(kept);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const wouldRefuse = security.reports.filter(report => report.disposition === 'report').length;

  const options = useMemo(
    (): ChoiceCardsOption<ScriptPolicyChoice>[] => [
      {
        value: 'default',
        label: 'Plitzi’s default',
        description: `${SCRIPT_POLICY_WORDS[security.serverScriptPolicy].label} today, and whatever Plitzi holds pages to later.`
      },
      ...SCRIPT_POLICIES.map(policy => ({
        value: policy,
        label: SCRIPT_POLICY_WORDS[policy].label,
        description: SCRIPT_POLICY_WORDS[policy].description
      }))
    ],
    [security.serverScriptPolicy]
  );

  const handleChoose = useCallback((value: ScriptPolicyChoice) => {
    setChoice(value);
    setSaid(undefined);
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaid(undefined);
    const response = await mutate(
      'SpaceSetScriptPolicy',
      { scriptPolicy: choice === 'default' ? null : choice },
      true,
      false
    );
    setSaving(false);
    if (response.result) {
      setSaid({ tone: 'success', words: 'Saved. Every published page is held to it now.' });
      onSaved();
    } else {
      setSaid({ tone: 'danger', words: messageOf(response.error, 'It was not saved.') });
    }
  }, [choice, mutate, onSaved]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="script-policy"
      title="Script policy"
      description="Which scripts a page may run (Content-Security-Policy). Every address of your site keeps to it, unless one of your domains says its own in Domains."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-ui-fg-subtle text-xs">Applies to the published site at once; no publish needed.</span>
          <Button size="sm" disabled={saving || choice === kept} onClick={handleSaveClick}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      <ChoiceCards
        name="scriptPolicy"
        label="Script policy of the site"
        options={options}
        value={choice}
        onChange={handleChoose}
      />
      {choice === 'enforce' && wouldRefuse > 0 && (
        <Notice tone="caution">
          {`${String(wouldRefuse)} ${wouldRefuse === 1 ? 'script' : 'scripts'} reported this week would be refused: check the list below before you enforce it.`}
        </Notice>
      )}
      {said && <Notice tone={said.tone}>{said.words}</Notice>}
      <ScriptPolicyReports reports={security.reports} />
    </ViewSection>
  );
};

export default ScriptPolicySection;
