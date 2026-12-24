import ContainerCollapsable from '@plitzi/plitzi-ui/ContainerCollapsable';
import clsx from 'clsx';

import LogStatus from '../../LogStatus';

import type { LogNetwork as TLogNetwork, LogType } from '@plitzi/sdk-shared';
import type { ReactNode } from 'react';

const iconCollapsed = <i className="fa-solid fa-angle-right text-[10px]" />;
const iconExpanded = <i className="fa-solid fa-angle-down text-[10px]" />;

export type LogNetworkProps = {
  className?: string;
  logType: LogType;
  message?: ReactNode;
  params: TLogNetwork['params'];
  time?: string;
};

// A payload that failed its schema, or a section left without its data (a warning). The list of issues IS the content:
// which field and what was expected there — which is what tells a wrong shape apart from a field the publisher simply
// forgot — or which element, and why.
const LogNetwork = ({ logType, time, message, params: { event, issues, payload } }: LogNetworkProps) => {
  return (
    <ContainerCollapsable
      className={clsx(
        'last:border-b-none border-b-ui-line hover:bg-ui-hover w-full border-b border-l-2 px-2 py-1 transition-colors',
        logType === 'warning' ? 'border-l-amber-500' : 'border-l-red-500'
      )}
      collapsed
    >
      <ContainerCollapsable.Header
        title={
          <div className="flex w-full items-center gap-2 overflow-hidden">
            <span className="text-ui-fg-subtle shrink-0 font-mono tabular-nums">{time}</span>
            <LogStatus logType={logType}>{logType === 'danger' ? 'Invalid' : 'No data'}</LogStatus>
            <div className="text-ui-fg grow basis-0 truncate">{message}</div>
          </div>
        }
        placement="left"
        className={{ headerTitle: 'overflow-hidden' }}
        iconCollapsed={iconCollapsed}
        iconExpanded={iconExpanded}
      >
        <span className="text-ui-fg-subtle font-mono">{event}</span>
      </ContainerCollapsable.Header>
      <ContainerCollapsable.Content>
        <div className="flex flex-col gap-1 py-1 pl-4">
          {issues.map(issue => (
            <div key={`${issue.path}-${issue.message}`} className="flex gap-2">
              <span className="font-mono text-red-600 dark:text-red-400">{issue.path || '(root)'}</span>
              <span className="text-ui-fg-muted">{issue.message}</span>
            </div>
          ))}
          {payload !== undefined && (
            <pre className="bg-ui-raised text-ui-fg-muted mt-1 overflow-x-auto rounded p-2 text-[11px]">
              {JSON.stringify(payload, null, 2)}
            </pre>
          )}
        </div>
      </ContainerCollapsable.Content>
    </ContainerCollapsable>
  );
};

export default LogNetwork;
