import Notice from '@pmodules/App/components/Notice';

import type { TCollaborationTool } from '@plitzi/sdk-shared/network';

export type PlanNoticeProps = {
  /** What the tool is, as the notice names it: "Comments", "Review links". */
  what: string;
  tool: TCollaborationTool;
  /** The workspace plan that gives it too. */
  workspacePlan: string;
};

/** A team tool the space's plans do not give: what stays (reading), and the plans that include it. */
const PlanNotice = ({ what, tool, workspacePlan }: PlanNoticeProps) => (
  <Notice tone="info" {...(tool.upgradeUrl ? { link: { label: 'See the plans', href: tool.upgradeUrl } } : {})}>
    {what} are included from the {tool.requires ?? 'next'} plan, or a {workspacePlan} workspace. You can still read what
    is here.
  </Notice>
);

export default PlanNotice;
