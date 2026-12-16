import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useMemo, useState } from 'react';

import ChoiceCards from '@pmodules/App/components/ChoiceCards';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';

import { SCRIPT_POLICIES, SCRIPT_POLICY_WORDS } from '../../../../security';
import ScriptPolicyReports from '../ScriptPolicyReports';

import type { ScriptPolicyChoice } from '../../../../security';
import type { SpaceScriptPolicy, SpaceScriptPolicyReport } from '@plitzi/sdk-shared';
import type { ChoiceCardsOption } from '@pmodules/App/components/ChoiceCards';

export type ScriptPolicyProps = {
  /** The address it is set for: its own reports, its own words. */
  domain: string;
  /** Its own, none when it keeps to what it inherits. */
  kept: SpaceScriptPolicy | null;
  /** What it keeps to without one of its own: its name, and the policy that is now. */
  inherited: { label: string; description: string; policy: SpaceScriptPolicy };
  /** What the browsers reported on this address this week. */
  reports: SpaceScriptPolicyReport[];
  /** Saves its choice — none for the inherited one — answering what went wrong. */
  onSave: (policy: SpaceScriptPolicy | null) => Promise<string | undefined>;
};

/**
 * Which scripts an address's pages may run (Content-Security-Policy), with what its own pages reported this week — what
 * decides whether to enforce it there. Each address its own: a domain that loads other scripts never reports for
 * another, nor is refused by it. Saved apart from the draft: it holds the published pages at once.
 */
const ScriptPolicy = ({ domain, kept, inherited, reports, onSave }: ScriptPolicyProps) => {
  const keptChoice: ScriptPolicyChoice = kept ?? 'inherit';
  const [choice, setChoice] = useState<ScriptPolicyChoice>(keptChoice);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<{ tone: 'success' | 'danger'; words: string }>();
  const chosen = choice === 'inherit' ? inherited.policy : choice;
  const wouldRefuse = reports.filter(report => report.disposition === 'report').length;

  const options = useMemo(
    (): ChoiceCardsOption<ScriptPolicyChoice>[] => [
      {
        value: 'inherit',
        label: inherited.label,
        description: `${SCRIPT_POLICY_WORDS[inherited.policy].label} now. ${inherited.description}`
      },
      ...SCRIPT_POLICIES.map(policy => ({
        value: policy,
        label: SCRIPT_POLICY_WORDS[policy].label,
        description: SCRIPT_POLICY_WORDS[policy].description
      }))
    ],
    [inherited]
  );

  const handleChoose = useCallback((value: ScriptPolicyChoice) => {
    setChoice(value);
    setSaid(undefined);
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setSaid(undefined);
    const problem = await onSave(choice === 'inherit' ? null : choice);
    setSaving(false);
    setSaid(
      problem === undefined
        ? { tone: 'success', words: `Saved. ${domain} is held to it now.` }
        : { tone: 'danger', words: problem }
    );
  }, [choice, domain, onSave]);

  const handleSaveClick = useCallback(() => void handleSave(), [handleSave]);

  return (
    <ViewSection
      id="script-policy"
      title="Script policy"
      description="Which scripts this address’s pages may run (Content-Security-Policy). Each address has its own: what one domain loads never decides another’s."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <span className="text-ui-fg-subtle text-xs">Applies to the published site at once; no publish needed.</span>
          <Button size="sm" disabled={saving || choice === keptChoice} onClick={handleSaveClick}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      }
    >
      <ChoiceCards
        name="scriptPolicy"
        label={`Script policy of ${domain}`}
        options={options}
        value={choice}
        onChange={handleChoose}
      />
      {chosen === 'enforce' && wouldRefuse > 0 && (
        <Notice tone="caution">
          {`${String(wouldRefuse)} ${wouldRefuse === 1 ? 'script' : 'scripts'} reported on ${domain} this week would be refused: check the list below before you enforce it.`}
        </Notice>
      )}
      {said && <Notice tone={said.tone}>{said.words}</Notice>}
      <ScriptPolicyReports reports={reports} />
    </ViewSection>
  );
};

export default ScriptPolicy;
