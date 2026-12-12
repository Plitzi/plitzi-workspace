import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback } from 'react';

import { COMMENT_DELETE_AFTER_DAYS } from '@plitzi/sdk-shared/comments';

import CommentsContext from '../../CommentsContext';
import { PINS_MODES, PINS_QUIET } from '../../helpers';
import ReviewLinks from '../ReviewLinks';
import TidyUp from '../TidyUp';

/**
 * How the comments show and are kept, folded behind the panel's ⋯: the pins on the canvas, the space's clean-up, and
 * the links that ask a client to look — what is set once, apart from the threads read every day.
 */
const CommentSettings = () => {
  const { pinsMode, setPinsMode, pinsQuiet, setPinsQuiet, canModerate, writable, settings, setDeleteAfter } =
    use(CommentsContext);

  const handlePins = useCallback(
    (value: string) => setPinsMode(PINS_MODES.find(mode => mode.value === value)?.value ?? 'all'),
    [setPinsMode]
  );

  const handleQuiet = useCallback(
    (value: string) => setPinsQuiet(PINS_QUIET.find(quiet => quiet.value === value)?.value ?? 'twoWeeks'),
    [setPinsQuiet]
  );

  const handleDeleteAfter = useCallback(
    (value: string) => {
      const days = COMMENT_DELETE_AFTER_DAYS.find(each => String(each) === value);
      if (days) {
        void setDeleteAfter(days);
      }
    },
    [setDeleteAfter]
  );

  return (
    <div className="bg-ui-raised border-ui-line flex flex-col gap-2 border-b p-2">
      <span className="flex items-end gap-2">
        <Select size="xs" label="Pins on the canvas" value={pinsMode} onChange={handlePins} className="min-w-0 grow">
          {PINS_MODES.map(mode => (
            <option key={mode.value} value={mode.value}>
              {mode.label}
            </option>
          ))}
        </Select>
        <Select
          size="xs"
          label="Hide when untouched for"
          value={pinsQuiet}
          disabled={pinsMode === 'off'}
          onChange={handleQuiet}
          className="min-w-0 grow"
        >
          {PINS_QUIET.map(quiet => (
            <option key={quiet.value} value={quiet.value}>
              {quiet.label}
            </option>
          ))}
        </Select>
      </span>
      {writable && canModerate && (
        <Select
          size="xs"
          label="Delete done threads after"
          title="Resolved threads, and guests’ the team never approved, untouched this long — for everyone on the space"
          value={String(settings.deleteAfterDays)}
          onChange={handleDeleteAfter}
        >
          {COMMENT_DELETE_AFTER_DAYS.map(days => (
            <option key={days} value={String(days)}>
              {days === 30 ? '1 month' : `${String(days / 7)} ${days === 7 ? 'week' : 'weeks'}`}
            </option>
          ))}
        </Select>
      )}
      {writable && <TidyUp />}
      <ReviewLinks />
    </div>
  );
};

export default CommentSettings;
