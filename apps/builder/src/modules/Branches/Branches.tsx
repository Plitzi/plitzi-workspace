import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useEffect, useState } from 'react';

import { branchNameOf, isBranchEnvironment } from '@plitzi/sdk-shared/branches';
import Notice from '@pmodules/App/components/Notice';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import BranchCard from './components/BranchCard';
import { branchUrl } from './helpers';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';
import type { TCollaborationTool } from '@plitzi/sdk-shared/network';

const branchesOf = (response: { SpaceBranches: { branches: BranchSummary[]; gate: TCollaborationTool } } | undefined) =>
  response?.SpaceBranches;

/**
 * The space's branches: copies of the draft worked on apart, then reviewed and merged — made here, opened in the
 * builder, set beside the draft. Which one this builder works on, and the way back to the draft.
 */
const Branches = () => {
  const { mutate, environment, subscriptionManager } = useBuilderNetwork();
  const { data, mutate: refresh } = useGraphQL('SpaceBranches', branchesOf, undefined, { revalidateOnMount: true });
  const [name, setName] = useState('');
  const [refused, setRefused] = useState<string | undefined>();
  const here = isBranchEnvironment(environment) ? branchNameOf(environment) : undefined;
  const open = (data?.branches ?? []).filter(branch => !branch.merged);
  const merged = (data?.branches ?? []).filter(branch => branch.merged);

  // A branch made, merged or removed by someone else: listed as it is now, as every builder open on the draft hears it.
  useEffect(() => {
    const relist = () => {
      void refresh();
    };
    const offOpened = subscriptionManager.subscribe('SPACE_BRANCH_OPENED', relist);
    const offClosed = subscriptionManager.subscribe('SPACE_BRANCH_CLOSED', relist);

    return () => {
      offOpened();
      offClosed();
    };
  }, [refresh, subscriptionManager]);

  const handleName = useCallback((value: string) => setName(value), []);

  const handleCreate = useCallback(async () => {
    const answer = await mutate('SpaceBranchCreate', { name: name.trim() }, true);
    setRefused(answer.error ? (refusalOf(answer.error) ?? 'The branch could not be made.') : undefined);
    if (!answer.error) {
      setName('');
      await refresh();
    }
  }, [mutate, name, refresh]);

  const handleChanged = useCallback(() => void refresh(), [refresh]);

  const handleDraft = useCallback(() => window.location.assign(branchUrl(window.location.href, undefined)), []);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto text-xs">
      <section className="border-ui-line flex flex-col gap-2 border-b p-3">
        <p>
          {here ? (
            <>
              Working on the branch <b>{here}</b>.{' '}
              <button type="button" className="cursor-pointer underline" onClick={handleDraft}>
                Back to the draft
              </button>
            </>
          ) : (
            'Working on the draft.'
          )}
        </p>
        {data && !data.gate.included && (
          <Notice
            tone="info"
            {...(data.gate.upgradeUrl ? { link: { href: data.gate.upgradeUrl, label: 'See the plans' } } : {})}
          >
            Branches come with {data.gate.requires ?? 'a higher plan'}.
          </Notice>
        )}
        {refused && <Notice tone="caution">{refused}</Notice>}
        <span className="flex items-end gap-1">
          <Input
            size="xs"
            className="min-w-0 grow"
            label="New branch"
            placeholder="spring-menu"
            value={name}
            onChange={handleName}
          />
          <Button size="xs" disabled={!name.trim()} onClick={handleCreate}>
            Make
          </Button>
        </span>
      </section>
      {open.length === 0 && (
        <p className="text-ui-fg-subtle p-3">No branch open: make one to work on the design apart.</p>
      )}
      <ul className="flex flex-col">
        {open.map(branch => (
          <BranchCard key={branch.name} branch={branch} current={branch.name === here} onChanged={handleChanged} />
        ))}
      </ul>
      {merged.length > 0 && (
        <p className="text-ui-fg-subtle p-3">
          Merged: {merged.map(branch => `${branch.name} (by @${branch.merged?.by ?? ''})`).join(', ')}
        </p>
      )}
    </div>
  );
};

export default Branches;
