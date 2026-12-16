import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import SettingRow from '@pmodules/App/components/SettingRow';

export type AddressRowProps = {
  domain: string;
  /** What it keeps to, in a line. */
  summary: string;
  onOpen: (domain: string) => void;
};

/** One address of the site and what it keeps to, with the way to its page in Domains, where it is set. */
const AddressRow = ({ domain, summary, onOpen }: AddressRowProps) => {
  const handleOpen = useCallback(() => onOpen(domain), [domain, onOpen]);

  return (
    <SettingRow label={domain} description={summary}>
      <div className="flex justify-end">
        <Button size="sm" intent="secondary" aria-label={`Set ${domain}’s security`} onClick={handleOpen}>
          Change
        </Button>
      </div>
    </SettingRow>
  );
};

export default AddressRow;
