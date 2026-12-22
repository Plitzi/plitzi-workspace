import Notice from '@pmodules/App/components/Notice';
import { formatBytes } from '@pmodules/App/helpers/bytes';

import { dayOf, percentOf, standingOf } from '../../helpers';

import type { SpaceStorage } from '@plitzi/sdk-shared';

export type StorageNoticeProps = { storage: SpaceStorage };

/** What the space's storage asks of whoever looks after it — nothing while there is room — with the way out of it. */
const StorageNotice = ({ storage }: StorageNoticeProps) => {
  const { more, closesAt, plan } = storage;
  const standing = standingOf(storage);
  const plans = more ? { link: { label: 'See the plans', href: more.upgradeUrl } } : {};
  const next = more ? ` ${more.requires} includes ${formatBytes(more.included)}.` : '';

  return (
    <>
      {standing === 'closed' && (
        <Notice tone="danger" {...plans}>
          <b className="font-semibold">This space’s server code is out of reach.</b> Its plan ended more than 90 days
          ago. Nothing was deleted: take a plan again and all of it is back at once.
        </Notice>
      )}
      {standing === 'ending' && closesAt !== null && (
        <Notice tone="caution" {...plans}>
          <b className="font-semibold">This space’s plan ended.</b>{' '}
          {`Nothing new can be saved, and its server code goes out of reach on ${dayOf(closesAt)}. It is never deleted: take a plan again, at any time, and it is back.`}
        </Notice>
      )}
      {standing === 'none' && (
        <Notice {...plans}>
          {`${plan} does not include storage, so functions, runtime and data cannot be saved here.${next}`}
        </Notice>
      )}
      {standing === 'full' && (
        <Notice tone="danger" {...plans}>
          <b className="font-semibold">The storage is full.</b>{' '}
          {`Saves that need more room are refused; what is published keeps running. Remove old versions below, or change the plan.${next}`}
        </Notice>
      )}
      {standing === 'nearly' && (
        <Notice tone="caution" {...plans}>
          <b className="font-semibold">{`${String(percentOf(storage))}% of the storage is used.`}</b>{' '}
          {`Once it is full, new saves are refused. Remove old versions below, or change the plan.${next}`}
        </Notice>
      )}
    </>
  );
};

export default StorageNotice;
