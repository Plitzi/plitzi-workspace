import type { Operation } from '../operations';
import type { Schema } from '@plitzi/sdk-shared';

/**
 * The page a batch changes, the first of several: what a look at the batch is of when nobody says which. The home was
 * shown instead, whatever the batch wrote. None for one that writes no page it keeps — a class, a layout, a setting.
 */
export const pageOfBatch = (schema: Schema, operations: Operation[]): string | undefined => {
  const pages = new Set(schema.pages);
  for (const op of operations) {
    if (op.type === 'upsertPage') {
      pages.add(op.ref);
    } else if (op.type === 'deletePage') {
      pages.delete(op.ref);
    }
  }

  return operations
    .map(op => (op.type === 'upsertPage' ? op.ref : 'pageRef' in op ? op.pageRef : undefined))
    .find(ref => ref !== undefined && pages.has(ref));
};
