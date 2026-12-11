import { isRecord } from '../helpers/isRecord';

/**
 * Two versions of a page side by side in the builder: each drawn by the server in a frame of its own, opened with
 * `?plitzi-compare=1`, the builder telling it which elements changed and keeping the two scrolled together — by
 * messages between the frame and the builder, never by anything in the address.
 */

export const COMPARE_PARAM = 'plitzi-compare';

/** Whether a page was opened to be compared: only a frame's, the page never shows anything else for it. */
export const isCompareMode = (search: string): boolean => new URLSearchParams(search).get(COMPARE_PARAM) === '1';

/** What the builder says to a compared page: the elements to outline, and where to scroll to. */
export type CompareCommand =
  { type: 'plitzi-compare:highlight'; elementIds: string[] } | { type: 'plitzi-compare:scroll'; x: number; y: number };

/** What a compared page says to the builder: that it can be told, and where it was scrolled to. */
export type CompareReport =
  { type: 'plitzi-compare:ready' } | { type: 'plitzi-compare:scrolled'; x: number; y: number };

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

export const isCompareCommand = (value: unknown): value is CompareCommand =>
  isRecord(value) &&
  ((value.type === 'plitzi-compare:highlight' &&
    Array.isArray(value.elementIds) &&
    value.elementIds.every(id => typeof id === 'string')) ||
    (value.type === 'plitzi-compare:scroll' && isNumber(value.x) && isNumber(value.y)));

export const isCompareReport = (value: unknown): value is CompareReport =>
  isRecord(value) &&
  (value.type === 'plitzi-compare:ready' ||
    (value.type === 'plitzi-compare:scrolled' && isNumber(value.x) && isNumber(value.y)));
