import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useId, useMemo, useState } from 'react';

import { checkVisitorRoles, visitorNameFrom } from '@plitzi/sdk-shared/auth';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import Notice from '@pmodules/App/components/Notice';

import { askedPermissions, meaningOf } from './askedPermissions';

import type { VisitorRoles } from '@plitzi/sdk-shared/auth';
import type { KeyboardEvent } from 'react';

export type RolesEditorProps = {
  /** The roles as the document holds them. */
  roles: VisitorRoles;
  /** Called with the roles whenever they are valid; an invalid edit is shown, never saved. */
  onSave: (roles: VisitorRoles) => void;
  /** Where the roles hold, in the words of what checking them refuses (`settings.visitorRoles`). */
  path?: string;
  /** Permissions the platform itself gives a meaning to, each with what it lets someone do. */
  known?: Readonly<Record<string, string>>;
  /** A first role offered on an empty list, as its name and first permission. */
  example?: { role: string; permission: string };
  /** Permissions the space's other roles give — a tenant's people's beside its visitors' — not missing here. */
  givenElsewhere?: readonly string[];
};

const NOTHING: readonly string[] = [];

const NONE: Readonly<Record<string, string>> = {};

type RoleCardProps = {
  role: string;
  permissions: readonly string[];
  meaning: (permission: string) => string | undefined;
  suggestionsId: string;
  onChange: (role: string, permissions: string[]) => boolean;
  onRemove: (role: string) => void;
};

