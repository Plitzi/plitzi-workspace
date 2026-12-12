import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import clsx from 'clsx';
import { use, useCallback, useEffect, useState } from 'react';

import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import CommentsContext from '../../CommentsContext';
import { refusalOf } from '../../helpers';
import PlanNotice from '../PlanNotice';
import ReviewLinkRow from './components/ReviewLinkRow';

import type { ReviewLink } from '@plitzi/sdk-shared/comments';

/**
 * Review links: the draft handed to a client to comment on, without an account — they read the threads shared with
 * them and pin their own to an element. Made here, its address shown once; revoked here, it opens nothing more.
 */
const ReviewLinks = () => {
  const { query, mutate } = useBuilderNetwork();
  const { addToast } = useToast();
  const [links, setLinks] = useState<ReviewLink[]>([]);
  const [label, setLabel] = useState('');
  const [made, setMade] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const { plan } = use(CommentsContext);
  const included = plan?.reviewLinks.included ?? true;

  useEffect(() => {
    let live = true;
    void query('SpaceReviewLinks', {}, 'network-only', true).then(answer => {
      if (live && answer.result) {
        setLinks(answer.result.SpaceReviewLinks);
      }
    });

    return () => {
      live = false;
    };
  }, [query]);

  const refused = useCallback(
    (error: unknown, fallback: string) =>
      addToast(refusalOf(error) ?? fallback, { appeareance: 'error', autoDismiss: true, placement: 'top-right' }),
    [addToast]
  );

  const handleLabel = useCallback((value: string) => setLabel(value), []);

  const handleCreate = useCallback(async () => {
    setBusy(true);
    const answer = await mutate('SpaceReviewLinkCreate', { label: label.trim() }, true);
    setBusy(false);
    if (!answer.result) {
      refused(answer.error, 'The review link could not be made.');

      return;
    }

    const { link, url } = answer.result;
    setLinks(list => [link, ...list]);
    setMade(url);
    setLabel('');
  }, [label, mutate, refused]);

  const handleCopy = useCallback(() => {
    if (made) {
      void navigator.clipboard
        .writeText(made)
        .then(() =>
          addToast('Review link copied', { appeareance: 'success', autoDismiss: true, placement: 'top-right' })
        );
    }
  }, [addToast, made]);

  const handleRevoke = useCallback(
    async (id: string) => {
      const answer = await mutate('SpaceReviewLinkRevoke', { id }, true);
      if (answer.result === undefined) {
        refused(answer.error, 'The review link could not be revoked.');

        return;
      }

      setLinks(list => list.filter(link => link.id !== id));
    },
    [mutate, refused]
  );

  const handleRevokeOne = useCallback((id: string) => void handleRevoke(id), [handleRevoke]);

  return (
    <section className="flex flex-col gap-3 p-3 text-xs" aria-label="Review links">
      <p className="text-ui-fg-muted">
        A link opens the draft for a client to comment on, without an account. They see only the threads shared with
        them, and their own.
      </p>
      {!included && plan && <PlanNotice what="Review links" tool={plan.reviewLinks} workspacePlan="Business" />}
      <span className={clsx('flex gap-1', { hidden: !included })}>
        <Input
          size="xs"
          className="min-w-0 grow"
          aria-label="Who the link is for"
          placeholder="Who it is for"
          value={label}
          onChange={handleLabel}
        />
        <Button size="xs" disabled={busy || !label.trim()} onClick={handleCreate}>
          Make link
        </Button>
      </span>
      {made && (
        <span className="border-ui-line flex items-center gap-1 rounded border p-1.5">
          <code className="text-ui-fg min-w-0 grow truncate text-[11px]" title={made}>
            {made}
          </code>
          <Button size="xs" intent="secondary" onClick={handleCopy}>
            Copy
          </Button>
        </span>
      )}
      {made && <p className="text-ui-fg-subtle text-[11px]">Copy it now: it is not shown again.</p>}
      {links.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-ui-fg-subtle text-[10px] font-semibold tracking-wide uppercase">
            Open links · {links.length}
          </span>
          <ul className="border-ui-line divide-ui-line flex flex-col divide-y rounded-lg border">
            {links.map(link => (
              <ReviewLinkRow key={link.id} link={link} onRevoke={handleRevokeOne} />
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
