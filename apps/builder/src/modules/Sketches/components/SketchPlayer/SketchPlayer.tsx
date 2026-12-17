import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { placeNodes } from '@plitzi/sdk-shared/sketch';

import PlayHotspot from './components/PlayHotspot';
import { displayModeOf } from '../../helpers/convert';
import { isTyping } from '../../helpers/keys';
import { layerLabelOf } from '../../helpers/layers';
import { pageBeside, PLAY_SCROLL_STEP, playKeyOf } from '../../helpers/player';
import usePageSchema from '../../hooks/usePageSchema';
import PageCanvas from '../SketchSurface/components/PageCanvas';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchPlayerProps = {
  pages: Record<string, SketchPage>;
  /** The sketch's pages in its order: what ← and → and the page list go through. */
  order: readonly string[];
  startPageId: string;
  pictureUrls: Record<string, string>;
  customCss: string;
  /** The page the flow reached: the sketch is shown there again. */
  onClose: (pageId: string) => void;
};

/**
 * A flow played: one page alone, as a visitor would see it; pressing what leads somewhere goes to its page, Back goes
 * back, and Escape returns to the sketch at the page reached. Any page is a step away too — the one before or after in
 * the sketch's order (its buttons, or ← and →) or any from the list — and ↑ ↓ scroll the one shown. Nothing on the
 * page runs: only the sketch's links.
 */
const SketchPlayer = ({ pages, order, startPageId, pictureUrls, customCss, onClose }: SketchPlayerProps) => {
  const [trail, setTrail] = useState<string[]>([startPageId]);
  const pageId = trail[trail.length - 1];
  const page = Object.hasOwn(pages, pageId) ? pages[pageId] : pages[startPageId];
  const schema = usePageSchema(page, pictureUrls);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const placed = useMemo(() => placeNodes(page), [page]);
  const links = useMemo(
    () =>
      Object.values(page.nodes).flatMap(node =>
        node.type === 'object' && node.linkTo && Object.hasOwn(pages, node.linkTo) && !node.hidden
          ? [{ id: node.id, to: node.linkTo, label: `${layerLabelOf(node)}, goes to ${pages[node.linkTo].title}` }]
          : []
      ),
    [page.nodes, pages]
  );

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) {
      return undefined;
    }

    // The stage keeps its scrollbar's room (`scrollbar-gutter: stable`): its width the same with the bar as without, the
    // scale never undoes the bar it brought — fitted to the width the bar left, a page as tall as the stage lost its bar,
    // grew again and brought it back, an update for every turn until React stopped it.
    const fit = () => setScale(Math.min(1, (element.clientWidth - 48) / page.width));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);

    return () => observer.disconnect();
  }, [page.width]);

  const handleGo = useCallback(
    (to: string) => setTrail(previous => (previous[previous.length - 1] === to ? previous : [...previous, to])),
    []
  );
  const before = pageBeside(order, page.id, -1);
  const after = pageBeside(order, page.id, 1);
  const position = order.indexOf(page.id);

  // Another page starts at its top, as a page opened does.
  useEffect(() => {
    stage.current?.scrollTo({ top: 0 });
  }, [page.id]);

  const handleBefore = useCallback(() => {
    if (before) {
      handleGo(before);
    }
  }, [before, handleGo]);

  const handleAfter = useCallback(() => {
    if (after) {
      handleGo(after);
    }
  }, [after, handleGo]);

  const handlePick = useCallback(
    (to: string) => {
      if (Object.hasOwn(pages, to)) {
        handleGo(to);
      }
    },
    [handleGo, pages]
  );

  const handleBack = useCallback(
    () => setTrail(previous => (previous.length > 1 ? previous.slice(0, -1) : previous)),
    []
  );

  const handleClose = useCallback(() => onClose(page.id), [onClose, page.id]);

  // Heard before the sketch's own keys (capture): playing, an arrow never moves what is selected on the sketch behind.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose(page.id);

        return;
      }

      const key = playKeyOf(e.key);
      if (!key || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      if ('scroll' in key) {
        stage.current?.scrollBy({ top: key.scroll * PLAY_SCROLL_STEP, behavior: e.repeat ? 'auto' : 'smooth' });

        return;
      }

      const to = pageBeside(order, page.id, key.go);
      if (to) {
        handleGo(to);
      }
    };
    window.addEventListener('keydown', handleKey, true);

    return () => window.removeEventListener('keydown', handleKey, true);
  }, [handleGo, onClose, order, page.id]);

  return (
    <div
      role="dialog"
      aria-label={`Playing ${page.title}`}
      className="bg-ui-backdrop absolute inset-0 z-20 flex flex-col"
    >
      <div className="border-ui-line bg-ui-panel flex items-center gap-2 border-b px-3 py-2">
        <Button size="xs" intent="secondary" disabled={trail.length < 2} onClick={handleBack}>
          Back
        </Button>
        <div className="flex min-w-0 grow items-center gap-1">
          <Button size="xs" intent="secondary" aria-label="The page before" disabled={!before} onClick={handleBefore}>
            <Button.Icon icon="fa-solid fa-chevron-left" />
          </Button>
          <div className="w-56 min-w-0">
            <Select size="xs" aria-label="Page" value={page.id} onChange={handlePick}>
              {order.map(id => (
                <option key={id} value={id}>
                  {pages[id].title}
                </option>
              ))}
            </Select>
          </div>
          <Button size="xs" intent="secondary" aria-label="The page after" disabled={!after} onClick={handleAfter}>
            <Button.Icon icon="fa-solid fa-chevron-right" />
          </Button>
          {position !== -1 && (
            <span className="text-ui-fg-subtle shrink-0 text-xs tabular-nums">{`${String(position + 1)} of ${String(order.length)}`}</span>
          )}
        </div>
        <span className="text-ui-fg-subtle hidden text-xs xl:inline">
          Press what leads somewhere · ← → pages · ↑ ↓ scroll · Esc returns to the sketch
        </span>
        <Button size="xs" intent="secondary" onClick={handleClose}>
          Close
        </Button>
      </div>
      <div
        ref={stage}
        role="region"
        aria-label="The page played"
        className="min-h-0 grow [scrollbar-gutter:stable] overflow-auto p-6"
      >
        <div className="relative mx-auto origin-top" style={{ width: page.width * scale, height: page.height * scale }}>
          {/* A page of its own each: the canvas holds one page's document, and another put in it looks for the first. */}
          <div
            key={page.id}
            className="absolute top-0 left-0 origin-top-left"
            style={{ transform: `scale(${String(scale)})` }}
          >
            <PageCanvas
              schema={schema}
              width={page.width}
              height={page.height}
              customCss={customCss}
              displayMode={displayModeOf(page.breakpoint)}
            />
            <div className="absolute inset-0">
              {links.map(link => (
                <PlayHotspot key={link.id} box={placed[link.id]} label={link.label} to={link.to} onGo={handleGo} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SketchPlayer;
