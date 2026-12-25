import { useCallback, useMemo, useState } from 'react';

import ChoiceCards from '@pmodules/App/components/ChoiceCards';
import Notice from '@pmodules/App/components/Notice';

import AddField from './components/AddField';
import FieldChoice from './components/FieldChoice';
import FieldsReader from './components/FieldsReader';
import { fieldsToChoose, joinSeen } from '../../helpers/recordFields';
import { setFields } from '../../helpers/updateManifest';

import type { ConnectorManifestDraft, ConnectorSampleField } from '@plitzi/sdk-shared';
import type { ChoiceCardsOption } from '@pmodules/App/components/ChoiceCards';

export type ConnectorFieldsEditorProps = {
  manifest: ConnectorManifestDraft;
  onChange: (manifest: ConnectorManifestDraft) => void;
};

type Sent = 'all' | 'chosen';

const OPTIONS: ChoiceCardsOption<Sent>[] = [
  { value: 'all', label: 'All fields', description: 'Pages can use everything each record holds.' },
  {
    value: 'chosen',
    label: 'Only the ones I choose',
    description: 'The others never leave the server, so no visitor can read them.'
  }
];

/**
 * Which fields of a record a page may receive: every one, until somebody chooses.
 *
 * Choosing is ticking the fields its records really hold, read from the API — a name typed from memory and wrong would
 * leave the page empty.
 */
const ConnectorFieldsEditor = ({ manifest, onChange }: ConnectorFieldsEditorProps) => {
  const { fields } = manifest;
  const [seen, setSeen] = useState<ConnectorSampleField[]>([]);
  // What was chosen, for one who looks at "All fields" and comes back.
  const [left, setLeft] = useState<ConnectorManifestDraft['fields']>();
  const choices = useMemo(() => fieldsToChoose(fields, seen), [fields, seen]);

  const handleSent = useCallback(
    (sent: Sent) => {
      if (sent === 'all') {
        setLeft(fields);
      }

      onChange(setFields(manifest, sent === 'all' ? undefined : (left ?? {})));
    },
    [fields, left, manifest, onChange]
  );

  const handleToggle = useCallback(
    ({ name, type }: ConnectorSampleField, chosen: boolean) => {
      const others = Object.entries(fields ?? {}).filter(([field]) => field !== name);
      onChange(setFields(manifest, Object.fromEntries(chosen ? [...others, [name, type]] : others)));
    },
    [fields, manifest, onChange]
  );

  const handleRead = useCallback((read: ConnectorSampleField[]) => setSeen(state => joinSeen(state, read)), []);

  const handleAdd = useCallback(
    (name: string) => handleToggle({ name, type: 'text', sample: '' }, true),
    [handleToggle]
  );

  return (
    <div className="flex flex-col gap-3">
      <ChoiceCards
        name="connector-fields"
        label="Fields sent to pages"
        options={OPTIONS}
        value={fields ? 'chosen' : 'all'}
        onChange={handleSent}
      />
      {fields && (
        <>
          <FieldsReader manifest={manifest} onRead={handleRead} />
          {choices.length > 0 && (
            <div role="group" aria-label="Fields" className="flex flex-col gap-1">
              {choices.map(field => (
                <FieldChoice
                  key={field.name}
                  field={field}
                  chosen={Object.hasOwn(fields, field.name)}
                  onToggle={handleToggle}
                />
              ))}
            </div>
          )}
          <AddField taken={fields} onAdd={handleAdd} />
          {Object.keys(fields).length === 0 && (
            <Notice tone="caution">No field is chosen yet: pages would receive only the id of each record.</Notice>
          )}
        </>
      )}
    </div>
  );
};

export default ConnectorFieldsEditor;
