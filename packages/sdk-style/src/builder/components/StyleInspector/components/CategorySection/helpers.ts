import { WHOLE_ROW } from '../CategoryRows';

/**
 * How much of a line a row needs: `one` value takes a column as soon as there are two; `two` fields, or words to choose
 * from, once a column holds both; `many` choices the same, and their label goes on top for longer; a long text takes the
 * `line`, and so do the four `sides`, one beside the other once they fit.
 */
export type RowRoom = 'one' | 'two' | 'many' | 'line' | 'sides';

const BESIDE = '@min-[13rem]:grid @min-[13rem]:grid-cols-[5.5rem_minmax(0,1fr)]';
const BESIDE_LATER = '@min-[17rem]:grid @min-[17rem]:grid-cols-[5.5rem_minmax(0,1fr)]';
const COLUMN_LATER = `${WHOLE_ROW} @min-[35rem]:col-span-1`;

export const ROOM_CLASS: Record<RowRoom, string> = {
  one: BESIDE,
  two: `${BESIDE} ${COLUMN_LATER}`,
  many: `${BESIDE_LATER} ${COLUMN_LATER}`,
  line: `${BESIDE} ${WHOLE_ROW}`,
  sides: `${BESIDE_LATER} ${WHOLE_ROW}`
};
