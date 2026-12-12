import Select from '@plitzi/plitzi-ui/Select';

import type { CommentsSource } from '../../helpers';
import type { ReviewLink } from '@plitzi/sdk-shared/comments';

export type ThreadSourceProps = {
  links: readonly ReviewLink[];
  value: CommentsSource;
  onChange: (source: CommentsSource) => void;
};

/** Where the listed threads come from: everyone, the team alone, or the client of one review link. */
const ThreadSource = ({ links, value, onChange }: ThreadSourceProps) => (
  <span className="flex items-center gap-2">
    <span className="text-ui-fg-subtle shrink-0 text-[11px]" aria-hidden>
      From
    </span>
    <Select size="xs" aria-label="From" className="min-w-0 grow" value={value} onChange={onChange}>
      <option value="all">Everyone</option>
      <option value="team">Team only</option>
      {links.map(link => (
        <option key={link.id} value={link.id}>
          Review link · {link.label} ({link.threads})
        </option>
      ))}
    </Select>
  </span>
);

export default ThreadSource;
