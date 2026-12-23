import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback } from 'react';

import type { ChangeEvent } from 'react';

type SettingsProps = {
  popupPlacement?: 'top' | 'bottom' | 'left' | 'right';
  openPopup?: boolean;
  backgroundDisabled?: boolean;
  closeOnClickBackground?: boolean;
  closeOnClickPopup?: boolean;
  containerTopOffset?: number;
  containerLeftOffset?: number;
  disabled?: boolean;
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({
  popupPlacement = 'bottom',
  openPopup = false,
  backgroundDisabled = false,
  closeOnClickBackground = true,
  closeOnClickPopup = true,
  containerTopOffset = 5,
  containerLeftOffset = 5,
  disabled = false,
  onUpdate
}: SettingsProps) => {
  const handleChangeTopOffset = useCallback(
    (value: string) => onUpdate?.('containerTopOffset', parseFloat(value)),
    [onUpdate]
  );

  const handleChangeLeftOffset = useCallback(
    (value: string) => onUpdate?.('containerLeftOffset', parseFloat(value)),
    [onUpdate]
  );

  const handleChangePopupPlacement = useCallback((value: string) => onUpdate?.('popupPlacement', value), [onUpdate]);

  const handleChangeOpenPopup = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('openPopup', e.target.checked),
    [onUpdate]
  );

  const handleChangeBackgroundDisabled = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('backgroundDisabled', e.target.checked),
    [onUpdate]
  );

  const handleChangeCloseOnClickBackground = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('closeOnClickBackground', e.target.checked),
    [onUpdate]
  );

  const handleChangeCloseOnClickPopup = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('closeOnClickPopup', e.target.checked),
    [onUpdate]
  );

  const handleChangeDisabled = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('disabled', e.target.checked),
    [onUpdate]
  );

  return (
    <div className="flex h-full flex-col gap-4 py-2">
      <Select value={popupPlacement} label="Opens on its" onChange={handleChangePopupPlacement} size="xs">
        <option value="top">Top</option>
        <option value="bottom">Bottom</option>
        <option value="left">Left</option>
        <option value="right">Right</option>
      </Select>
      <Input
        type="number"
        label="Down from its trigger (px)"
        value={containerTopOffset}
        onChange={handleChangeTopOffset}
        size="xs"
      />
      <Input
        type="number"
        label="Right from its trigger (px)"
        value={containerLeftOffset}
        onChange={handleChangeLeftOffset}
        size="xs"
      />
      <Checkbox label="Show it open here" checked={openPopup} onChange={handleChangeOpenPopup} size="xs" />
      <Checkbox
        checked={backgroundDisabled}
        onChange={handleChangeBackgroundDisabled}
        label="Block the page behind while open"
        size="xs"
      />
      <Checkbox
        checked={closeOnClickBackground}
        onChange={handleChangeCloseOnClickBackground}
        label="Close on a press outside"
        size="xs"
      />
      <Checkbox
        checked={closeOnClickPopup}
        onChange={handleChangeCloseOnClickPopup}
        label="Close on a press inside"
        size="xs"
      />
      <Checkbox checked={disabled} label="Disabled" onChange={handleChangeDisabled} size="xs" />
    </div>
  );
};

export default Settings;
