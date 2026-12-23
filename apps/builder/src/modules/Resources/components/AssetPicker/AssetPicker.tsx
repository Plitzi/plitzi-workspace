import EmptyState from '@pmodules/App/components/EmptyState';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import AssetPickerBucket from './AssetPickerBucket';

import type { AssetKind } from '@plitzi/sdk-shared/builder/contexts';

export type AssetPickerProps = {
  kind: AssetKind;
  onChoose: (address: string) => void;
};

/** The space's own files of one kind, whichever of its buckets they are in, to choose one from. */
const AssetPicker = ({ kind, onChoose }: AssetPickerProps) => {
  const { data, error, isLoading, mutate } = useGraphQL('SpaceCdns');
  if (error && !data) {
    return <ReadFailed what="Your files" onRetry={mutate} />;
  }

  if (isLoading && !data) {
    return <p className="text-ui-fg-muted py-8 text-center text-sm">Loading your files…</p>;
  }

  const cdns = data?.SpaceCdns.edges ?? [];
  if (cdns.length === 0) {
    return (
      <EmptyState
        size="panel"
        icon="fa-solid fa-cloud-arrow-up"
        title="Nowhere to keep files yet"
        description="Connect a storage of yours in Assets and upload to it. Until then, paste the address of any picture on the web."
      />
    );
  }

  return (
    <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto">
      {cdns.flatMap(cdn =>
        cdn.buckets.map(bucket => (
          <AssetPickerBucket
            key={`${cdn.identifier}/${bucket.identifier}`}
            cdnIdentifier={cdn.identifier}
            bucketIdentifier={bucket.identifier}
            name={`${cdn.name} · ${bucket.bucketName}`}
            kind={kind}
            onChoose={onChoose}
          />
        ))
      )}
    </div>
  );
};

export default AssetPicker;
