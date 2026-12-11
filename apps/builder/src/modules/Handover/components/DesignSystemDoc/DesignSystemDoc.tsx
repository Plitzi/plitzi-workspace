import { useMemo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import ViewPage from '@pmodules/App/components/ViewPage';
import useUsageIndex from '@pmodules/Usages/hooks/useUsageIndex';

import { designSystemMarkdown } from '../../helpers';
import MarkdownDoc from '../MarkdownDoc';

/** The design system written down from where the space uses it: what a new designer, or the client's, reads first. */
const DesignSystemDoc = () => {
  const index = useUsageIndex();
  const [definition] = useBuilderStore('schema.definition');
  const markdown = useMemo(() => designSystemMarkdown(definition.name || 'The space', index), [definition.name, index]);

  return (
    <ViewPage title="Design system" description="Its components, classes and tokens, with how many elements use each.">
      <MarkdownDoc markdown={markdown} />
    </ViewPage>
  );
};

export default DesignSystemDoc;
