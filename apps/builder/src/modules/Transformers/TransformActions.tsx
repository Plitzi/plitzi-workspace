import Button from '@plitzi/plitzi-ui/Button';
import Select2 from '@plitzi/plitzi-ui/Select2';
import { useMemo } from 'react';

import { AUTO_PROVIDER } from './helpers';

import type { ImportProviderOption } from './helpers';
import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';

export type TransformActionsProps = {
  provider?: string;
  providers?: ImportProviderOption[];
  loading?: boolean;
  disabled?: boolean;
  compileDisabled?: boolean;
  warning?: boolean;
  onChangeProvider?: (provider?: Exclude<Option, OptionGroup>) => void;
  onClickEraser?: () => void;
  onTransform?: () => void;
  onImport?: () => void;
};

const TransformActions = ({
  provider = AUTO_PROVIDER,
  providers = [],
  loading = false,
  compileDisabled,
  disabled,
  warning = false,
  onChangeProvider,
  onClickEraser,
  onTransform,
  onImport
}: TransformActionsProps) => {
  // The server's formats, after "detect it": what is pasted is recognised unless one is named.
  const options = useMemo(
    () => [
      { value: AUTO_PROVIDER, label: 'Detect the format' },
      ...providers.map(({ id, label }) => ({ value: id, label }))
    ],
    [providers]
  );

  return (
    <div className="flex items-center gap-2">
      <Button size="sm" className="rounded-sm" title="Clean Up" onClick={onClickEraser}>
        <i className="fa-solid fa-eraser" />
      </Button>
      <Select2
        className={{ trigger: 'min-w-[170px]' }}
        size="sm"
        placeholder="Format"
        value={provider}
        onChange={onChangeProvider}
        options={options}
        isSearchable={false}
        clearable={false}
      />
      <Button size="sm" className="rounded-sm" disabled={compileDisabled} onClick={onTransform} title="Transform">
        {loading ? 'Loading...' : 'Compile'}
      </Button>
      <Button
        size="sm"
        className="rounded-sm"
        disabled={disabled}
        onClick={onImport}
        iconPlacement="before"
        title="Import"
      >
        <Button.Icon icon={warning ? 'fa-solid fa-triangle-exclamation' : 'fa-solid fa-check'} />
        Import
      </Button>
    </div>
  );
};

export default TransformActions;
