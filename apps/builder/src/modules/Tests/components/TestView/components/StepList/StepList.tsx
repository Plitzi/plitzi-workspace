import { Fragment } from 'react';

import { momentsOf } from '../../../../helpers';
import StepEditor from '../../../StepEditor';
import StudioStep from '../../../StudioStep';

import type { PlacedStep } from '../../../../helpers';
import type { PagePicture } from '../../../../studio/pagePicture';
import type { StepPlay } from '../../../../studio/TestStudioContext';
import type { E2eStep } from '@plitzi/sdk-shared';

export type StepListProps = {
  steps: readonly E2eStep[];
  plays: readonly (StepPlay | undefined)[];
  /** The page as it was at each step, and the one being looked at. */
  pictures: readonly (PagePicture | undefined)[];
  looking?: number;
  onLook: (index: number | undefined) => void;
  /** What is wrong with each step as written, by its place. */
  problems?: ReadonlyMap<number, string[]>;
  /** The step being changed by hand, if one is. */
  editing?: number;
  locked: boolean;
  nameOf: (target: string) => string;
  elements: { value: string; label: string }[];
  onPoint: (step: E2eStep | undefined) => void;
  onPlayTo: (index: number) => void;
  onEdit: (index: number | undefined) => void;
  onMove: (index: number, by: number) => void;
  onRemove: (index: number) => void;
  onDone: (index: number, step: E2eStep) => void;
};

/** A test read down the column: each thing done, and under it, set in, what must be true once it is. */
const StepList = ({
  steps,
  plays,
  pictures,
  looking,
  onLook,
  problems,
  editing,
  locked,
  nameOf,
  elements,
  onPoint,
  onPlayTo,
  onEdit,
  onMove,
  onRemove,
  onDone
}: StepListProps) => {
  const row = ({ step, index }: PlacedStep) =>
    editing === index && !locked ? (
      <StepEditor
        key={index}
        index={index}
        step={step}
        elements={elements}
        elementId={elements[0]?.value ?? ''}
        onDone={onDone}
        onRemove={onRemove}
      />
    ) : (
      <StudioStep
        key={index}
        index={index}
        count={steps.length}
        step={step}
        play={plays[index]}
        picture={pictures[index]}
        looked={looking === index}
        onLook={onLook}
        problems={problems?.get(index)}
        nameOf={nameOf}
        locked={locked}
        onPoint={onPoint}
        onPlayTo={onPlayTo}
        onEdit={onEdit}
        onMove={onMove}
        onRemove={onRemove}
      />
    );

  return (
    <ol aria-label="Steps" className="flex flex-col gap-1.5">
      {momentsOf(steps).map(({ action, checks }) => (
        <Fragment key={action?.index ?? 'opens'}>
          {action && row(action)}
          {!action && <li className="text-ui-fg-subtle px-2 text-xs font-medium">When the page opens</li>}
          {checks.length > 0 && (
            <li>
              <ol className="ml-4 flex flex-col gap-1.5 border-l-2 border-emerald-500/40 pl-2">{checks.map(row)}</ol>
            </li>
          )}
        </Fragment>
      ))}
    </ol>
  );
};

export default StepList;
