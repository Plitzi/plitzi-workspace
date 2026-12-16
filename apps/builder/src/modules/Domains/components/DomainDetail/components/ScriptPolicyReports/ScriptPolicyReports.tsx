import StatusBadge from '@pmodules/App/components/StatusBadge';

import type { SpaceScriptPolicyReport } from '@plitzi/sdk-shared';

export type ScriptPolicyReportsProps = {
  reports: SpaceScriptPolicyReport[];
};

/**
 * What the browsers refused, or would refuse, under the space's script policy in the last week — what its owner
 * decides from whether to enforce it. Each is said once with how often it was handed in, never one line a visit.
 */
const ScriptPolicyReports = ({ reports }: ScriptPolicyReportsProps) => (
  <div className="flex flex-col gap-2">
    <span className="text-ui-fg text-sm font-medium">Reported in the last week</span>
    {reports.length === 0 && (
      <span className="text-ui-fg-subtle text-xs">
        Nothing: no page of this address ran a script the policy would refuse.
      </span>
    )}
    {reports.length > 0 && (
      <ul aria-label="Reported in the last week" className="border-ui-line divide-ui-line divide-y rounded-lg border">
        {reports.map(report => (
          <li key={`${report.directive}|${report.blocked}|${report.source}`} className="flex flex-col gap-1 px-3 py-2">
            <span className="flex flex-wrap items-center gap-2">
              <code className="text-ui-fg min-w-0 text-xs break-all">{report.blocked}</code>
              <StatusBadge tone={report.disposition === 'enforce' ? 'danger' : 'caution'}>
                {report.disposition === 'enforce' ? 'Refused' : 'Would be refused'}
              </StatusBadge>
            </span>
            <span className="text-ui-fg-subtle text-[11px] break-all">
              {`${report.directive} · ${report.page}${report.source ? ` · ${report.source}` : ''} · ${String(report.times)} ${report.times === 1 ? 'time' : 'times'}`}
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default ScriptPolicyReports;
