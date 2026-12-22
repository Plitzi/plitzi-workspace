import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { useCallback, useState } from 'react';

import { skillNameOf } from '@plitzi/sdk-shared/instructions';
import Disclosure from '@pmodules/App/components/Disclosure';
import ViewSection from '@pmodules/App/components/ViewSection';

type SkillFileProps = {
  file: string;
  text: string;
  isNew: boolean;
  onChange: (file: string, text: string | undefined) => void;
};

const SkillFile = ({ file, text, isNew, onChange }: SkillFileProps) => {
  const handleText = useCallback((value: string) => onChange(file, value), [file, onChange]);
  const handleRemove = useCallback(() => onChange(file, undefined), [file, onChange]);

  return (
    <Disclosure label={<span className="font-mono text-xs">{file}</span>} defaultOpen={isNew}>
      <div className="flex flex-col gap-2 px-5 pb-4">
        <TextArea size="sm" rows={8} aria-label={`What ${file} says`} value={text} onChange={handleText} />
        <Button size="xs" intent="secondary" className="self-end" onClick={handleRemove}>
          Remove file
        </Button>
      </div>
    </Disclosure>
  );
};

export type SkillFilesProps = {
  files: Record<string, string>;
  onChange: (files: Record<string, string>) => void;
};

/** What a skill needs only sometimes — a price list, a glossary —, each in a file the agent opens when the steps send it. */
const SkillFiles = ({ files, onChange }: SkillFilesProps) => {
  const [name, setName] = useState('');
  const [added, setAdded] = useState('');
  const file = `references/${skillNameOf(name.replace(/\.md$/i, ''))}.md`;
  const canAdd = skillNameOf(name) !== '' && !Object.hasOwn(files, file);

  const handleChange = useCallback(
    (changed: string, text: string | undefined) => {
      const { [changed]: _before, ...rest } = files;
      onChange(text === undefined ? rest : { ...files, [changed]: text });
    },
    [files, onChange]
  );

  const handleAdd = useCallback(() => {
    onChange({ ...files, [file]: '' });
    setAdded(file);
    setName('');
  }, [file, files, onChange]);

  return (
    <ViewSection
      id="skill-files"
      title="More files"
      description="Optional. For long lists such as prices or a glossary. The agent opens one only when the steps mention its name."
      rows
      footer={
        <div className="flex grow items-end gap-2">
          <Input
            size="sm"
            className="grow"
            name="skillFile"
            label="New file"
            placeholder="Prices"
            value={name}
            onChange={setName}
          />
          <Button size="sm" intent="secondary" disabled={!canAdd} onClick={handleAdd}>
            Add file
          </Button>
        </div>
      }
    >
      {Object.keys(files)
        .sort()
        .map(each => (
          <SkillFile key={each} file={each} text={files[each]} isNew={each === added} onChange={handleChange} />
        ))}
    </ViewSection>
  );
};

export default SkillFiles;
