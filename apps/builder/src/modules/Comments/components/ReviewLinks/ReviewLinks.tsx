import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { use, useCallback, useEffect, useState } from 'react';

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
  const { plan, links, refreshLinks, makeLink, share } = use(CommentsContext);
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

  return (
    <section className="flex flex-col gap-3 p-3 text-xs" aria-label="Review links">
      <p className="text-ui-fg-muted">
        {branch === undefined
          ? 'A link opens the draft for one client to comment on, without an account.'
          : `A link opens the branch ${branch} as it is now, for one client to comment on, without an account.`}{' '}
        They see only the threads on their link: the ones they open, and the ones you share with it.
      </p>
      {!included && plan && <PlanNotice what="Review links" tool={plan.reviewLinks} workspacePlan="Business" />}
      {included && working === undefined && (open?.length ?? 0) > 0 && (
        <Select size="xs" label="Link to" value={branch ?? ''} onChange={handleTarget}>
          <option value="">The draft</option>
          {open?.map(each => (
            <option key={each.name} value={each.name}>
              Branch {each.name}
            </option>
          ))}
        </Select>
      )}
      <span className={clsx('flex gap-1', { hidden: !included })}>
        <Input
          size="xs"
          className="min-w-0 grow"
          aria-label="Who the link is for"
          placeholder="Who it is for"
          value={label}
          onChange={handleLabel}
        />
        <Button
          size="xs"
          className="shrink-0 whitespace-nowrap"
          disabled={busy || !label.trim()}
          onClick={handleCreate}
        >
          Make link
        </Button>
      </span>
      {links.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-ui-fg-subtle text-[10px] font-semibold tracking-wide uppercase">
            Open links · {links.length}
          </span>
          <ul className="border-ui-line divide-ui-line flex flex-col divide-y rounded-lg border">
            {links.map(link => (
              <ReviewLinkRow key={link.id} link={link} fresh={link.id === madeId} onShowThreads={onShowThreads} />
            ))}
          </ul>
        </div>
      )}
      {links.length === 0 && included && (
        <p className="text-ui-fg-subtle text-[11px]">No link is open: name whom one is for, and make it.</p>
      )}
    </section>
  );
};

export default ReviewLinks;
