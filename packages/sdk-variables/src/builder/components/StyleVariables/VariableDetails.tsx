import CopyButton from '../CopyButton';

import type { SchemaVariable } from '@plitzi/sdk-shared';

export type VariableDetailsProps = {
  name?: SchemaVariable['name'];
  type?: SchemaVariable['type'];
};

const VariableDetails = ({ name }: VariableDetailsProps) => {
  return (
    <div className="flex w-full items-center justify-between gap-2">
      <div className="flex min-w-0 gap-1">
        Token:
        <div className="truncate font-bold" title={name}>
          {`var(--${name})`}
        </div>
      </div>
      <CopyButton token={`var(--${name})`} />
    </div>
  );
};

export default VariableDetails;
