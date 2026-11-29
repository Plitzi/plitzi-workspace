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
      description="Whether every task, credential, connector and schedule it names is here."
      actions={
        <Button size="xs" intent="secondary" disabled={isLoading} onClick={handleRecheck}>
          {isLoading ? 'Checking…' : 'Re-check'}
        </Button>
      }
    >
      {!data && !isLoading && (
        <span className="text-ui-fg-subtle text-xs">
          Nothing checked yet — the answer arrives with the saved action.
        </span>
      )}
      {data && issues.length === 0 && (
        <Notice tone="success">
          <span className="text-xs">
            Every task, credential, connector and schedule this flow names is available on this server. It can still
            fail on what only a real run reaches — a provider that is down, a statement that is wrong — but nothing
            about its configuration is missing.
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
          A run started by a page, a webhook or a schedule will fail on these until they are fixed.
        </span>
      )}
    </ViewSection>
  );
};

export default ActionCheck;
