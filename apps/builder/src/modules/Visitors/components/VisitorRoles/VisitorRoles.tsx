import { use, useCallback } from 'react';

import { EventBridgeContext } from '@plitzi/sdk-event-bridge';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import ViewSection from '@pmodules/App/components/ViewSection';

import RolesEditor from '../RolesEditor';

import type { VisitorRoles as TVisitorRoles } from '@plitzi/sdk-shared/auth';

export type VisitorRolesProps = {
  /** The roles the space declares (`settings.visitorRoles`), as the builder's document holds them. */
  roles: TVisitorRoles;
};

/** The space's visitor roles and what each gives — the permissions an action's `access: 'role'` names. */
const VisitorRoles = ({ roles }: VisitorRolesProps) => {
  const { eventBridge } = use(EventBridgeContext);
  const [[tenants]] = useBuilderStore(['schema.settings.tenants']);
  const handleSave = useCallback(
    (checked: TVisitorRoles) => void eventBridge.emit('main', 'schemaUpdateSettings', checked, 'visitorRoles'),
    [eventBridge]
  );

  return (
    <ViewSection title="Roles">
      <span className="text-ui-fg-subtle text-xs">
        What a signed-in visitor may do here. An action asks for a permission (<code>access: role</code>); a role is the
        permissions it gives. Visitors hold only the permissions of the roles you give them below — never those of their
        Plitzi account.
      </span>
      <RolesEditor
        roles={roles}
        onSave={handleSave}
        example={{ role: 'author', permission: 'postPublish' }}
        givenElsewhere={Object.values(tenants?.roles ?? {}).flat()}
      />
    </ViewSection>
  );
};

export default VisitorRoles;
