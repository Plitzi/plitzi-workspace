import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import { copyText, NOT_COPIED_REASON } from '@plitzi/sdk-shared/helpers';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import type { SpaceDataKeyExport } from '@plitzi/sdk-shared';

const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;

/**
 * The space's data key, for its owner (RFC 0035 §7.3): what its people's data in its own database is sealed with, so
 * they can read it without Plitzi. Shown once, when asked for — never kept on the page — and every export is written in
 * the workspace's audit log.
 */
const DataKeyExport = () => {
  const { mutate } = useBuilderNetwork();
  const [exported, setExported] = useState<SpaceDataKeyExport | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const [copied, setCopied] = useState<'copied' | 'not' | undefined>();

  const handleExport = useCallback(async () => {
    const response = await mutate('SpaceExportDataKey', {});
    if (!response.success || !response.result) {
      setProblem(messageOf(response.error, 'The key was not exported.'));

      return;
    }

    setProblem(undefined);
    setExported(response.result);
  }, [mutate]);

  const handleCopy = useCallback(async () => {
    if (exported) {
      setCopied((await copyText(exported.key)) ? 'copied' : 'not');
    }
  }, [exported]);

  const handleHide = useCallback(() => {
    setExported(undefined);
    setCopied(undefined);
  }, []);

  return (
    <ViewSection title="Your data key">
      <span className="text-ui-fg-subtle text-xs">
        What your people&apos;s personal data in your own database is sealed with. With it you read that data without
        Plitzi; without it, nobody can. Only who may delete this space may export it, and every export is in the
        workspace&apos;s audit log.
      </span>
      {exported ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <code className="border-ui-line bg-ui-bg-subtle min-w-0 grow truncate rounded border px-2 py-1 font-mono text-xs">
              {exported.key}
            </code>
            <Button size="xs" onClick={handleCopy} title={copied === 'not' ? NOT_COPIED_REASON : undefined}>
              {copied === 'copied' ? 'Copied' : copied === 'not' ? 'Not copied' : 'Copy'}
            </Button>
            <Button size="xs" intent="secondary" onClick={handleHide}>
              Hide
            </Button>
          </div>
          <span className="text-ui-fg-subtle text-xs">
            It opens {exported.sealedIn.join(' and ')}. {exported.algorithm}: {exported.opensWith}.
          </span>
          <Notice tone="caution">
            Keep it where you keep your database&apos;s own password: whoever holds both reads your people&apos;s data.
          </Notice>
        </div>
      ) : (
        <div className="flex">
          <Button size="sm" intent="secondary" onClick={handleExport}>
            Export the data key
          </Button>
        </div>
      )}
      {problem && <Notice tone="danger">{problem}</Notice>}
    </ViewSection>
  );
};

export default DataKeyExport;
