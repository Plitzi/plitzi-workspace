import { useMemo } from 'react';

import { placeNodes } from '@plitzi/sdk-shared/sketch';

import LabelRow from './components/LabelRow';

import type { SketchPeer } from '../../../../hooks/useSketchPresence';
import type { SketchNote, SketchPage, SketchReference } from '@plitzi/sdk-shared/sketch';

export type PeersLayerProps = {
  peers: readonly SketchPeer[];
  pages: Record<string, SketchPage>;
  notes: readonly SketchNote[];
  references: readonly SketchReference[];
  zoom: number;
};

type Outline = { key: string; x: number; y: number; width: number; height: number; color: string; dashed: boolean };

/** The names over the top left corner of what is selected: one row for everyone who has it selected. */
type Labels = {
  key: string;
  x: number;
  y: number;
  width: number;
  names: { key: string; name: string; color: string }[];
};

/**
 * The others in the sketch, over it: each pointer with their name in their colour, what each has selected outlined
 * and named at its top left corner (as the room there allows), what each is moving where it is now — an agent's own as it plays its writes (`useSketchAgentReplay`). Drawn on the sketch's own
 * coordinates, so it is where they see it at any zoom; a reader hears who is here from the toolbar, not from this.
 */
const PeersLayer = ({ peers, pages, notes, references, zoom }: PeersLayerProps) => {
  const outlines = useMemo(() => {
    const drawn: Outline[] = [];
    for (const peer of peers) {
      const viewPage =
        peer.view?.pageId && Object.hasOwn(pages, peer.view.pageId) ? pages[peer.view.pageId] : undefined;
      const selected = (key: string, box: { x: number; y: number; width: number; height: number }) =>
        drawn.push({ key: `${peer.instanceId}:sel:${key}`, ...box, color: peer.color, dashed: false });
      // A page selected itself — in hand with nothing on it selected — and several pages, notes and references.
      if (viewPage && peer.view?.nodeIds.length === 0) {
        selected(viewPage.id, viewPage);
      }

      for (const id of peer.view?.pageIds ?? []) {
        if (Object.hasOwn(pages, id)) {
          selected(id, pages[id]);
        }
      }

      for (const note of notes.filter(each => peer.view?.noteIds?.includes(each.id))) {
        selected(note.id, note);
      }

      for (const reference of references.filter(each => peer.view?.referenceIds?.includes(each.id))) {
        selected(reference.id, reference);
      }

      if (viewPage && peer.view) {
        const placed = placeNodes(viewPage);
        for (const id of peer.view.nodeIds) {
          const box = Object.hasOwn(placed, id) ? placed[id] : undefined;
          if (box) {
            drawn.push({
              key: `${peer.instanceId}:sel:${id}`,
              ...box,
              x: viewPage.x + box.x,
              y: viewPage.y + box.y,
              color: peer.color,
              dashed: false
            });
          }
        }
      }

      const movingPage =
        peer.moving && Object.hasOwn(pages, peer.moving.pageId) ? pages[peer.moving.pageId] : undefined;
      if (movingPage && peer.moving) {
        for (const [id, box] of Object.entries(peer.moving.boxes)) {
          drawn.push({
            key: `${peer.instanceId}:mov:${id}`,
            ...box,
            x: movingPage.x + box.x,
            y: movingPage.y + box.y,
            color: peer.color,
            dashed: true
          });
        }
      }
    }

    return drawn;
  }, [notes, pages, peers, references]);

  // What each has selected first, named: those who have the same thing selected share its corner.
  const labels = useMemo(() => {
    const byBox = new Map<string, Labels>();
    for (const peer of peers) {
      const first = outlines.find(outline => outline.key.startsWith(`${peer.instanceId}:sel:`));
      if (first) {
        const at = `${String(first.x)}:${String(first.y)}:${String(first.width)}`;
        const row = byBox.get(at) ?? { key: at, x: first.x, y: first.y, width: first.width, names: [] };
        row.names.push({ key: peer.instanceId, name: peer.name, color: peer.color });
        byBox.set(at, row);
      }
    }

    return [...byBox.values()];
  }, [outlines, peers]);

  return (
    <div aria-hidden className="pointer-events-none absolute top-0 left-0" style={{ zIndex: 5 }}>
      {outlines.map(outline => (
        <div
          key={outline.key}
          className="absolute"
          style={{
            left: outline.x,
            top: outline.y,
            width: outline.width,
            height: outline.height,
            outline: `${String(2 / zoom)}px ${outline.dashed ? 'dashed' : 'solid'} ${outline.color}`
          }}
        />
      ))}
      {labels.map(row => (
        <LabelRow key={row.key} row={row} zoom={zoom} />
      ))}
      {peers.flatMap(peer =>
        peer.pointer
          ? [
              <div
                key={`${peer.instanceId}:pointer`}
                className="absolute origin-top-left transition-transform duration-75"
                style={{
                  transform: `translate(${String(peer.pointer.x)}px, ${String(peer.pointer.y)}px) scale(${String(1 / zoom)})`
                }}
              >
                <svg width="18" height="18" viewBox="0 0 18 18" style={{ color: peer.color }}>
                  <path d="M1 1 L16 8 L9 10 L7 17 Z" fill="currentColor" stroke="white" strokeWidth="1.5" />
                </svg>
                <span
                  className="absolute top-4 left-3 rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-white"
                  style={{ background: peer.color }}
                >
                  {peer.name}
                </span>
              </div>
            ]
          : []
      )}
    </div>
  );
};

export default PeersLayer;
