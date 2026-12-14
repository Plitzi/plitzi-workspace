import { useCallback, useState } from 'react';

import { sketchBlock, sketchPageTemplate } from '@plitzi/sdk-authoring';

import { readBlockCode } from '../helpers/blockCode';
import { blockOnPage, keptOnPage, templateIntoPage, templatePage } from '../helpers/blocks';
import { drawnAs } from '../helpers/fidelity';
import { newSketchNodeId } from '../helpers/ids';

import type { LibraryDragKind } from '../helpers/library';
import type { SketchSelection } from '../helpers/selection';
import type { SketchPageTemplate, SketchSpace } from '@plitzi/sdk-authoring';
import type { SketchFidelity, Sketch, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type UseSketchLibrary = {
  open: boolean;
  toggle: () => void;
  close: () => void;
  /** A block or a page template chosen in the library: put on the page in hand, or made a page. */
  pick: (kind: LibraryDragKind, id: string) => void;
  /** …or dropped where it goes: a block on the page under it, at that height; a page there. */
  drop: (kind: LibraryDragKind, id: string, at: { x: number; y: number }) => void;
  /** An empty page filled from a template. */
  fill: (pageId: string, templateId: string) => void;
  /** A block's code kept on the sketch — or why it cannot be. */
  paste: (code: string) => string | undefined;
  /** A kept block let go of. */
  deleteKept: (id: string) => void;
};

export type SketchLibraryOptions = {
  sketch: Sketch | undefined;
  /** How the pages it makes are drawn: the person's choice, in the library. */
  newPagesAs: SketchFidelity;
  pages: Record<string, SketchPage>;
  ordered: readonly SketchPage[];
  /** The page selected, if one is. */
  page: SketchPage | undefined;
  space: Pick<SketchSpace, 'colors'>;
  change: (operations: SketchOperation[]) => readonly { message: string }[];
  setSelection: (selection: SketchSelection) => void;
  centerOn: (x: number, y: number) => void;
  /** The middle of the view, on the sketch. */
  middle: () => { x: number; y: number };
};

const contains = (page: SketchPage, at: { x: number; y: number }): boolean =>
  at.x >= page.x && at.x <= page.x + page.width && at.y >= page.y && at.y <= page.y + page.height;

/** The page in view: the one the view's middle is on, else the nearest to it. */
const pageInView = (ordered: readonly SketchPage[], at: { x: number; y: number }): SketchPage | undefined =>
  ordered.find(page => contains(page, at)) ??
  [...ordered].sort(
    (a, b) =>
      Math.hypot(a.x + a.width / 2 - at.x, a.y + a.height / 2 - at.y) -
      Math.hypot(b.x + b.width / 2 - at.x, b.y + b.height / 2 - at.y)
  )[0];

/**
 * The library at work: open and closed (+), and what it puts on the sketch — a block on the page selected or in view
 * (or on a page of its own when there is none), a page from a template clear of the rest, either where it is dropped —
 * each selected and brought into view, one change ⌘Z undoes.
 */
const useSketchLibrary = ({
  sketch,
  pages,
  ordered,
  page,
  space,
  change,
  setSelection,
  centerOn,
  middle,
  newPagesAs
}: SketchLibraryOptions): UseSketchLibrary => {
  const [open, setOpen] = useState(false);

  const toggle = useCallback(() => setOpen(current => !current), []);

  const close = useCallback(() => setOpen(false), []);

  const newPage = useCallback(
    (template: SketchPageTemplate, at?: { x: number; y: number }) => {
      if (!sketch) {
        return;
      }

      const made = templatePage(template, { sketch, pages }, space, at ? { at } : {});
      if (change(drawnAs(made.operations, newPagesAs)).length === 0) {
        setSelection({ kind: 'page', pageId: made.id, nodeIds: [] });
        const addPage = made.operations[0];
        if (addPage.op === 'addPage' && addPage.x !== undefined && addPage.y !== undefined) {
          centerOn(addPage.x + (addPage.width ?? 1440) / 2, addPage.y + Math.min(addPage.height ?? 900, 900) / 2);
        }
      }
    },
    [centerOn, change, newPagesAs, pages, setSelection, sketch, space]
  );

  const putBlock = useCallback(
    (blockId: string, target: SketchPage | undefined, y?: number, at?: { x: number; y: number }) => {
      const block = sketchBlock(blockId);
      if (!block) {
        return;
      }

      if (!target) {
        newPage({ id: block.id, title: block.title, what: block.what, blocks: [block.id] }, at);

        return;
      }

      const put = blockOnPage(target, block, space, y);
      if (change(put.operations).length === 0) {
        setSelection({ kind: 'page', pageId: target.id, nodeIds: [put.id] });
        const added = put.operations.find(operation => operation.op === 'add');
        const top = added?.op === 'add' ? (added.node.box?.y ?? 0) : 0;
        centerOn(target.x + target.width / 2, target.y + top + 200);
      }
    },
    [centerOn, change, newPage, setSelection, space]
  );

  const putKept = useCallback(
    (blockId: string, target: SketchPage | undefined, at?: { x: number; y: number }) => {
      const block = sketch?.blocks?.find(each => each.id === blockId);
      if (!block || !target) {
        return;
      }

      const put = keptOnPage(target, block, at);
      if (change(put.operations).length === 0) {
        setSelection({ kind: 'page', pageId: target.id, nodeIds: put.ids });
      }
    },
    [change, setSelection, sketch?.blocks]
  );

  const pick = useCallback(
    (kind: LibraryDragKind, id: string) => {
      if (kind === 'kept') {
        putKept(id, page ?? pageInView(ordered, middle()));

        return;
      }

      if (kind === 'template') {
        const template = sketchPageTemplate(id);
        if (template) {
          newPage(template);
        }

        return;
      }

      putBlock(id, page ?? pageInView(ordered, middle()));
    },
    [middle, newPage, ordered, page, putBlock, putKept]
  );

  const drop = useCallback(
    (kind: LibraryDragKind, id: string, at: { x: number; y: number }) => {
      if (kind === 'kept') {
        const target = ordered.find(each => contains(each, at));
        putKept(id, target, target ? { x: at.x - target.x, y: at.y - target.y } : undefined);

        return;
      }

      if (kind === 'template') {
        const template = sketchPageTemplate(id);
        if (template) {
          newPage(template, at);
        }

        return;
      }

      const target = ordered.find(each => contains(each, at));
      putBlock(id, target, target ? at.y - target.y : undefined, at);
    },
    [newPage, ordered, putBlock, putKept]
  );

  const fill = useCallback(
    (pageId: string, templateId: string) => {
      const template = sketchPageTemplate(templateId);
      const target = Object.hasOwn(pages, pageId) ? pages[pageId] : undefined;
      if (template && target) {
        change(templateIntoPage(target, template, space));
      }
    },
    [change, pages, space]
  );

  const paste = useCallback(
    (code: string): string | undefined => {
      const read = readBlockCode(code);
      if (!read.ok) {
        return read.reason;
      }

      const refused = change([{ op: 'pasteBlock', id: newSketchNodeId('block'), name: read.name, nodes: read.nodes }]);

      return refused.length > 0 ? refused.map(problem => problem.message).join('; ') : undefined;
    },
    [change]
  );

  const deleteKept = useCallback((id: string) => change([{ op: 'deleteBlock', id }]), [change]);

  return { open, toggle, close, pick, drop, fill, paste, deleteKept };
};

export default useSketchLibrary;
