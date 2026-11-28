import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useState } from 'react';

import { checkVisitorRoles } from '@plitzi/sdk-shared/auth';
import Notice from '@pmodules/App/components/Notice';

import type { VisitorRoles } from '@plitzi/sdk-shared/auth';

export type RolesEditorProps = {
  /** The roles as the document holds them. */
  roles: VisitorRoles;
  /** Called with the roles whenever they are valid; an invalid edit is shown, never saved. */
  onSave: (roles: VisitorRoles) => void;
  /** Where the roles hold, in the words of what checking them refuses (`settings.visitorRoles`). */
  path?: string;
};

/** A comma-separated field, as the names it lists: trimmed, none empty. */
const parseNames = (text: string): string[] =>
  text
    .split(',')
    .map(name => name.trim())
    .filter(Boolean);

const textsOf = (roles: VisitorRoles): Record<string, string> =>
  Object.fromEntries(Object.entries(roles).map(([role, permissions]) => [role, permissions.join(', ')]));

/**
 * Roles and the permissions each gives — a space's visitor roles, or the roles a tenant's people hold.
 *
 * Saved as they are typed, and only when they are valid: a role the server would refuse is shown with what is wrong
 * instead of being sent, so the document never holds a half-written role that grants something by accident.
 */
const RolesEditor = ({ roles, onSave, path = 'settings.visitorRoles' }: RolesEditorProps) => {
  // Each role's own text, so a comma being typed is not normalised away under the cursor.
  const [texts, setTexts] = useState<Record<string, string>>(() => textsOf(roles));
  const [newRole, setNewRole] = useState('');
  const [newPermissions, setNewPermissions] = useState('');
  const [problem, setProblem] = useState('');

  const save = useCallback(
    (next: Record<string, string>) => {
      setTexts(next);
      const declared = Object.fromEntries(Object.entries(next).map(([role, text]) => [role, parseNames(text)]));
      const checked = checkVisitorRoles(declared);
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
    (role: string) => (value: string) => save({ ...texts, [role]: value }),
    [save, texts]
  );

  const handleRemove = useCallback(
    (role: string) => () => {
      const { [role]: _removed, ...rest } = texts;
      save(rest);
    },
    [save, texts]
  );

  const handleAdd = useCallback(() => {
    const role = newRole.trim();
    if (!role) {
      setProblem('Name the role first, like "author".');

      return;
    }

    if (Object.hasOwn(texts, role)) {
      setProblem(`There is a role "${role}" already.`);

      return;
    }

    if (save({ ...texts, [role]: newPermissions })) {
      setNewRole('');
      setNewPermissions('');
    }
  }, [newPermissions, newRole, save, texts]);

  return (
    <>
      {Object.entries(texts).map(([role, text]) => (
        <div key={role} className="flex items-end gap-2">
          <Input size="sm" className="grow" name={role} value={text} onChange={handleChange(role)} label={role} />
          <Button size="sm" intent="danger" onClick={handleRemove(role)}>
            Remove
          </Button>
        </div>
      ))}
      <div className="flex flex-wrap items-end gap-2">
        <Input size="sm" name="newRole" value={newRole} onChange={setNewRole} label="New role" placeholder="author" />
        <Input
          size="sm"
          className="grow"
          name="newPermissions"
          value={newPermissions}
          onChange={setNewPermissions}
          label="Permissions it gives, separated by commas"
          placeholder="postPublish, postEdit"
        />
        <Button size="sm" onClick={handleAdd}>
          Add role
        </Button>
      </div>
      {problem && <Notice tone="danger">{problem}</Notice>}
    </>
  );
};

export default RolesEditor;
