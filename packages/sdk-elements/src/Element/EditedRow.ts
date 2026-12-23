import { createContext } from 'react';

/**
 * The row the builder edits a list through, as what is drawn in it sees it: `none` outside any, `row` in one with data
 * — its copies included — and `placeholder` in the row a list with none draws, where every value is still to come.
 *
 * Only outside every row does a list with none draw one: a component that lists itself (a comment and its replies) has
 * none at its last level, and drew them for ever.
 */
export const EditedRowContext = createContext<'none' | 'row' | 'placeholder'>('none');
