import { useCallback } from 'react';

import StatusBadge from '@pmodules/App/components/StatusBadge';
import { SCRIPT_POLICY_BADGE } from '@pmodules/Domains/security';

import type { SpaceScriptPolicy } from '@plitzi/sdk-shared';

export type AddressRowProps = {
  domain: string;
  /** What it keeps to, in a line. */
  summary: string;
  /** The script policy it keeps to now — its own or the one it inherits. */
  policy: SpaceScriptPolicy;
  onOpen: (domain: string) => void;
};

/** One address of the site in the list: what it keeps to, at a glance — it opens its page in Domains, where it is set. */
const AddressRow = ({ domain, summary, policy, onOpen }: AddressRowProps) => {
  const badge = SCRIPT_POLICY_BADGE[policy];

  const handleOpen = useCallback(() => onOpen(domain), [domain, onOpen]);

  return (
    <li>
      <button
        type="button"
        aria-label={`Set ${domain}’s security`}
        className="hover:bg-ui-hover focus-visible:outline-primary-500 flex w-full items-center gap-3 px-5 py-3.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2"
        onClick={handleOpen}
      >
        <span className="flex min-w-0 grow flex-col gap-0.5">
          <span className="text-ui-fg truncate text-sm font-semibold">{domain}</span>
          <span className="text-ui-fg-subtle truncate text-xs">{summary}</span>
        </span>
        <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
        <i className="fa-solid fa-chevron-right text-ui-fg-subtle text-xs" aria-hidden />
      </button>
    </li>
  );
};

export default AddressRow;
