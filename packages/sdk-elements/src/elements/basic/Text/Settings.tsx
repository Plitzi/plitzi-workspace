import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Select from '@plitzi/plitzi-ui/Select';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback } from 'react';

import { TEXT_TAGS } from './declaration';

import type { TextTag } from './Text';
import type { ChangeEvent } from 'react';

type SettingsProps = {
  content?: string;
  decorative?: boolean;
  subType?: TextTag;
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({ content = '', decorative = false, subType = 'span', onUpdate }: SettingsProps) => {
  const handleChangeContent = useCallback((value: string) => onUpdate?.('content', value), [onUpdate]);
  const handleChangeDecorative = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onUpdate?.('decorative', e.target.checked),
    [onUpdate]
  );

  const handleChangeTag = useCallback((value: string) => onUpdate?.('subType', value), [onUpdate]);

  return (
    <div className="flex h-full flex-col gap-4 py-2">
      <Select value={subType} label="Tag" onChange={handleChangeTag} size="xs">
        {TEXT_TAGS.map(tag => (
          <option key={tag} value={tag}>
            {tag}
          </option>
        ))}
      </Select>
      <TextArea value={content} label="Content" className="h-full" size="xs" onChange={handleChangeContent} />
      <Checkbox
        checked={decorative}
        label="Decorative (hidden from screen readers)"
        onChange={handleChangeDecorative}
        size="xs"
      />
    </div>
  );
};

export default Settings;
