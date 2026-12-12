import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { use, useCallback, useState } from 'react';

import ReviewsContext from '../../../../ReviewsContext';

export type ClientLinkProps = { reviewId: string };

/**
 * A link for the client to approve this version: made for someone by name, its address to copy — again later from the
 * Comments panel's Review links too — it opens the version itself, where they approve it or ask for changes.
 */
const ClientLink = ({ reviewId }: ClientLinkProps) => {
  const { clientLink } = use(ReviewsContext);
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState<string | undefined>();
  const [making, setMaking] = useState(false);

  const handleLabel = useCallback((value: string) => setLabel(value), []);

  const handleMake = useCallback(async () => {
    setMaking(true);
    setUrl(await clientLink(reviewId, label.trim()));
    setMaking(false);
  }, [clientLink, label, reviewId]);

  const handleCopy = useCallback(() => {
    if (url) {
      void navigator.clipboard.writeText(url);
    }
  }, [url]);

  return (
    <div className="flex flex-col gap-1.5">
      {!url && (
        <span className="flex items-end gap-1">
          <Input
            size="xs"
            className="min-w-0 grow"
            label="Ask the client"
            placeholder="Whom it is for"
            value={label}
            onChange={handleLabel}
          />
          <Button size="xs" intent="secondary" disabled={making || !label.trim()} onClick={handleMake}>
            Make link
          </Button>
        </span>
      )}
      {url && (
        <span className="flex items-center gap-1">
          <input
            readOnly
            aria-label="The client's link"
            className="border-ui-line bg-ui-field min-w-0 grow rounded border px-1.5 py-1 text-[11px]"
            value={url}
          />
          <Button size="xs" intent="secondary" onClick={handleCopy}>
            Copy
          </Button>
        </span>
      )}
      {url && (
        <span className="text-ui-fg-subtle text-[11px]">
          Send it to them: Comments → Review links keeps it to copy again.
        </span>
      )}
    </div>
  );
};

export default ClientLink;
