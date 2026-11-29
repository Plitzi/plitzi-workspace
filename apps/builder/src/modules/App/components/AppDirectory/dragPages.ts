import type { DragEvent } from 'react';

/** What is dragged in the Pages panel: a page or a layout, or a folder — by id. */
export type DraggedPage = { kind: 'element' | 'folder'; id: string };

const TYPE = 'application/x-plitzi-pages';

export const startDrag = (e: DragEvent, dragged: DraggedPage): void => {
  e.dataTransfer.setData(TYPE, JSON.stringify(dragged));
  e.dataTransfer.effectAllowed = 'move';
};

/** Whether what is dragged over is the panel's own: anything else — a file, text — is not dropped here. */
export const isPagesDrag = (e: DragEvent): boolean => e.dataTransfer.types.includes(TYPE);

export const draggedOf = (e: DragEvent): DraggedPage | undefined => {
  try {
    const value: unknown = JSON.parse(e.dataTransfer.getData(TYPE));
    if (
      typeof value === 'object' &&
      value !== null &&
      'kind' in value &&
      'id' in value &&
      (value.kind === 'element' || value.kind === 'folder') &&
      typeof value.id === 'string'
    ) {
      return { kind: value.kind, id: value.id };
    }
  } catch {
    return undefined;
  }

  return undefined;
};
