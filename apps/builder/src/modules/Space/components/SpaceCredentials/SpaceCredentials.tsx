import clsx from 'clsx';

import SpaceCredential from './SpaceCredential';

import type { SpaceCredentialProvider, SpaceCredential as TSpaceCredential } from '@plitzi/sdk-shared';

export type SpaceCredentialsProps = {
  providersSupported?: SpaceCredentialProvider[];
  credentials?: TSpaceCredential[];
  selected?: string;
  onSelect?: (identifier: string) => void;
  /** Offers replacing a credential's values. Left out, a row offers nothing but selecting and removing it. */
  onEdit?: (identifier: string) => void;
  onRemove?: (identifier: string) => void;
  /** Held to a few rows' height and scrolled, as a picker in a dialog is; a page of its own lists them all. */
  bounded?: boolean;
};

const SpaceCredentials = ({
  providersSupported,
  credentials,
  selected = '',
  onSelect,
  onEdit,
  onRemove,
  bounded = true
}: SpaceCredentialsProps) => {
  return (
    <div className={clsx('flex flex-col gap-2', { 'max-h-75 overflow-y-auto': bounded })}>
      {credentials?.map(
        ({ name, identifier, provider, inUse, usedIn, createdAt, updatedAt }) => (
          <SpaceCredential
            key={identifier}
            providersSupported={providersSupported}
            identifier={identifier}
            name={name}
            selected={identifier === selected}
            provider={provider}
            inUse={inUse}
            usedIn={usedIn}
            createdAt={createdAt}
            updatedAt={updatedAt}
            onSelect={onSelect}
            onEdit={onEdit}
            onRemove={onRemove}
          />
        ),
        []
      )}
    </div>
  );
};

export default SpaceCredentials;
