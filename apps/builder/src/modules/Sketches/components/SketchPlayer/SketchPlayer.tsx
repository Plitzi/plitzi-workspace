import Button from '@plitzi/plitzi-ui/Button';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { placeNodes } from '@plitzi/sdk-shared/sketch';

import PlayHotspot from './components/PlayHotspot';
import { displayModeOf } from '../../helpers/convert';
import { layerLabelOf } from '../../helpers/layers';
import usePageSchema from '../../hooks/usePageSchema';
import PageCanvas from '../SketchSurface/components/PageCanvas';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchPlayerProps = {
  pages: Record<string, SketchPage>;
  startPageId: string;
  pictureUrls: Record<string, string>;
  customCss: string;
  /** The page the flow reached: the sketch is shown there again. */
  onClose: (pageId: string) => void;
};

/**
 * A flow played: one page alone, as a visitor would see it; pressing what leads somewhere goes to its page, Back goes
 * back, and Escape returns to the sketch at the page reached. Nothing on the page runs: only the sketch's links.
 */
const SketchPlayer = ({ pages, startPageId, pictureUrls, customCss, onClose }: SketchPlayerProps) => {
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

    const fit = () => setScale(Math.min(1, (element.clientWidth - 48) / page.width));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);

    return () => observer.disconnect();
  }, [page.width]);

  const handleGo = useCallback((to: string) => setTrail(previous => [...previous, to]), []);

  const handleBack = useCallback(
    () => setTrail(previous => (previous.length > 1 ? previous.slice(0, -1) : previous)),
    []
  );

  const handleClose = useCallback(() => onClose(page.id), [onClose, page.id]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose(page.id);
      }
    };
    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, page.id]);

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
        <span className="text-ui-fg grow truncate text-sm">{page.title}</span>
        <span className="text-ui-fg-subtle text-xs">Press what leads somewhere · Escape returns to the sketch</span>
        <Button size="xs" intent="secondary" onClick={handleClose}>
          Close
        </Button>
      </div>
      <div ref={stage} className="min-h-0 grow overflow-auto p-6">
        <div className="relative mx-auto origin-top" style={{ width: page.width * scale, height: page.height * scale }}>
          <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `scale(${String(scale)})` }}>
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
