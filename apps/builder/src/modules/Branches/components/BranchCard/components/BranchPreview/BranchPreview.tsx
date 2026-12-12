import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

export type BranchPreviewProps = {
  url: string;
  /** Sets the branch against the draft, over the builder (`BranchCompare`). */
  onCompare?: () => void;
};

/**
 * A branch's preview address, to look at it and hand it over — a client sees the branch as it is now, its design over
 * the draft's code and data, before it is merged. Whoever has the link opens it: it is never for search.
 */
const BranchPreview = ({ url, onCompare }: BranchPreviewProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(url).then(() => setCopied(true));
  }, [url]);

  return (
    <span className="flex flex-wrap items-center gap-1">
      <span className="text-ui-fg-subtle grow">Client link: whoever has it sees the branch as it is now.</span>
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
      <Button size="xs" intent="secondary" onClick={handleCopy}>
        {copied ? 'Copied' : 'Copy link'}
      </Button>
    </span>
  );
};

export default BranchPreview;
