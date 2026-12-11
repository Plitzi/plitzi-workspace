import Button from '@plitzi/plitzi-ui/Button';
import Markdown from '@plitzi/plitzi-ui/Markdown';
import { useCallback, useState } from 'react';

export type MarkdownDocProps = { markdown: string };

/** A document of the handover, shown as it reads and copied as Markdown to pass on. */
const MarkdownDoc = ({ markdown }: MarkdownDocProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    void navigator.clipboard.writeText(markdown).then(() => setCopied(true));
  }, [markdown]);

  return (
    <div className="flex flex-col gap-2">
      <Button size="xs" intent="secondary" className="self-end" onClick={handleCopy}>
        {copied ? 'Copied' : 'Copy as Markdown'}
      </Button>
      <div className="border-ui-line rounded border p-3 text-sm">
        <Markdown>{markdown}</Markdown>
      </div>
    </div>
  );
};

export default MarkdownDoc;
