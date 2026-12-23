import ReadFailed from '@pmodules/App/components/ReadFailed';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import type { AssetKind } from '@plitzi/sdk-shared/builder/contexts';

const PLURAL: Record<AssetKind, string> = { image: 'pictures', video: 'videos' };

export type AssetPickerBucketProps = {
  cdnIdentifier: string;
  bucketIdentifier: string;
  name: string;
  kind: AssetKind;
  onChoose: (address: string) => void;
};

/** One bucket's files of the kind asked for, each a button of its own picture. */
const AssetPickerBucket = ({ cdnIdentifier, bucketIdentifier, name, kind, onChoose }: AssetPickerBucketProps) => {
  const { data, error, isLoading, mutate } = useGraphQL('SpaceResources', data => data?.SpaceResources.resources, {
    cdnIdentifier,
    bucketIdentifier
  });
  const files = (data ?? []).filter(({ type }) => type === kind);

  return (
    <section aria-label={name} className="flex flex-col gap-2">
      <span className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">{name}</span>
      {error && !data && <ReadFailed what="Its files" onRetry={mutate} />}
      {isLoading && !data && <p className="text-ui-fg-muted text-xs">Loading…</p>}
      {data && files.length === 0 && (
        <p className="text-ui-fg-muted text-xs">{`No ${PLURAL[kind]} here yet: upload them in Assets.`}</p>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(110px,1fr))] gap-2">
        {files.map(({ id, name, path }) => (
          <button
            key={id}
            type="button"
            title={name}
            className="border-ui-line hover:border-primary-400 flex cursor-pointer flex-col overflow-hidden rounded-md border text-left"
            onClick={() => onChoose(path)}
          >
            {kind === 'image' ? (
              <img src={path} alt="" loading="lazy" className="bg-ui-panel h-20 w-full object-contain" />
            ) : (
              <video src={path} muted preload="metadata" className="bg-ui-panel h-20 w-full object-contain" />
            )}
            <span className="text-ui-fg-muted w-full truncate px-2 py-1 text-xs">{name}</span>
          </button>
        ))}
      </div>
    </section>
  );
};

export default AssetPickerBucket;
