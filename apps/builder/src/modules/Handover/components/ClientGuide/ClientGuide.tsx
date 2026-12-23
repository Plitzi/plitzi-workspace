import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import ReadFailed from '@pmodules/App/components/ReadFailed';
import ViewPage from '@pmodules/App/components/ViewPage';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import MarkdownDoc from '../MarkdownDoc';

type Guide = { guide: string; roles: { name: string; label: string }[] };

const guideOf = (response: { SpaceClientGuide: Guide } | undefined) => response?.SpaceClientGuide;

/** A guide for whoever edits the space after the handover, written from what their role allows. */
const ClientGuide = () => {
  const [role, setRole] = useState('spaceContentEditor');
  const {
    data,
    error,
    mutate: refresh
  } = useGraphQL('SpaceClientGuide', guideOf, { role }, { revalidateOnMount: true });

  const handleRole = useCallback((value: string) => setRole(value), []);

  return (
    <ViewPage
      title="Editing guide"
      description="What someone with a role can change, and how. It is written from the role’s permissions."
    >
      <Select size="xs" label="For someone with the role" value={role} onChange={handleRole}>
        {(data?.roles ?? [{ name: 'spaceContentEditor', label: 'Can edit content' }]).map(each => (
          <option key={each.name} value={each.name}>
            {each.label}
          </option>
        ))}
      </Select>
      {error && !data && <ReadFailed what="The guide" onRetry={refresh} />}
      {data && <MarkdownDoc markdown={data.guide} />}
    </ViewPage>
  );
};

export default ClientGuide;
