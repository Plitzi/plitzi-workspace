import Badge from '@plitzi/plitzi-ui/Badge';
import { Icon } from '@plitzi/plitzi-ui/components';
import clsx from 'clsx';
import { useCallback, useMemo } from 'react';

import { CREDENTIAL_KINDS } from '@plitzi/sdk-shared/credentials';
import { formatDate } from '@plitzi/sdk-shared/dates';

import type { SpaceCredentialProvider } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

export type SpaceCredentialProps = {
  providersSupported?: SpaceCredentialProvider[];
  identifier: string;
  name: string;
  provider: SpaceCredentialProvider;
  selected?: boolean;
  inUse: boolean;
  usedIn: { usedFrom: string; name: string }[];
  createdAt: number;
  updatedAt: number;
  onSelect?: (identifier: string) => void;
  onEdit?: (identifier: string) => void;
  onRemove?: (identifier: string) => void;
};

const SpaceCredential = ({
  providersSupported,
  identifier,
  name,
  provider,
  selected = false,
  inUse = false,
  usedIn = [],
  createdAt,
  onSelect,
  onEdit,
  onRemove
}: SpaceCredentialProps) => {
  const isSupported = useMemo(
    () => !providersSupported || !providersSupported.length || providersSupported.includes(provider),
    [provider, providersSupported]
  );
  const createdAtParsed = useMemo(() => formatDate(createdAt, 'MMMM dd, yyyy'), [createdAt]);
  const usedInLabel = useMemo(() => usedIn.map(item => `${item.usedFrom}:${item.name}`).join(', '), [usedIn]);

  const handleClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      if (!isSupported) {
        return;
      }

      onSelect?.(identifier);
    },
    [identifier, isSupported, onSelect]
  );

  const handleClickEdit = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onEdit?.(identifier);
    },
    [identifier, onEdit]
  );

  const handleClickRemove = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onRemove?.(identifier);
    },
    [identifier, onRemove]
  );

  return (
    <div
      className={clsx(
        'group relative flex items-center gap-3 rounded-lg border py-3 pr-3 pl-4 transition-colors duration-150',
        {
          'hover:border-primary-300 dark:hover:border-primary-400/40 border-ui-line bg-ui-panel':
            !selected && isSupported,
          'border-primary-500 bg-primary-50 dark:border-primary-400 dark:bg-primary-400/10': selected && isSupported,
          'cursor-pointer': isSupported,
          'border-ui-line bg-ui-raised cursor-not-allowed opacity-70': !isSupported
        }
      )}
      onClick={handleClick}
    >
      <span className="bg-ui-raised text-ui-fg-muted flex size-8 shrink-0 items-center justify-center rounded-md">
        <Icon icon={CREDENTIAL_KINDS[provider].icon} />
      </span>
      <div className="flex min-w-0 grow flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <span className="text-ui-fg truncate text-sm font-medium">{name}</span>
          {inUse && (
            <span title={usedInLabel}>
              <Badge intent="info" solid={false} size="xs" icon="fa-solid fa-link">
                In use
              </Badge>
            </span>
          )}
          {!isSupported && (
            <span title="This credential belongs to a provider that cannot be used here.">
              <Badge intent="warning" solid={false} size="xs">
                Not supported
              </Badge>
            </span>
          )}
        </div>
        <span className="text-ui-fg-subtle truncate text-xs">
          {CREDENTIAL_KINDS[provider].label} · Created {createdAtParsed}
        </span>
      </div>
      {selected && <Icon size="xl" intent="primaryActive" icon="fa-solid fa-circle-check" className="cursor-default" />}
      {/* What a row lets you do, at its right on hover: replacing its values, removing it — or why it cannot be removed. */}
      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        {onEdit && (
          <Icon
            icon="fas fa-pen"
            title="Replace its values"
            className="hover:bg-ui-hover text-ui-fg-subtle hover:text-ui-fg cursor-pointer rounded-md p-2"
            onClick={handleClickEdit}
          />
        )}
        {onRemove && !inUse && (
          <Icon
            intent="danger"
            icon="fas fa-trash-alt"
            title="Remove"
            className="cursor-pointer rounded-md p-2 hover:bg-red-50 dark:hover:bg-red-500/15"
            onClick={handleClickRemove}
          />
        )}
        {onRemove && inUse && (
          <Icon
            icon="fa-solid fa-lock"
            title={`In use — remove it from ${usedInLabel || 'what uses it'} first`}
            className="text-ui-fg-subtle cursor-default rounded-md p-2"
          />
        )}
      </div>
    </div>
  );
};

export default SpaceCredential;