/** One role: the permissions it gives, each with what it means, and a field to give one more. */
const RoleCard = ({ role, permissions, meaning, suggestionsId, onChange, onRemove }: RoleCardProps) => {
  const [adding, setAdding] = useState('');

  const handleAdd = useCallback(() => {
    const permission = visitorNameFrom(adding);
    // Given already, it is not given twice: the field empties, the permission is on its line above.
    if (permissions.includes(permission)) {
      setAdding('');

      return;
    }

    if (permission && onChange(role, [...permissions, permission])) {
      setAdding('');
    }
  }, [adding, onChange, permissions, role]);

  const handleKey = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        handleAdd();
      }
    },
    [handleAdd]
  );

  const handleTake = useCallback(
    (permission: string) => () =>
      onChange(
        role,
        permissions.filter(each => each !== permission)
      ),
    [onChange, permissions, role]
  );

  const handleRemove = useCallback(() => onRemove(role), [onRemove, role]);

  return (
    <div className="border-ui-line flex flex-col gap-2 rounded-sm border px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium">
          <i className="fa-solid fa-user-tag text-ui-fg-subtle text-xs" aria-hidden="true" />
          {role}
          <span className="text-ui-fg-subtle text-xs font-normal">
            {permissions.length === 1 ? '1 permission' : `${String(permissions.length)} permissions`}
          </span>
        </span>
        <Button size="xs" intent="secondary" onClick={handleRemove} aria-label={`Remove the role ${role}`}>
          Remove role
        </Button>
      </div>
      <ul className="flex flex-col gap-1">
        {permissions.map(permission => {
          const says = meaning(permission);
          const last = permissions.length === 1;

          return (
            <li key={permission} className="bg-ui-bg-subtle flex items-center gap-2 rounded-sm px-2 py-1">
              <code className="text-xs">{permission}</code>
              <span className="text-ui-fg-subtle min-w-0 grow truncate text-xs" title={says}>
                {says ?? 'Your actions or pages ask for this permission'}
              </span>
              <button
                type="button"
                className="text-ui-fg-subtle hover:text-ui-fg disabled:opacity-40"
                onClick={handleTake(permission)}
                disabled={last}
                title={last ? 'A role needs at least one permission. Remove the role instead' : undefined}
                aria-label={`Remove ${permission} from ${role}`}
              >
                <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex items-end gap-2">
        <Input
          size="sm"
          className="grow"
          name={`${role}-permission`}
          value={adding}
          onChange={setAdding}
          onKeyDown={handleKey}
          list={suggestionsId}
          placeholder="Add another permission"
          aria-label={`Add another permission to ${role}`}
        />
        <Button size="sm" intent="secondary" onClick={handleAdd} disabled={visitorNameFrom(adding) === ''}>
          Give
        </Button>
      </div>
    </div>
  );
};

/**
 * Roles and the permissions each gives — a space's visitor roles, or the roles a tenant's people hold.
 *
 * A role is a card: each permission it gives on a line of its own with what it means — what the platform makes of it,
 * or the pages that ask for it — and one more given by name, offered from what the space already asks for. Saved as it
 * is edited, and only when it is valid: what the server would refuse is said instead of being sent, so the document
 * never holds a half-written role that grants something by accident.
 */
const RolesEditor = ({
  roles,
  onSave,
  path = 'settings.visitorRoles',
  known = NONE,
  example,
  givenElsewhere = NOTHING
}: RolesEditorProps) => {
  const suggestionsId = useId();
  const [[flat]] = useBuilderStore(['schema.flat']);
  const asked = useMemo(() => askedPermissions(flat), [flat]);
  const [newRole, setNewRole] = useState('');
  const [newPermission, setNewPermission] = useState('');
  const [problem, setProblem] = useState('');

  const meaning = useCallback((permission: string) => meaningOf(permission, known, asked), [asked, known]);

  const offered = useMemo(
    () => [...new Set([...Object.keys(known), ...asked.keys(), ...Object.values(roles).flat()])].sort(),
    [asked, known, roles]
  );

  // Asked for by a page, given by no role: nobody can open it.
  const ungiven = useMemo(() => {
    const given = new Set([...Object.values(roles).flat(), ...givenElsewhere, ...Object.keys(known)]);

    return [...asked.keys()].filter(permission => !given.has(permission));
  }, [asked, givenElsewhere, known, roles]);

  const save = useCallback(
    (next: Record<string, string[]>) => {
      const checked = checkVisitorRoles(next);
      if (!checked.ok) {
        setProblem(checked.problem.replaceAll('settings.visitorRoles', path));

        return false;
      }

      setProblem('');
      onSave(checked.roles);

      return true;
    },
    [onSave, path]
  );

  const handleChange = useCallback(
    (role: string, permissions: string[]) => save({ ...roles, [role]: permissions }),
    [roles, save]
  );

  const handleRemove = useCallback(
    (role: string) => {
      const { [role]: _removed, ...rest } = roles;
      save(rest);
    },
    [roles, save]
  );

  const handleAdd = useCallback(() => {
    const role = visitorNameFrom(newRole);
    const permission = visitorNameFrom(newPermission);
    if (!role) {
      setProblem(`Name the role first, e.g. "${example?.role ?? 'author'}".`);

      return;
    }

    if (Object.hasOwn(roles, role)) {
      setProblem(`There is already a role named "${role}".`);

      return;
    }

    if (!permission) {
      setProblem(`Write the first permission of "${role}". A role needs at least one.`);

      return;
    }

    if (save({ ...roles, [role]: [permission] })) {
      setNewRole('');
      setNewPermission('');
    }
  }, [example?.role, newPermission, newRole, roles, save]);

  const entries = Object.entries(roles);
  // Written in a person's words, a name is made of them: said before it is added.
  const renamed = [newRole, newPermission].flatMap(words => {
    const called = visitorNameFrom(words);

    return called && called !== words ? [called] : [];
  });

  return (
    <div className="flex flex-col gap-2">
      <datalist id={suggestionsId}>
        {offered.map(permission => (
          <option key={permission} value={permission}>
            {meaning(permission)}
          </option>
        ))}
      </datalist>
      {entries.length === 0 && (
        <EmptyState
          size="panel"
          icon="fa-solid fa-user-tag"
          title="No roles yet"
          description="A role is a set of permissions with a name. People with the role can do what its permissions allow."
        />
      )}
      {entries.map(([role, permissions]) => (
        <RoleCard
          key={role}
          role={role}
          permissions={permissions}
          meaning={meaning}
          suggestionsId={suggestionsId}
          onChange={handleChange}
          onRemove={handleRemove}
        />
      ))}
      {ungiven.length > 0 && (
        <Notice tone="caution">
          {ungiven.length === 1 ? 'A page asks for ' : 'Pages ask for '}
          {ungiven.map((permission, index) => (
            <span key={permission}>
              {index > 0 && ', '}
              <code>{permission}</code>
            </span>
          ))}
          , which no role gives yet: nobody here can open {ungiven.length === 1 ? 'it' : 'them'}.
        </Notice>
      )}
      <div className="flex flex-wrap items-end gap-2">
        <Input
          size="sm"
          name="newRole"
          value={newRole}
          onChange={setNewRole}
          label="New role"
          placeholder={example?.role ?? 'author'}
        />
        <Input
          size="sm"
          className="grow"
          name="newPermission"
          value={newPermission}
          onChange={setNewPermission}
          list={suggestionsId}
          label="Its first permission"
          placeholder={example?.permission ?? 'postPublish'}
        />
        <Button size="sm" onClick={handleAdd}>
          Add role
        </Button>
      </div>
      {renamed.length > 0 && (
        <p className="text-ui-fg-subtle text-xs">
          It will be written{' '}
          {renamed.map((called, index) => (
            <span key={called}>
              {index > 0 && ' and '}
              <code className="text-ui-fg">{called}</code>
            </span>
          ))}
          .
        </p>
      )}
      {problem && <Notice tone="danger">{problem}</Notice>}
    </div>
  );
};

export default RolesEditor;
