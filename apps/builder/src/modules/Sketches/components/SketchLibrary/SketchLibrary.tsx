import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  SKETCH_BLOCKS,
  SKETCH_BLOCK_SECTIONS,
  SKETCH_PAGE_TEMPLATES,
  buildSketchBlock,
  sketchBlock
} from '@plitzi/sdk-authoring';

import BlockPreview from './components/BlockPreview';
import LibraryTile from './components/LibraryTile';
import { keepFavourites, libraryMatches, readFavourites } from '../../helpers/library';

import type { LibraryDragKind } from '../../helpers/library';
import type { SketchSpace } from '@plitzi/sdk-authoring';

export type SketchLibraryProps = {
  space: Pick<SketchSpace, 'colors'>;
  /** A block or a page template chosen: put on the page in view, or made a page. */
  onPick: (kind: LibraryDragKind, id: string) => void;
  onClose: () => void;
};

/** How wide the previews are drawn: a desktop page's. */
const PREVIEW_WIDTH = 1440;

/**
 * Everything a sketch is quickly made of, as Pizarra's library holds its elements: whole pages to start from, and blocks
 * — a top bar, a hero, pricing, a form… — each drawn small in the space's own colours, searched as it is typed,
 * starred to come first, put down with a click or dragged where it goes.
 */
const SketchLibrary = ({ space, onPick, onClose }: SketchLibraryProps) => {
  const [query, setQuery] = useState('');
  const [favourites, setFavourites] = useState(readFavourites);
  const built = useMemo(
    () => new Map(SKETCH_BLOCKS.map(block => [block.id, buildSketchBlock(block, PREVIEW_WIDTH, space)])),
    [space]
  );
  const templates = useMemo(
    () => SKETCH_PAGE_TEMPLATES.filter(template => libraryMatches(query, template.title, template.what, 'page')),
    [query]
  );
  const blocks = useMemo(
    () => SKETCH_BLOCKS.filter(block => libraryMatches(query, block.title, block.what, block.section)),
    [query]
  );
  const starred = useMemo(
    () => favourites.flatMap(id => blocks.filter(block => block.id === id)),
    [blocks, favourites]
  );

  // Escape closes it, as it closes a menu; typing in its search is not the sketch's.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handleStar = useCallback((id: string) => {
    setFavourites(current => {
      const next = current.includes(id) ? current.filter(each => each !== id) : [...current, id];
      keepFavourites(next);

      return next;
    });
  }, []);

  const tileOf = (id: string) => {
    const block = sketchBlock(id);
    const layer = built.get(id);

    return block && layer ? (
      <LibraryTile
        key={id}
        kind="block"
        id={id}
        title={block.title}
        what={block.what}
        preview={<BlockPreview layers={[layer]} colors={space.colors} />}
        starred={favourites.includes(id)}
        onStar={handleStar}
        onPick={onPick}
      />
    ) : null;
  };

  return (
    <aside
      aria-label="Library"
      className="border-ui-line bg-ui-panel absolute top-16 left-16 z-30 flex max-h-[calc(100%-88px)] w-80 flex-col gap-2 rounded-lg border shadow-md"
    >
      <div className="flex items-center gap-2 px-3 pt-3">
        <h3 className="text-ui-fg grow text-sm font-semibold">Library</h3>
        <button
          type="button"
          aria-label="Close the library"
          title="Close (Esc)"
          className="text-ui-fg-muted hover:bg-ui-hover flex size-6 cursor-pointer items-center justify-center rounded"
          onClick={onClose}
        >
          <i className="fa-solid fa-xmark text-xs" aria-hidden />
        </button>
      </div>
      <div className="px-3">
        <Input
          size="xs"
          aria-label="Search the library"
          placeholder="Search — hero, pricing, form…"
          value={query}
          autoFocus
          onChange={setQuery}
        />
      </div>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-2 pb-3">
        {starred.length > 0 && (
          <section aria-label="Starred">
            <h4 className="text-ui-fg-subtle px-1.5 pb-1 text-[11px] font-semibold uppercase">Starred</h4>
            <ul className="grid grid-cols-2 gap-1">{starred.map(block => tileOf(block.id))}</ul>
          </section>
        )}
        {templates.length > 0 && (
          <section aria-label="Pages">
            <h4 className="text-ui-fg-subtle px-1.5 pb-1 text-[11px] font-semibold uppercase">Pages</h4>
            <ul className="grid grid-cols-2 gap-1">
              {templates.map(template => (
                <LibraryTile
                  key={template.id}
                  kind="template"
                  id={template.id}
                  title={template.title}
                  what={template.what}
                  preview={
                    <BlockPreview layers={template.blocks.flatMap(id => built.get(id) ?? [])} colors={space.colors} />
                  }
                  onPick={onPick}
                />
              ))}
            </ul>
          </section>
        )}
        {SKETCH_BLOCK_SECTIONS.map(section => {
          const inSection = blocks.filter(block => block.section === section);

          return (
            inSection.length > 0 && (
              <section key={section} aria-label={section}>
                <h4 className="text-ui-fg-subtle px-1.5 pb-1 text-[11px] font-semibold uppercase">{section}</h4>
                <ul className="grid grid-cols-2 gap-1">{inSection.map(block => tileOf(block.id))}</ul>
              </section>
            )
          );
        })}
        {templates.length === 0 && blocks.length === 0 && (
          <p className="text-ui-fg-subtle px-1.5 text-xs">{`Nothing called “${query}”.`}</p>
        )}
      </div>
    </aside>
  );
};

export default SketchLibrary;
