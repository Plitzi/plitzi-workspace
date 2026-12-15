import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { use, useCallback, useState } from 'react';

import CopyButton from '@pmodules/App/components/CopyButton';
import CommentsContext from '@pmodules/Comments/CommentsContext';

export type BranchPreviewProps = {
  /** The branch, by name: what a client link is made to. */
  branch: string;
  url: string;
  /** Sets the branch against the draft, over the builder (`BranchCompare`). */
  onCompare?: () => void;
};

/**
 * A branch's preview, for the team to look at, and a client link to it: a review link of the branch, made as the
 * draft's are — for whom it is, the client sees the branch as it is now and comments on it, and the threads are the
 * branch's. The preview's own address carried no comments, so a client handed it could only look.
 */
const BranchPreview = ({ branch, url, onCompare }: BranchPreviewProps) => {
  const { plan, makeLink } = use(CommentsContext);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ label: string; url: string } | undefined>();
  const included = plan?.reviewLinks.included ?? true;

  const handleLabel = useCallback((value: string) => setLabel(value), []);

  const handleMake = useCallback(async () => {
    setBusy(true);
    const link = await makeLink(label.trim(), branch);
    setBusy(false);
    if (link) {
      setMade({ label: link.label, url: link.url });
      setLabel('');
    }
  }, [branch, label, makeLink]);

  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-1">
        <span className="text-ui-fg-subtle grow">
          The branch as it is now, its design over the draft’s code and data.
        </span>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="border-ui-line-strong text-ui-fg hover:bg-ui-hover rounded-md border px-2 py-0.5"
        >
          Preview
        </a>
        {onCompare && (
          <Button size="xs" intent="secondary" onClick={onCompare}>
            Compare
          </Button>
        )}
      </span>
      {included && (
        <span className="flex gap-1">
          <Input
            size="xs"
            className="min-w-0 grow"
            aria-label={`Who a client link to ${branch} is for`}
            placeholder="Client link: who it is for"
            value={label}
            onChange={handleLabel}
          />
          <Button
            size="xs"
            className="shrink-0 whitespace-nowrap"
            disabled={busy || !label.trim()}
            onClick={handleMake}
          >
            Make client link
          </Button>
        </span>
      )}
      {made && (
        <span className="flex items-center gap-1">
          <span className="text-ui-fg-muted min-w-0 grow truncate">
            For {made.label}: they comment on the branch, without an account.
          </span>
          <CopyButton value={made.url} title={`Copy the client link for ${made.label}`} />
        </span>
      )}
    </span>
  );
};

export default BranchPreview;
