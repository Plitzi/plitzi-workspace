import { useCallback } from 'react';

import Notice from '@pmodules/App/components/Notice';

import useElementIssues from '../../hooks/useElementIssues';
import useShowSpaceIssues from '../../hooks/useShowSpaceIssues';
import CodeText from '../SpaceIssues/components/CodeText';
import { byCode, titleOfCode } from '../SpaceIssues/helpers';

import type { TSpaceIssue } from '@plitzi/sdk-shared/network';
import type { NoticeTone } from '@pmodules/App/components/Notice';

export type ElementIssuesProps = { elementId: string };

const listed = (issues: TSpaceIssue[], tone: NoticeTone) => byCode(issues).map(group => ({ ...group, tone }));

/**
 * Why the element selected does not work, said on it: a section left empty by a setting looks like one with nothing in
 * it, and nobody goes looking in a list for the reason. What stops a publish first, each problem once, in plain words
 * where it has them.
 */
const ElementIssues = ({ elementId }: ElementIssuesProps) => {
  const { errors, warnings, space } = useElementIssues(elementId);
  const showSpaceIssues = useShowSpaceIssues();

  const handleOpen = useCallback(() => {
    if (space) {
      void showSpaceIssues(space);
    }
  }, [showSpaceIssues, space]);

  const groups = [...listed(errors, 'danger'), ...listed(warnings, 'caution')];
  if (groups.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-2 px-3" aria-label="To check in this element">
      {groups.map(({ code, plain, items, tone }) => (
        <Notice key={code} tone={tone}>
          <span className="block font-semibold">{plain?.title ?? titleOfCode(code)}</span>
          <span className="block">{plain ? plain.text : <CodeText text={items[0].message} />}</span>
        </Notice>
      ))}
      <button
        type="button"
        className="text-primary-text w-fit cursor-pointer text-[11px] font-medium hover:underline"
        onClick={handleOpen}
      >
        Open the space check
      </button>
    </section>
  );
};

export default ElementIssues;
