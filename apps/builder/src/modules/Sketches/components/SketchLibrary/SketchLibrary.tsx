import Button from '@plitzi/plitzi-ui/Button';
import Input from '@plitzi/plitzi-ui/Input';
import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  SKETCH_BLOCKS,
  SKETCH_BLOCK_SECTIONS,
  SKETCH_PAGE_TEMPLATES,
  buildSketchBlock,
  sketchBlock
} from '@plitzi/sdk-authoring';
import { copyText } from '@plitzi/sdk-shared/helpers';
import ViewTabs from '@pmodules/App/components/ViewTabs';

import BlockPreview from './components/BlockPreview';
import KeptActions from './components/KeptActions';
import LibraryTile from './components/LibraryTile';
import { blockCode } from '../../helpers/blockCode';
import { keptPreview, stackedPreview } from '../../helpers/blockPreview';
import { FIDELITY_TABS } from '../../helpers/fidelity';
import { keepFavourites, libraryMatches, readFavourites } from '../../helpers/library';

import type { LibraryDragKind } from '../../helpers/library';
import type { SketchSpace } from '@plitzi/sdk-authoring';
import type { SketchBlock, SketchFidelity } from '@plitzi/sdk-shared/sketch';
import type { FormEvent } from 'react';

export type SketchLibraryProps = {
  space: Pick<SketchSpace, 'colors'>;
  /** The blocks kept on this sketch. */
  kept: readonly SketchBlock[];
  /** A block, a kept block or a page template chosen: put on the page in view, or made a page. */
  onPick: (kind: LibraryDragKind, id: string) => void;
  /** A block's code pasted: kept on this sketch — or why it cannot be. */
  onPaste: (code: string) => string | undefined;
  onDeleteKept: (id: string) => void;
  onClose: () => void;
  /** How the pages it makes are drawn — a design, or a draft to start from — and the person choosing it. */
  newPagesAs: SketchFidelity;
  onNewPagesAs: (fidelity: SketchFidelity) => void;
};

/** How wide the previews are drawn: a desktop page's. */
const PREVIEW_WIDTH = 1440;

/**
 * Everything a sketch is quickly made of, as Pizarra's library holds its elements: whole pages to start from, the
 * blocks kept on this sketch (and pasted from another's code), and blocks — a top bar, a hero, pricing, a form… —
 * each drawn small in the space's own colours, searched as it is typed, starred to come first, put down with a click
 * or dragged where it goes.
 */
const SketchLibrary = ({
  space,
  kept,
  onPick,
  onPaste,
  onDeleteKept,
  onClose,
  newPagesAs,
  onNewPagesAs
}: SketchLibraryProps) => {
  const [query, setQuery] = useState('');
  const [code, setCode] = useState('');
  const [said, setSaid] = useState<string>();
  const [favourites, setFavourites] = useState(readFavourites);
  const built = useMemo(
    () => new Map(SKETCH_BLOCKS.map(block => [block.id, buildSketchBlock(block, PREVIEW_WIDTH, space)])),
    [space]
  );
  const blockPreviews = useMemo(
    () => new Map([...built.entries()].map(([id, layer]) => [id, stackedPreview([layer], space.colors)])),
    [built, space.colors]
  );
  const templatePreviews = useMemo(
    () =>
      new Map(
        SKETCH_PAGE_TEMPLATES.map(template => [
          template.id,
          stackedPreview(
            template.blocks.flatMap(id => built.get(id) ?? []),
            space.colors
          )
        ])
      ),
    [built, space.colors]
  );
  const keptShown = useMemo(
    // The latest kept first.
    () => [...kept].reverse().filter(block => libraryMatches(query, block.name, 'kept')),
    [kept, query]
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

  // Escape closes it, as it closes a menu.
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

  const handlePaste = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      const refused = onPaste(code);
      setSaid(refused ?? 'Kept: it is the first of this sketch’s blocks above.');
      if (refused === undefined) {
        setCode('');
      }
    },
    [code, onPaste]
  );

  const handleCopyKept = useCallback(
    (id: string) => {
      const block = kept.find(each => each.id === id);
      if (!block) {
        return;
      }

      void copyText(blockCode(block)).then(done =>
        setSaid(
          done
            ? `The code of “${block.name}” is copied: paste it in another sketch's library.`
            : 'The browser did not let the code be copied: allow the clipboard and try again.'
        )
      );
    },
    [kept]
  );

  const tileOf = (id: string) => {
    const block = sketchBlock(id);
    const preview = blockPreviews.get(id);

    return (
      block &&
      preview && (
        <LibraryTile
          key={id}
          kind="block"
          id={id}
          title={block.title}
          what={block.what}
          preview={<BlockPreview {...preview} />}
          starred={favourites.includes(id)}
          onStar={handleStar}
          onPick={onPick}
        />
      )
    );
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
      <div className="flex flex-col gap-1 px-3">
        <span className="text-ui-fg-subtle text-xs">New pages drawn as</span>
        <ViewTabs
          label="New pages drawn as"
          size="xs"
          tabs={FIDELITY_TABS}
          selected={newPagesAs}
          onSelect={onNewPagesAs}
        />
      </div>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-2 pb-3">
        <section aria-label="Kept on this sketch" className="flex flex-col gap-1.5">
          <h4 className="text-ui-fg-subtle px-1.5 pb-1 text-[11px] font-semibold uppercase">Kept on this sketch</h4>
          {kept.length === 0 && (
            <p className="text-ui-fg-subtle px-1.5 text-xs">
              What you lay out every time: select it and “Keep as a block” in its inspector. It shows up here, for
              everyone on this sketch.
            </p>
          )}
          {keptShown.length > 0 && (
            <ul className="grid grid-cols-2 gap-1">
              {keptShown.map(block => (
                <LibraryTile
                  key={block.id}
                  kind="kept"
                  id={block.id}
                  title={block.name}
                  what={`${String(block.nodes.length)} layers and objects`}
                  preview={<BlockPreview {...keptPreview(block, space.colors)} />}
                  actions={
                    <KeptActions id={block.id} name={block.name} onCopyCode={handleCopyKept} onDelete={onDeleteKept} />
                  }
                  onPick={onPick}
                />
              ))}
            </ul>
          )}
          <form className="flex items-center gap-1 px-1.5" onSubmit={handlePaste}>
            <Input
              size="xs"
              className="grow"
              aria-label="A block's code"
              placeholder="Paste a block's code"
              value={code}
              onChange={setCode}
            />
            <Button size="xs" intent="secondary" type="submit" disabled={code.trim() === ''}>
              Add
            </Button>
          </form>
          {said && (
            <p className="text-ui-fg-subtle px-1.5 text-xs" aria-live="polite">
              {said}
            </p>
          )}
        </section>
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
              {templates.map(template => {
                const preview = templatePreviews.get(template.id);

                return (
                  preview && (
                    <LibraryTile
                      key={template.id}
                      kind="template"
                      id={template.id}
                      title={template.title}
                      what={template.what}
                      preview={<BlockPreview {...preview} />}
                      onPick={onPick}
                    />
                  )
                );
              })}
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
        {templates.length === 0 && blocks.length === 0 && keptShown.length === 0 && (
          <p className="text-ui-fg-subtle px-1.5 text-xs">{`Nothing called “${query}”.`}</p>
        )}
      </div>
    </aside>
  );
};

export default SketchLibrary;
