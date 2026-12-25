import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback, useEffect, useState } from 'react';

import CopyButton from '@pmodules/App/components/CopyButton';
import Notice from '@pmodules/App/components/Notice';
import useOpenBranches from '@pmodules/Branches/hooks/useOpenBranches';
import useWorkingBranch from '@pmodules/Branches/useWorkingBranch';

import CommentsContext from '../../CommentsContext';
import PlanNotice from '../PlanNotice';
import ReviewLinkRow from './components/ReviewLinkRow';

export type ReviewLinksProps = {
  /** Lists a link's threads alone, in the Threads tab. */
  onShowThreads: (linkId: string) => void;
};

/**
 * Review links: the draft — or, on a branch, that branch — handed to a client to comment on, without an account, the
 * same way: its threads are the branch's when it is one. Each client reads only the threads
 * on their own link: the ones they opened, and the team's shared with it. Every link's address is copied again
 * whenever it is needed; revoked, it opens nothing more, and its threads are kept for the team or deleted with it.
 */
const ReviewLinks = ({ onShowThreads }: ReviewLinksProps) => {
  const { plan, links, linksFailed, refreshLinks, makeLink, share } = use(CommentsContext);
  // On a branch, a link is to the branch: its client sees it as it is now, and comments on it — nothing else is made
  // from inside a branch. On the draft, a link is to the draft or to any open branch, chosen here: what a branch's
  // card asks for (`share`) comes chosen.
  const working = useWorkingBranch();
  const { branches: open } = useOpenBranches();
  const [chosen, setChosen] = useState<string | undefined>(share?.branch);
  const [asked, setAsked] = useState(share);
  if (share !== asked) {
    setAsked(share);
    setChosen(share?.branch);
  }

  const branch = working ?? (chosen !== undefined && open?.some(each => each.name === chosen) ? chosen : undefined);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [madeId, setMadeId] = useState<string | undefined>();
  const included = plan?.reviewLinks.included ?? true;

  // What each link holds moves with what its client writes: read again whenever the tab is opened.
  useEffect(() => refreshLinks(), [refreshLinks]);

  const handleLabel = useCallback((value: string) => setLabel(value), []);

  const handleTarget = useCallback((value: string) => setChosen(value === '' ? undefined : value), []);

  const handleCreate = useCallback(async () => {
    setBusy(true);
    const made = await makeLink(label.trim(), branch);
    setBusy(false);
    if (made) {
      setMadeId(made.id);
      setLabel('');
    }
  }, [branch, label, makeLink]);

  const made = links.find(link => link.id === madeId);

  return (
    <section className="flex flex-col gap-4 p-3 text-xs" aria-label="Review links">
      {!included && plan && <PlanNotice what="Review links" tool={plan.reviewLinks} workspacePlan="Business" />}
      {/* Making one apart from the ones made, as a share dialog keeps them: what it opens, for whom, then the link. */}
      {included && (
        <div className="border-ui-line bg-ui-panel flex flex-col gap-2.5 rounded-lg border p-3">
          <span className="text-ui-fg text-[13px] font-semibold">New link for a client</span>
          {working === undefined && (open?.length ?? 0) > 0 && (
            <Select size="xs" label="Link to" value={branch ?? ''} onChange={handleTarget}>
              <option value="">The draft</option>
              {open?.map(each => (
                <option key={each.name} value={each.name}>
                  Branch {each.name}
                </option>
              ))}
            </Select>
          )}
          <span className="flex items-end gap-1.5">
            <Input
              size="xs"
              className="min-w-0 grow"
              label="For"
              aria-label="Who the link is for"
              placeholder="The client's name"
              value={label}
              onChange={handleLabel}
            />
            <Button
              size="xs"
              className="shrink-0 whitespace-nowrap"
              disabled={busy || !label.trim()}
              onClick={handleCreate}
            >
              Create link
            </Button>
          </span>
          <span className="text-ui-fg-subtle flex items-start gap-1.5 text-[11px]">
            <i className="fa-solid fa-earth-americas mt-0.5 text-[10px]" aria-hidden />
            <span>
              Anyone with the link can see {branch === undefined ? 'the draft' : `the branch ${branch}`} as it is now
              and can comment without an account. They only see their own threads and the ones you share with them.
            </span>
          </span>
        </div>
      )}
      {/* Just made: the one thing to do with it next, copying it, said where it cannot be missed. */}
      {made && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
        >
          <i className="fa-solid fa-circle-check shrink-0" aria-hidden />
          <span className="min-w-0 grow truncate">Link for {made.label} ready</span>
          <CopyButton value={made.url} title={`Copy the link for ${made.label}`} />
        </div>
      )}
      {links.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">
            Open links · {links.length}
          </span>
          <ul className="border-ui-line divide-ui-line flex flex-col divide-y rounded-lg border">
            {links.map(link => (
              <ReviewLinkRow key={link.id} link={link} fresh={link.id === madeId} onShowThreads={onShowThreads} />
            ))}
          </ul>
        </div>
      )}
      {linksFailed && (
        <Notice tone="danger">The links could not be loaded. Close this and open it again to see them.</Notice>
      )}
      {links.length === 0 && included && !linksFailed && (
        <p className="text-ui-fg-subtle text-[11px]">No open links yet. The links you create appear here.</p>
      )}
    </section>
  );
};

export default ReviewLinks;
