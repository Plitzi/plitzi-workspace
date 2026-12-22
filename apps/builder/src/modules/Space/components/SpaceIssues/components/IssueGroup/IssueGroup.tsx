import { byCode, SEVERITY_ICON, SEVERITY_TEXT, titleOfCode } from '../../helpers';
import CodeGroup from '../CodeGroup';
import IssueFix from '../IssueFix';
import IssueItem from '../IssueItem';
import PlainIssue from '../PlainIssue';

import type { IssueSeverity } from '../../helpers';
import type { TSpaceIssue } from '@plitzi/sdk-shared/network';

export type IssueGroupProps = {
  issues: TSpaceIssue[];
  severity: IssueSeverity;
  onDismiss: () => void;
};

/** What has to be fixed, or what to check, a group per code: said once, then each place it was found. */
const IssueGroup = ({ issues, severity, onDismiss }: IssueGroupProps) => {
  const groups = byCode(issues);

  return (
    <ul className="flex flex-col gap-2">
      {groups.map(group => (
        <CodeGroup
          key={group.code}
          code={group.code}
          title={group.plain?.title ?? titleOfCode(group.code)}
          count={group.items.length}
          icon={SEVERITY_ICON[severity]}
          tone={SEVERITY_TEXT[severity]}
          defaultOpen={groups.length === 1}
        >
          {group.plain && (
            <PlainIssue
              code={group.code}
              text={group.plain.text}
              elementIds={[...new Set(group.items.flatMap(issue => issue.elementId ?? []))]}
              note={group.items.some(issue => issue.fixable) ? 'Can be fixed automatically' : undefined}
              messages={group.items.map(issue => issue.message)}
              fix={group.fix}
              onDismiss={onDismiss}
            />
          )}
          {!group.plain && (
            <>
              {group.fix && <IssueFix fix={group.fix} />}
              <ul className="flex flex-col">
                {group.items.map((issue, index) => (
                  <IssueItem key={`${issue.elementId ?? ''}:${String(index)}`} issue={issue} onDismiss={onDismiss} />
                ))}
              </ul>
            </>
          )}
        </CodeGroup>
      ))}
    </ul>
  );
};

export default IssueGroup;
