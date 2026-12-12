import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import clsx from 'clsx';
import { useCallback, useEffect, useState } from 'react';

import { branchNameOf, isBranchEnvironment } from '@plitzi/sdk-shared/branches';
import Disclosure from '@pmodules/App/components/Disclosure';
import Notice from '@pmodules/App/components/Notice';
import { refusalOf } from '@pmodules/Comments/helpers';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import BranchCard from './components/BranchCard';
import BranchesIntro from './components/BranchesIntro';
import { branchUrl } from './helpers';

import type { BranchSummary } from '@plitzi/sdk-shared/branches';
import type { TCollaborationTool } from '@plitzi/sdk-shared/network';

const branchesOf = (response: { SpaceBranches: { branches: BranchSummary[]; gate: TCollaborationTool } } | undefined) =>
  response?.SpaceBranches;

/**
 * The space's branches, for whoever has never met one: what a branch is, drawn, until the first is made; each one's
 * way to the draft — its changes, their review, the approval, the merge — with the one thing to do next; which one this
 * builder is on, and the way back to the draft.
 */
const Branches = () => {
  const { mutate, environment, subscriptionManager } = useBuilderNetwork();
  const { data, mutate: refresh } = useGraphQL('SpaceBranches', branchesOf, undefined, { revalidateOnMount: true });
  const [name, setName] = useState('');
  const [making, setMaking] = useState(false);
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
      setMaking(false);
      await refresh();
    }
  }, [mutate, name, refresh]);

  const handleMaking = useCallback(() => setMaking(true), []);

  const handleCancel = useCallback(() => {
    setMaking(false);
    setName('');
    setRefused(undefined);
  }, []);

  const handleChanged = useCallback(() => void refresh(), [refresh]);

  const handleDraft = useCallback(() => window.location.assign(branchUrl(window.location.href, undefined)), []);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto text-xs">
      {here && (
        <div className="flex items-center gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          <i className="fa-solid fa-code-branch" aria-hidden />
          <span className="grow">
            You are on the branch <b>{here}</b>: what you change stays apart from the draft.
          </span>
          <button type="button" className="shrink-0 cursor-pointer font-medium underline" onClick={handleDraft}>
            Back to the draft
          </button>
        </div>
      )}
      {data && !data.gate.included && (
        <div className="p-3">
          <Notice
            tone="info"
            {...(data.gate.upgradeUrl ? { link: { href: data.gate.upgradeUrl, label: 'See the plans' } } : {})}
          >
            Branches come with {data.gate.requires ?? 'a higher plan'}.
          </Notice>
        </div>
      )}
      {open.length === 0 && !making && <BranchesIntro />}
      {!making && (
        <div className={clsx('flex px-3 pb-3', open.length === 0 ? 'justify-center' : 'justify-end pt-3')}>
          <Button size="xs" disabled={data ? !data.gate.included : true} onClick={handleMaking}>
            <i className="fa-solid fa-plus text-[10px]" aria-hidden /> Try a change apart
          </Button>
        </div>
      )}
      {making && (
        <section className="border-ui-line flex flex-col gap-2 border-b p-3">
          <Input size="xs" label="Name it" placeholder="spring-menu" value={name} onChange={handleName} />
          <p className="text-ui-fg-subtle text-[11px]">Lowercase words with a dash between them, as in an address.</p>
          {refused && <Notice tone="caution">{refused}</Notice>}
          <span className="flex justify-end gap-1">
            <Button size="xs" intent="secondary" onClick={handleCancel}>
              Cancel
            </Button>
            <Button size="xs" disabled={!name.trim()} onClick={handleCreate}>
              Make the branch
            </Button>
          </span>
        </section>
      )}
      {open.length > 0 && (
        <ul className="flex flex-col pt-1">
          {open.map(branch => (
            <BranchCard key={branch.name} branch={branch} current={branch.name === here} onChanged={handleChanged} />
          ))}
        </ul>
      )}
      {merged.length > 0 && (
        <div className="px-3 pt-1 pb-3">
          <Disclosure label={`Merged · ${String(merged.length)}`}>
            <ul className="text-ui-fg-subtle flex flex-col gap-1">
              {merged.map(branch => (
                <li key={branch.name}>
                  <i className="fa-solid fa-code-merge mr-1.5 text-[10px]" aria-hidden />
                  {branch.name} · by @{branch.merged?.by ?? ''}
                </li>
              ))}
            </ul>
          </Disclosure>
        </div>
      )}
    </div>
  );
};

export default Branches;
