import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import TreeCanvas from '@plitzi/plitzi-ui/TreeCanvas';
import { useCallback, useMemo, useState } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';

import MapActionNode from './components/MapActionNode';
import MapGroupHeading from './components/MapGroupHeading';
import MapLegend from './components/MapLegend';
import MapMissing from './components/MapMissing';
import MapResourceNode from './components/MapResourceNode';
import SitemapNode from './components/SitemapNode';
import SitemapToolbar from './components/SitemapToolbar';
import { FRAME_TONES, mapOf, PAGES_GROUP_ID } from './helpers/mapOf';
import schemaToSitemap from './helpers/schemaToSitemap';
import searchSitemap from './helpers/searchSitemap';
import { MAP_LAYERS } from './types';

import type { MapArrow, MapEntry, MapLayer, MapResourceEntry, SitemapEntry } from './types';
import type { TreeCanvasItem, TreeCanvasNodeState } from '@plitzi/plitzi-ui/TreeCanvas';
import type { SpaceMap as SpaceMapData } from '@plitzi/sdk-authoring';
import type { Element, PageFolder } from '@plitzi/sdk-shared';

export type SpaceMapProps = {
  pages: Element[];
  pageFolders: PageFolder[];
  /** A space that serves tenants: its sites at the top of the map, each over what is of it. */
  bySite?: boolean;
  /** Each layout's name, by id — what a page's card says it renders inside. */
  layouts?: Record<string, string>;
  /** The page open in the canvas. */
  currentPageId?: string;
  /** What the pages run, how every action starts and what it reaches (`spaceMapOf`): the pages alone, while unread. */
  map?: SpaceMapData;
  /** A new page — inside a folder when one is given — or a new folder. */
  onAddNode?: (nodeType: 'page' | 'folder', folderId?: string) => void;
  /** A page or folder dropped into a folder, or onto the top level (`null`). */
  onMove?: (entry: SitemapEntry, folderId: string | null) => void;
  onRemove?: (entry: SitemapEntry) => void;
  /** A page opened in the canvas, from its card, a double click or Enter. */
  onOpen?: (pageId: string) => void;
  /** An action opened in its editor. */
  onOpenAction?: (identifier: string) => void;
  /** A resource opened where the builder configures it. */
  onOpenResource?: (entry: MapResourceEntry) => void;
};

const childrenOf = (entry: MapEntry): MapEntry[] =>
  entry.type === 'folder' || entry.type === 'group' ? entry.children : [];

const toItems = (entries: MapEntry[]): TreeCanvasItem<MapEntry>[] =>
  entries.map(entry => ({
    id: entry.id,
    data: entry,
    // A folder takes what is dropped on it; so does the pages' frame, which is the top level.
    container: entry.type === 'folder' || (entry.type === 'group' && entry.kind === 'site'),
    // The map files pages and folders; an action or a resource is where its document says, never moved here.
    movable: entry.type === 'page' || entry.type === 'folder',
    ...(entry.type === 'group' ? { tone: FRAME_TONES[entry.kind] } : {}),
    children: entry.type === 'folder' || entry.type === 'group' ? toItems(entry.children) : undefined
  }));

const flatten = (entries: MapEntry[]): MapEntry[] => entries.flatMap(entry => [entry, ...flatten(childrenOf(entry))]);

/** Each entry's frame or folder, by id: what lights up with an entry the focus keeps lit. */
const parentsOf = (entries: MapEntry[]): Map<string, string> => {
  const parents = new Map<string, string>();
  const walk = (list: MapEntry[], parent?: string) => {
    for (const entry of list) {
      if (parent !== undefined) {
        parents.set(entry.id, parent);
      }

      walk(childrenOf(entry), entry.id);
    }
  };
  walk(entries);

  return parents;
};

const isSitemapEntry = (entry: MapEntry): entry is SitemapEntry => entry.type === 'page' || entry.type === 'folder';

/**
 * The map kept to the entries named and the folders and frames that hold them — one card and what it touches, laid out
 * on their own, however large the space.
 */
const keepOnly = (entries: MapEntry[], keep: ReadonlySet<string>): MapEntry[] =>
  entries.flatMap((entry): MapEntry[] => {
    if (entry.type === 'folder') {
      const children = keepOnly(entry.children, keep).filter(isSitemapEntry);

      return keep.has(entry.id) || children.length > 0 ? [{ ...entry, children }] : [];
    }

    if (entry.type === 'group') {
      const children = keepOnly(entry.children, keep);

      return children.length > 0 ? [{ ...entry, children }] : [];
    }

    return keep.has(entry.id) ? [entry] : [];
  });

