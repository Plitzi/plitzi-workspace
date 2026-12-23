import ReadFailed from '@pmodules/App/components/ReadFailed';
import ViewPage from '@pmodules/App/components/ViewPage';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import MarkdownDoc from '../MarkdownDoc';

const summaryOf = (response: { SpaceHandoverSummary: string } | undefined) => response?.SpaceHandoverSummary;

/** What the next person on the project needs, without a call: open comments, waiting reviews, recent decisions. */
const HandoverSummary = () => {
  const {
    data,
    error,
    mutate: refresh
  } = useGraphQL('SpaceHandoverSummary', summaryOf, undefined, { revalidateOnMount: true });

  return (
    <ViewPage
      title="Handing over"
      description="For the next person on the project: what is still open and what was decided."
    >
      {error && !data && <ReadFailed what="The summary" onRetry={refresh} />}
      {data && <MarkdownDoc markdown={data} />}
    </ViewPage>
  );
};

export default HandoverSummary;
