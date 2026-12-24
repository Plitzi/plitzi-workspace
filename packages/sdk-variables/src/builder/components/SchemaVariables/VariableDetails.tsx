import { QueryBuilderFormatter } from '@plitzi/plitzi-ui/QueryBuilder';

import CopyButton from '../CopyButton';
import VariableValue from './VariableValue';

import type { SchemaVariable } from '@plitzi/sdk-shared';

export type VariableDetailsProps = {
  name?: SchemaVariable['name'];
  type?: SchemaVariable['type'];
  subValues?: SchemaVariable['subValues'];
};

const VariableDetails = ({ name, subValues = [], type = 'text' }: VariableDetailsProps) => {
  return (
    <div className="flex w-full flex-col gap-2">
      {subValues.length > 0 && (
        <div className="flex w-full flex-col gap-1">
          {subValues.map((subValue, index) => (
            <div key={index} className="border-ui-line-strong flex w-full flex-col rounded-sm border text-xs">
              <div className="flex items-center gap-1 px-1 py-0.5">
                <div className="font-bold">Value:</div>
                <VariableValue className="text-xs" value={String(subValue.value)} type={type} />
              </div>
              <div className="border-ui-line-strong flex gap-1 border-t px-1 py-0.5">
                <div className="font-bold">When:</div>
                {QueryBuilderFormatter(subValue.when)}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 gap-1">
          Token:
          <div className="truncate font-bold" title={name}>
            {`{{${name}}}`}
          </div>
        </div>
        <CopyButton token={`{{${name}}}`} />
      </div>
    </div>
  );
};

export default VariableDetails;