const NO_ARROWS: MapArrow[] = [];

const NO_FOLDS: string[] = [];

const ALL_LAYERS: MapLayer[] = MAP_LAYERS.map(layer => layer.id);

/**
 * The space as a map: its pages in their folders, the server actions each page runs — from a flow, or for its data —
 * the actions that run on their own, the ways between pages and what the actions reach, each a layer of its own. A card
 * selected brings its links forward and dims what it has nothing to do with. From here a page is found, opened, moved
 * by dropping it onto a folder, or removed; an action opens in its editor.
 */
const SpaceMap = ({
  pages,
  pageFolders,
  bySite = false,
  layouts,
  currentPageId,
  map,
  onAddNode,
  onMove,
  onRemove,
  onOpen,
  onOpenAction,
  onOpenResource
}: SpaceMapProps) => {
  const { addToast } = useToast();
  const { showDialog } = useModal();
  const [selectedId, setSelectedId] = useState<string>();
  const [shownId, setShownId] = useState<string>();
  const [query, setQuery] = useState('');
  const [matchIndex, setMatchIndex] = useState(0);
  const [folded = NO_FOLDS, setFolded] = useStorage<string[]>('builder-state.sitemap.folded', NO_FOLDS);
  const [layerIds = ALL_LAYERS, setLayerIds] = useStorage<MapLayer[]>('builder-state.map.layers', ALL_LAYERS);
  const [legendFolded = false, setLegendFolded] = useStorage<boolean>('builder-state.map.legendFolded', false);
  const [hiddenArrowIds = NO_ARROWS, setHiddenArrowIds] = useStorage<MapArrow[]>(
    'builder-state.map.hiddenArrows',
    NO_ARROWS
  );
  // Every arrow at once, or only those of the card selected or under the pointer: the second until asked, as a space of
  // any size draws hundreds.
  const [allArrows = false, setAllArrows] = useStorage<boolean>('builder-state.map.allArrows', false);
  // One card and what it touches, alone on the map.
  const [isolatedId, setIsolatedId] = useState<string>();
  const layers = useMemo(() => new Set(layerIds), [layerIds]);
  const hiddenArrows = useMemo(() => new Set(hiddenArrowIds), [hiddenArrowIds]);
  const sitemap = useMemo(
    () => schemaToSitemap(pages, pageFolders, layouts, bySite),
    [layouts, pages, pageFolders, bySite]
  );
  const whole = useMemo(
    () => mapOf(sitemap, bySite, map, layers, hiddenArrows),
    [sitemap, bySite, map, layers, hiddenArrows]
  );
  const isolated = isolatedId !== undefined && flatten(whole.items).some(entry => entry.id === isolatedId);
  const view = useMemo(() => {
    if (!isolated) {
      return whole;
    }

    return { ...whole, items: keepOnly(whole.items, whole.chainOf(isolatedId).nodes) };
  }, [isolated, isolatedId, whole]);
  const byId = useMemo(() => new Map(flatten(view.items).map(entry => [entry.id, entry])), [view.items]);
  const parents = useMemo(() => parentsOf(view.items), [view.items]);
  const items = useMemo(() => toItems(view.items), [view.items]);
  const search = useMemo(() => searchSitemap(view.items, query), [view.items, query]);
  // A folder holding a match is shown open, folded or not — a search that finds a page behind a fold has found nothing.
  const collapsedIds = useMemo(
    () => (search.ancestors.size > 0 ? folded.filter(id => !search.ancestors.has(id)) : folded),
    [folded, search.ancestors]
  );
  // A search lights what it found; a card selected, its chain — what leads to it and where it leads, through what runs
  // and is reached — with the frames that hold them.
  const highlightIds = useMemo(() => {
    if (query.trim()) {
      return search.visible;
    }

    const chain = selectedId ? view.chainOf(selectedId) : undefined;
    if (!chain || chain.nodes.size < 2) {
      return undefined;
    }

    const lit = new Set(chain.nodes);
    for (const id of [...lit]) {
      for (let parent = parents.get(id); parent !== undefined; parent = parents.get(parent)) {
        lit.add(parent);
      }
    }

    return lit;
  }, [parents, query, search.visible, selectedId, view]);
  const linksOf = useCallback((id: string) => view.chainOf(id).links, [view]);
  const revealId = query.trim() ? search.matches.at(matchIndex) : shownId;
  const counts = useMemo(() => {
    const all = [...byId.values()];

    return {
      pages: all.filter(entry => entry.type === 'page').length,
      folders: all.filter(entry => entry.type === 'folder' && !entry.site).length,
      actions: map?.actions.length ?? 0
    };
  }, [byId, map]);

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    setMatchIndex(0);
  }, []);

  const handleNextMatch = useCallback(
    (backwards: boolean) => {
      const total = search.matches.length;
      if (total === 0) {
        return;
      }

      const next = (matchIndex + (backwards ? total - 1 : 1)) % total;
      setMatchIndex(next);
      setSelectedId(search.matches[next]);
    },
    [matchIndex, search.matches]
  );

  const handleToggle = useCallback(
    (id: string) =>
      setFolded(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id])),
    [setFolded]
  );

  const handleToggleLayer = useCallback(
    (layer: MapLayer) =>
      setLayerIds(current => (current.includes(layer) ? current.filter(id => id !== layer) : [...current, layer])),
    [setLayerIds]
  );

  const handleToggleLegend = useCallback(() => setLegendFolded(current => !current), [setLegendFolded]);

  const handleToggleArrow = useCallback(
    (arrow: MapArrow) =>
      setHiddenArrowIds(current =>
        current.includes(arrow) ? current.filter(id => id !== arrow) : [...current, arrow]
      ),
    [setHiddenArrowIds]
  );

  const handleToggleAllArrows = useCallback(() => setAllArrows(current => !current), [setAllArrows]);

  // What is shown changes whole, and the canvas fits it in view (`fitKey`): no card is brought into view besides — a
  // reveal after the fit moved the view, and the next round was left where the last one had been.
  const handleIsolate = useCallback(() => setIsolatedId(selectedId), [selectedId]);

  const handleShowAll = useCallback(() => setIsolatedId(undefined), []);

  const selected = selectedId ? byId.get(selectedId) : undefined;
  // Any card but the one kept alone — inside a view kept to one card, another of it is kept alone in its turn.
  const isolatable = selected !== undefined && selected.type !== 'group' && !(isolated && selectedId === isolatedId);

  const handleShow = useCallback((id: string) => {
    setQuery('');
    setIsolatedId(undefined);
    setSelectedId(id);
    setShownId(id);
  }, []);

  const nameOf = useCallback(
    (id: string) => {
      const entry = byId.get(id);

      return entry && isSitemapEntry(entry) ? entry.title : id;
    },
    [byId]
  );

  const handleAddPage = useCallback(() => onAddNode?.('page'), [onAddNode]);
  const handleAddFolder = useCallback(() => onAddNode?.('folder'), [onAddNode]);
  const handleAddPageIn = useCallback((folderId: string) => onAddNode?.('page', folderId), [onAddNode]);
  const handleAddFolderIn = useCallback((folderId: string) => onAddNode?.('folder', folderId), [onAddNode]);

  const handleActivate = useCallback(
    (id: string) => {
      const entry = byId.get(id);
      if (entry?.type === 'page') {
        onOpen?.(id);
      } else if (entry?.type === 'action') {
        onOpenAction?.(entry.action.id);
      } else if (entry?.type === 'resource') {
        onOpenResource?.(entry);
      } else if (entry) {
        handleToggle(id);
      }
    },
    [byId, handleToggle, onOpen, onOpenAction, onOpenResource]
  );

  const handleRemove = useCallback(
    async (entry: SitemapEntry) => {
      // A site is no folder anybody made: what is of it is moved to another, never removed with it.
      if (entry.type === 'folder' && entry.site) {
        return;
      }

      if (entry.type === 'folder' && entry.children.length > 0) {
        addToast('Move or remove what is inside this folder first.', {
          appeareance: 'warning',
          autoDismiss: true,
          placement: 'top-right'
        });

        return;
      }

      const kind = entry.type === 'folder' ? 'folder' : 'page';
      const confirmed = await showDialog(
        <Modal.Header>
          <h4>Remove {kind}</h4>
        </Modal.Header>,
        <Modal.Body>
          <p className="px-3 py-2 text-sm">
            Remove the {kind} <b>{entry.title}</b>?
          </p>
        </Modal.Body>,
        confirmFooter('Remove', entry.id),
        { size: 'sm' }
      );

      if (confirmed) {
        setSelectedId(undefined);
        onRemove?.(entry);
      }
    },
    [addToast, onRemove, showDialog]
  );

  const handleDelete = useCallback(
    (id: string) => {
      const entry = byId.get(id);
      if (entry && isSitemapEntry(entry)) {
        void handleRemove(entry);
      }
    },
    [byId, handleRemove]
  );

  const handleMove = useCallback(
    (id: string, parentId: string | null) => {
      const entry = byId.get(id);
      if (entry && isSitemapEntry(entry)) {
        onMove?.(entry, parentId === PAGES_GROUP_ID ? null : parentId);
      }
    },
    [byId, onMove]
  );

  const renderNode = useCallback(
    (item: TreeCanvasItem<MapEntry>, state: TreeCanvasNodeState) => {
      const entry = item.data;
      switch (entry.type) {
        case 'group':
          return (
            <MapGroupHeading
              group={entry}
              onAddPage={entry.kind === 'site' && onAddNode ? handleAddPage : undefined}
              onAddFolder={entry.kind === 'site' && onAddNode ? handleAddFolder : undefined}
            />
          );
        case 'action':
          return <MapActionNode entry={entry} selected={state.selected} onOpen={onOpenAction} />;
        case 'resource':
          return <MapResourceNode entry={entry} selected={state.selected} onOpen={onOpenResource} />;
        default:
          return (
            <SitemapNode
              entry={entry}
              selected={state.selected}
              dropTarget={state.dropTarget}
              current={item.id === currentPageId}
              onOpen={onOpen}
              onAddPage={onAddNode ? handleAddPageIn : undefined}
              onAddFolder={onAddNode ? handleAddFolderIn : undefined}
              onRemove={handleRemove}
            />
          );
      }
    },
    [
      currentPageId,
      handleAddFolder,
      handleAddFolderIn,
      handleAddPage,
      handleAddPageIn,
      handleRemove,
      onAddNode,
      onOpen,
      onOpenAction,
      onOpenResource
    ]
  );

  return (
    <TreeCanvas<MapEntry>
      className="h-full w-full"
      ariaLabel="Space map"
      items={items}
      // Every frame is a part of the space: its sites (or its pages), each way actions start, what they reach.
      groups
      // Its frames in rows about the shape of the view it replaces the canvas in — twice as wide as it is tall — not one
      // strip that grows to the right with every frame.
      groupsAspect={2}
      links={view.links}
      linkMode={allArrows ? 'all' : 'focus'}
      linksOf={linksOf}
      nodeWidth={256}
      nodeHeight={108}
      // Fifty actions in columns of eight read as a block, not as a row nobody can zoom out far enough to see.
      columnSize={8}
      gapX={40}
      gapY={64}
      selectedId={selectedId}
      onSelect={setSelectedId}
      onActivate={handleActivate}
      onMove={onMove ? handleMove : undefined}
      onDelete={onRemove ? handleDelete : undefined}
      collapsedIds={collapsedIds}
      onToggleCollapsed={handleToggle}
      highlightIds={highlightIds}
      revealId={revealId}
      // One card and what it touches, or everything again: what is shown changed whole, and is fitted in view.
      fitKey={isolated ? `only:${isolatedId}` : 'all'}
      renderNode={renderNode}
      rootDropLabel="Move to the top level"
    >
      <SitemapToolbar
        pageCount={counts.pages}
        folderCount={counts.folders}
        actionCount={counts.actions}
        query={query}
        matchCount={search.matches.length}
        matchIndex={matchIndex}
        onQueryChange={handleQueryChange}
        onNextMatch={handleNextMatch}
        onAddPage={handleAddPage}
        onAddFolder={handleAddFolder}
      >
        {isolatable && (
          <Button size="sm" intent="secondary" iconPlacement="before" onClick={handleIsolate}>
            <Button.Icon icon="fa-solid fa-crosshairs" />
            Only what it touches
          </Button>
        )}
        {isolated && (
          <Button size="sm" intent="primary" iconPlacement="before" onClick={handleShowAll}>
            <Button.Icon icon="fa-solid fa-expand" />
            Show everything
          </Button>
        )}
        {map && <MapMissing missing={map.missing} nameOf={nameOf} onShow={handleShow} />}
      </SitemapToolbar>
      <MapLegend
        layers={layers}
        onToggleLayer={handleToggleLayer}
        hiddenArrows={hiddenArrows}
        onToggleArrow={handleToggleArrow}
        allArrows={allArrows}
        onToggleAllArrows={handleToggleAllArrows}
        folded={legendFolded}
        onToggleFolded={handleToggleLegend}
      />
    </TreeCanvas>
  );
};

export default SpaceMap;
