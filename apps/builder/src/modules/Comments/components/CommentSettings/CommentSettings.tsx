import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback } from 'react';

import { COMMENT_DELETE_AFTER_DAYS } from '@plitzi/sdk-shared/comments';

import CommentsContext from '../../CommentsContext';
import { PINS_MODES, PINS_QUIET } from '../../helpers';

/**
 * How the comments show and are kept, in two groups that say whom they change: the pins on the reader's own canvas,
 * and — for who may moderate — how long the space keeps threads done with.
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
    <div className="flex flex-col gap-4 p-3">
      <section className="flex flex-col gap-3" aria-label="On your canvas">
        <h4 className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">
          On your canvas · only you
        </h4>
        <div className="flex flex-col gap-1">
          <Select size="xs" label="Pins on the canvas" value={pinsMode} onChange={handlePins}>
            {PINS_MODES.map(mode => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </Select>
          <span className="text-ui-fg-subtle text-[11px]">
            Choose which threads have a pin on their element. Addressed and resolved threads are only listed here.
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <Select
            size="xs"
            label="Hide when untouched for"
            value={pinsQuiet}
            disabled={pinsMode === 'off'}
            onChange={handleQuiet}
          >
            {PINS_QUIET.map(quiet => (
              <option key={quiet.value} value={quiet.value}>
                {quiet.label}
              </option>
            ))}
          </Select>
          <span className="text-ui-fg-subtle text-[11px]">
            Threads with no new messages for this long are hidden from the canvas. They stay in Threads.
          </span>
        </div>
      </section>
      {writable && canModerate && (
        <section className="border-ui-line flex flex-col gap-3 border-t pt-4" aria-label="For everyone on the space">
          <h4 className="text-ui-fg-subtle text-[11px] font-semibold tracking-wide uppercase">
            For everyone on the space
          </h4>
          <div className="flex flex-col gap-1">
            <Select
              size="xs"
              label="Delete done threads after"
              value={String(settings.deleteAfterDays)}
              onChange={handleDeleteAfter}
            >
              {COMMENT_DELETE_AFTER_DAYS.map(days => (
                <option key={days} value={String(days)}>
                  {days === 30 ? '1 month' : `${String(days / 7)} ${days === 7 ? 'week' : 'weeks'}`}
                </option>
              ))}
            </Select>
            <span className="text-ui-fg-subtle text-[11px]">
              Resolved threads, and guest threads the team never approved, are deleted after this long without changes.
            </span>
          </div>
        </section>
      )}
    </div>
  );
};

export default CommentSettings;
