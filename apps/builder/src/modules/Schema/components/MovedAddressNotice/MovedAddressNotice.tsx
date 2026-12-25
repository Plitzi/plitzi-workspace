import Button from '@plitzi/plitzi-ui/Button';

export type MovedAddressNoticeProps = {
  /** The old addresses that now lead to the pages that left them. */
  from: string[];
  /** Where the page is now, when a single one moved. */
  to?: string;
  /** Takes the redirects away. */
  onRemove: () => void;
};

/** Said as a page's address changes: links to the old one go on working — or not, for whoever wants it so. */
const MovedAddressNotice = ({ from, to, onRemove }: MovedAddressNoticeProps) => (
  <div className="flex flex-col items-start gap-2 break-words">
    <span>
      {to === undefined
        ? `${String(from.length)} old addresses now redirect to where their pages are, so links to them still work.`
        : `${from[0]} now redirects to ${to}, so links to it still work.`}
    </span>
    <Button size="xs" intent="secondary" onClick={onRemove}>
      {from.length === 1 ? 'Remove the redirect' : 'Remove the redirects'}
    </Button>
  </div>
);

export default MovedAddressNotice;
