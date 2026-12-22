import Button from '@plitzi/plitzi-ui/Button';
import { useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';
import ViewSection from '@pmodules/App/components/ViewSection';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { issueWhere } from '../../helpers';

import type { ElementInteraction } from '@plitzi/sdk-shared';

export type ActionCheckProps = {
  actionId?: string;
  /** Its steps, to name the one an issue is in by its title. */
  nodes?: Readonly<Record<string, ElementInteraction>>;
};

const ActionCheck = ({ actionId = '', nodes = {} }: ActionCheckProps) => {
  const { data, isLoading, mutate } = useGraphQL(actionId ? 'SpaceCheckAction' : null, data => data?.SpaceCheckAction, {
    identifier: actionId
  });

  const handleRecheck = useCallback(() => void mutate(), [mutate]);

  if (!actionId) {
    return null;
  }

  const issues = data?.issues ?? [];
  const errors = issues.filter(issue => issue.level === 'error');

  return (
    <ViewSection
      title="Check against this server"
      description="Checks that every task, credential, connector and schedule it uses is available here."
      actions={
        <Button size="xs" intent="secondary" disabled={isLoading} onClick={handleRecheck}>
          {isLoading ? 'Checking…' : 'Re-check'}
        </Button>
      }
    >
      {!data && !isLoading && (
        <span className="text-ui-fg-subtle text-xs">Not checked yet. Save the action to see the result.</span>
      )}
      {data && issues.length === 0 && (
        <Notice tone="success">
          <span className="text-xs">
            Every task, credential, connector and schedule this flow uses is available on this server. A real run can
            still fail, for example if a provider is down or a statement is wrong, but its configuration is complete.
          </span>
        </Notice>
      )}
      {issues.map(issue => (
        <Notice key={`${issue.path}-${issue.message}`} tone={issue.level === 'error' ? 'danger' : 'caution'}>
          <div className="flex flex-col text-xs">
            <span>
              {issueWhere(issue.path, nodes) && <b>{issueWhere(issue.path, nodes)}: </b>}
              {issue.message}
            </span>
            {issue.hint && <span className="opacity-80">{issue.hint}</span>}
          </div>
        </Notice>
      ))}
      {errors.length > 0 && (
        <span className="text-ui-fg-subtle text-xs">
          Until these are fixed, any run started by a page, a webhook or a schedule will fail.
        </span>
      )}
    </ViewSection>
  );
};

export default ActionCheck;
