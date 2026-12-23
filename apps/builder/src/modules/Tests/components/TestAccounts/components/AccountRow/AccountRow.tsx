import { useCallback } from 'react';

import RoleChip from '../RoleChip';

import type { E2eAccount } from '@plitzi/sdk-shared';

export type AccountRowProps = {
  account: E2eAccount;
  /** The space's visitor roles: one of the account's it no longer has is warned of. */
  spaceRoles: readonly string[];
  locked: boolean;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
};

/** One test account in the list: its id and its roles — one the space has removed since, warned of. */
const AccountRow = ({ account, spaceRoles, locked, onEdit, onRemove }: AccountRowProps) => {
  const handleEdit = useCallback(() => onEdit(account.id), [account.id, onEdit]);
  const handleRemove = useCallback(() => onRemove(account.id), [account.id, onRemove]);
  const roles = account.roles ?? [];
  const gone = roles.filter(role => !spaceRoles.includes(role));

  return (
    <li className="flex flex-col gap-1.5 py-2.5">
      <div className="flex items-center gap-2">
        <i className="fa-solid fa-user-check text-ui-fg-subtle text-xs" />
        <span className="text-ui-fg min-w-0 grow truncate font-mono text-xs font-medium">{account.id}</span>
        {!locked && (
          <>
            <button
              type="button"
              title={`Edit ${account.id}`}
              className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer px-1 text-xs"
              onClick={handleEdit}
            >
              <i className="fa-solid fa-pen" />
            </button>
            <button
              type="button"
              title={`Remove ${account.id}`}
              className="text-ui-fg-subtle cursor-pointer px-1 text-xs hover:text-red-600 dark:hover:text-red-400"
              onClick={handleRemove}
            >
              <i className="fa-regular fa-trash-can" />
            </button>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pl-5">
        {roles.length === 0 && <span className="text-ui-fg-subtle text-[11px]">Signed in, without a role</span>}
        {roles.map(role => (
          <RoleChip key={role} role={role} gone={!spaceRoles.includes(role)} />
        ))}
      </div>
      {gone.length > 0 && (
        <p className="pl-5 text-[11px] text-amber-700 dark:text-amber-300">
          {gone.length === 1
            ? `The space no longer has the role "${gone[0]}"`
            : `The space no longer has the roles ${gone.join(', ')}`}
          . Journeys play without it. Choose a role that exists.
        </p>
      )}
    </li>
  );
};

export default AccountRow;
