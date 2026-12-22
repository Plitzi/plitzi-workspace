import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useState } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

export type RemoveDomainProps = {
  domain: string;
  onRemoved: () => void;
};

/**
 * A domain taken off the space: it stops serving the site at once, and its settings go with it. Asked twice — the
 * second time naming the domain — since nothing brings it back but adding it again.
 */
const RemoveDomain = ({ domain, onRemoved }: RemoveDomainProps) => {
  const { mutate } = useBuilderNetwork();
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState<string>();

  const handleAsk = useCallback(() => setConfirming(true), []);

  const handleCancel = useCallback(() => setConfirming(false), []);

  const handleRemove = useCallback(async () => {
    setRemoving(true);
    setProblem(undefined);
    const response = await mutate('SpaceRemoveDomain', { domain }, true, false);
    setRemoving(false);
    if (response.result) {
      onRemoved();
    } else {
      setProblem(messageOf(response.error, 'The domain could not be removed.'));
    }
  }, [domain, mutate, onRemoved]);

  const handleRemoveClick = useCallback(() => void handleRemove(), [handleRemove]);

  return (
    <ViewSection
      id="remove-domain"
      title="Remove this domain"
      description="It stops showing your site straight away, and its settings here are lost. Its DNS records stay where you added them."
    >
      {!confirming && (
        <div className="flex justify-end">
          <Button size="sm" intent="secondary" onClick={handleAsk}>
            Remove domain
          </Button>
        </div>
      )}
      {confirming && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="text-ui-fg grow text-sm">{`Remove ${domain} for good?`}</span>
          <Button size="sm" intent="secondary" disabled={removing} onClick={handleCancel}>
            Cancel
          </Button>
          <Button size="sm" intent="danger" disabled={removing} onClick={handleRemoveClick}>
            {removing ? 'Removing…' : `Remove ${domain}`}
          </Button>
        </div>
      )}
      {problem && <Notice tone="danger">{problem}</Notice>}
    </ViewSection>
  );
};

export default RemoveDomain;
