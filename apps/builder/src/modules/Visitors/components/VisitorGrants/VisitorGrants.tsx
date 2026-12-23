import Badge from '@plitzi/plitzi-ui/Badge';
import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useState } from 'react';

import { useConfirm } from '@plitzi/sdk-style/builder';
import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import { messageOf } from '@pmodules/Network/helpers/messageOf';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

export type VisitorGrantsProps = {
  /** The roles the space declares, which are the only ones that can be given. */
  roles: string[];
};

/**
 * Who holds which of the space's visitor roles, given by email.
 *
 * Nobody needs an account yet: a role given to an address waits until somebody signs in with it — verified — and is
 * theirs from then on. Taking one back is immediate.
 */
const VisitorGrants = ({ roles }: VisitorGrantsProps) => {
  const { mutate: mutateNetwork } = useBuilderNetwork();
  const { data = [], isLoading, mutate } = useGraphQL('SpaceVisitors', data => data?.SpaceVisitors);
  const confirm = useConfirm();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [problem, setProblem] = useState('');
  const chosenRole = roles.includes(role) ? role : (roles[0] ?? '');

  const handleAdd = useCallback(async () => {
    const response = await mutateNetwork('SpaceAddVisitor', { email: email.trim(), role: chosenRole });
    if (!response.success) {
      setProblem(messageOf(response.error, 'The role could not be given.'));

      return;
    }

    setProblem('');
    setEmail('');
    await mutate();
  }, [chosenRole, email, mutate, mutateNetwork]);

  const handleRemove = useCallback(
    (id: number, address: string, held: string) => async () => {
      const confirmed = await confirm({
        title: `Remove the role from ${address}?`,
        body: `${address} will no longer be ${held} here.`,
        action: 'Remove'
      });
      if (!confirmed) {
        return;
      }

      const response = await mutateNetwork('SpaceRemoveVisitor', { id });
      if (response.success) {
        await mutate();
      }
    },
    [mutate, mutateNetwork, confirm]
  );

  return (
    <ViewSection title="People">
      {roles.length === 0 && (
        <span className="text-ui-fg-subtle text-xs">Create a role above to give it to someone.</span>
      )}
      {roles.length > 0 && (
        <div className="flex items-end gap-2">
          <Input
            size="sm"
            className="grow"
            name="visitorEmail"
            type="email"
            value={email}
            onChange={setEmail}
            label="Email"
            placeholder="ada@example.com"
          />
          <Select size="sm" name="visitorRole" value={chosenRole} onChange={setRole} label="Role">
            {roles.map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
          <Button size="sm" onClick={handleAdd}>
            Give role
          </Button>
        </div>
      )}
      {problem && <Notice tone="danger">{problem}</Notice>}
      {isLoading && <div className="text-ui-fg-subtle text-sm">Loading…</div>}
      {data.map(grant => (
        <div
          key={grant.id}
          className="border-ui-line flex items-center justify-between gap-2 rounded-sm border px-3 py-2"
        >
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm">{grant.email}</span>
            <span className="text-ui-fg-subtle text-xs">{grant.role}</span>
          </div>
          <div className="flex items-center gap-2">
            {grant.claimed && (
              <Badge intent="success" size="xs" solid={false}>
                Signed in
              </Badge>
            )}
            {!grant.claimed && (
              <Badge intent="warning" size="xs" solid={false}>
                Has not signed in yet
              </Badge>
            )}
            <Button size="sm" intent="danger" onClick={handleRemove(grant.id, grant.email, grant.role)}>
              Remove
            </Button>
          </div>
        </div>
      ))}
    </ViewSection>
  );
};

export default VisitorGrants;
