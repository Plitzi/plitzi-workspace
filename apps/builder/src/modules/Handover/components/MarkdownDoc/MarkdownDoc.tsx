import Markdown from '@plitzi/plitzi-ui/Markdown';

import CopyButton from '@pmodules/App/components/CopyButton';

export type MarkdownDocProps = { markdown: string };

/** A document of the handover, shown as it reads and copied as Markdown to pass on. */
const MarkdownDoc = ({ markdown }: MarkdownDocProps) => {
  return (
    <div className="flex flex-col gap-2">
      <CopyButton value={markdown} label="Copy as Markdown" className="self-end" />
      <div className="border-ui-line rounded border p-3 text-sm">
        <Markdown>{markdown}</Markdown>
      </div>
    </div>
  );
};

export default MarkdownDoc;
