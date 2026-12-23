import Input from '@plitzi/plitzi-ui/Input';
import { use, useCallback } from 'react';

import { AssetPickerContext } from '@plitzi/sdk-shared/builder/contexts';

import type { AssetKind } from '@plitzi/sdk-shared/builder/contexts';

export type AssetFieldProps = {
  label: string;
  value: string;
  kind?: AssetKind;
  placeholder?: string;
  onChange: (value: string) => void;
};

/**
 * The address of a picture or a video: typed, or chosen from the space's own files. It was typed alone — the person had
 * to leave the element, find the file in Assets and bring its address back.
 */
const AssetField = ({ label, value, kind = 'image', placeholder = 'https://…', onChange }: AssetFieldProps) => {
  const pick = use(AssetPickerContext);

  const handlePick = useCallback(async () => {
    const address = await pick?.(kind);
    if (address !== undefined) {
      onChange(address);
    }
  }, [kind, onChange, pick]);

  return (
    <div className="flex flex-col gap-1">
      <Input value={value} label={label} placeholder={placeholder} onChange={onChange} size="xs" />
      {pick && (
        <button
          type="button"
          className="text-primary-600 dark:text-primary-300 flex cursor-pointer items-center gap-1.5 self-start text-xs hover:underline"
          onClick={() => void handlePick()}
        >
          <i className="fa-regular fa-image" aria-hidden />
          Choose from Assets
        </button>
      )}
    </div>
  );
};

export default AssetField;
