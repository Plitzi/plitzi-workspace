import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback, useMemo, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';

import ConnectorsContext from '../../../../ConnectorsContext';
import { asksCollection, readableEndpoints } from '../../../../helpers/recordFields';

import type { ConnectorManifestDraft, ConnectorSampleField } from '@plitzi/sdk-shared';

export type FieldsReaderProps = {
  manifest: ConnectorManifestDraft;
  onRead: (fields: ConnectorSampleField[]) => void;
};

/** Asks the API for a few records, through the form as it stands, and hands over the fields they hold. */
const FieldsReader = ({ manifest, onRead }: FieldsReaderProps) => {
  const { sampleConnector } = use(ConnectorsContext);
  const endpoints = useMemo(() => readableEndpoints(manifest), [manifest]);
  const [picked, setPicked] = useState('');
  const [collection, setCollection] = useState('');
  const [problem, setProblem] = useState('');
  const [isReading, setIsReading] = useState(false);
  const endpoint = endpoints.includes(picked) ? picked : endpoints.at(0);
  const needsCollection = endpoint !== undefined && asksCollection(manifest, endpoint);

  const handleRead = useCallback(async () => {
    if (endpoint === undefined) {
      return;
    }

    setProblem('');
    setIsReading(true);
    try {
      const sample = await sampleConnector(manifest, endpoint, needsCollection ? collection.trim() : '');
      setProblem(sample?.problem ?? '');
      onRead(sample?.fields ?? []);
    } finally {
      setIsReading(false);
    }
  }, [collection, endpoint, manifest, needsCollection, onRead, sampleConnector]);

  if (endpoint === undefined) {
    return (
      <Notice>Every read of this connector needs a value from the page’s address, so add its fields by name.</Notice>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-2">
        {endpoints.length > 1 && (
          <Select value={endpoint} label="Read endpoint" size="xs" onChange={setPicked}>
            {endpoints.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        )}
        {needsCollection && (
          <Input value={collection} label="Collection" placeholder="posts" size="xs" onChange={setCollection} />
        )}
        <Button
          size="xs"
          loading={isReading}
          disabled={isReading || !manifest.baseUrl || (needsCollection && collection.trim() === '')}
          onClick={handleRead}
        >
          Read its fields
        </Button>
      </div>
      {problem !== '' && <Notice tone="danger">{problem}</Notice>}
    </div>
  );
};

export default FieldsReader;
