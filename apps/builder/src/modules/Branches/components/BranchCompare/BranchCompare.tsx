import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';

import { EMBED_SOURCE } from '@plitzi/sdk-shared/embed';
import { asFreshVisit } from '@plitzi/sdk-shared/state';
import { siteAddressOf } from '@pmodules/Network/helpers/siteAddress';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import ChangedElements from './ChangedElements';
import ChangeList from './ChangeList';
import {
  branchPageUrl,
  COMPARE_DEVICES,
  FOLLOW_MS,
  frameHeightOf,
  frameHighlightedOf,
  frameScrollOf,
  levelStep,
  otherSide,
  outlinedOn,
  pageStep,
  scaleToFit
} from './compare';
import CompareBar, { BAR_HEIGHT, PageName } from './CompareBar';
import CompareControls from './CompareControls';
import PageScrollbar from './PageScrollbar';
import BranchPill from '../BranchPill';

import type { CompareChanges, CompareSide, CompareView, Leveling, PageSync, RevealRequest } from './compare';
import type { LaneTone } from '../../helpers';
import type { PointerEvent as ReactPointerEvent } from 'react';

export type BranchCompareProps = {
  branch: string;
  tone: LaneTone;
  /** The branch's preview address: what it is drawn from. */
  previewUrl: string;
  /** The page compared first: the one open in the canvas. */
  path: string;
  permanentUrl: unknown;
  view: CompareView;
  onView: (view: CompareView) => void;
  /**
   * Where it sits: the whole of a tab, its controls in a bar above — or the canvas's place in the preview, on the
   * builder's own ground, its controls in the preview's panel beside it.
   */
  placement?: 'tab' | 'canvas';
  /** Room left free on its right: the preview's panel docked there. */
  reserveRight?: number;
  /**
   * How many times each side was changed while compared — the draft by anyone, the branch by anyone on it: each time,
   * that side is drawn again, at the page and the place it was at. None in a tab of its own, which hears nothing live.
   */
  changed?: Partial<Record<CompareSide, number>>;
  /** How many times both were asked to be drawn again — the preview's Reload or New visitor — at their page and place. */
  reloads?: number;
  /**
   * Told what the branch changes and which of it the pages shown have — for whoever lists it beside the comparison
   * (the preview's panel). None: the comparison lists it itself, above the pages (a tab of its own).
   */
  onChanges?: (changes: CompareChanges) => void;
  /** An element to bring into view, asked from beside the comparison. */
  revealRequest?: RevealRequest;
  /**
   * What is set against the draft: a branch, or a version — a snapshot under review — drawn at its own address, named
   * by `branch` (its title) and never as a branch.
   */
  kind?: 'branch' | 'version';
  /** What it changes, when known already (a version's comparison): read off the branch otherwise. */
  elementIds?: string[];
  /**
   * What it is set against, when not the draft: another version — the one before, what a domain serves — its name and
   * where it is drawn. The draft otherwise, at the space's own address.
   */
  base?: { name: string; url: string };
};

/**
 * The draft and a branch, each as a visitor gets it, set against each other to see what the branch changes — the
 * subtle too: side by side, one over the other split by a slider, or subtracted (what is the same goes black). Both are
 * drawn at the device's own width and scaled down to fit; scrolled together, each page telling where it is and the
 * other asked to come level (`useEmbedHost`). In the preview, in the canvas's place (`BranchCompareCanvas`), or the
 * whole of a tab of its own (`BranchCompareTab`).
 */
const BranchCompare = ({
  branch,
  tone,
  previewUrl,
  path,
  permanentUrl,
  view,
  onView,
  placement = 'tab',
  reserveRight = 0,
  changed,
  reloads = 0,
  onChanges,
  revealRequest,
  kind = 'branch',
  elementIds,
  base
}: BranchCompareProps) => {
  // How each side is said: the draft or the version it is set against; a branch, or a version — and its icon.
  const baseName = base?.name ?? 'The draft';
  const baseSaid = base ? base.name : 'the draft';
  const other = kind === 'version' ? 'version' : 'branch';
  const icon = kind === 'version' ? 'fa-solid fa-box-archive' : undefined;
  const { server, query } = useBuilderNetwork();
  const { mode, device, together } = view;
  const [split, setSplit] = useState(50);
  const [dragging, setDragging] = useState(false);
  // The page each frame is opened at, and how many times: opened again, the frame loads anew even at the same page.
  const [opened, setOpened] = useState<Record<CompareSide, { path: string; load: number }>>({
    draft: { path, load: 0 },
    branch: { path, load: 0 }
  });
  // Which page each says it shows: a page opened in one is opened in the other (`pageStep`), read here as it arrives.
  const [shown, setShown] = useState<Partial<Record<CompareSide, string>>>({});
  const shownNow = useRef<Partial<Record<CompareSide, string>>>({});
  const pageSync = useRef<PageSync>({});
  // A page opened in one that the other does not have: it stays where it was, and says so.
  const [missing, setMissing] = useState<{ side: CompareSide; path: string } | undefined>();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  // Each page as it says it is — scrolled to, and how tall — for its scrollbar drawn on the block's outer edge.
  const [pages, setPages] = useState<Record<CompareSide, { top: number; total: number }>>({
    draft: { top: 0, total: 0 },
    branch: { top: 0, total: 0 }
  });
  // What the branch changes, by name — outlined on the pages — and which of them each page has.
  const [elements, setElements] = useState<string[]>([]);
  // Every change it makes, a line each: none for a version, whose comparison names its elements alone.
  const [lines, setLines] = useState<string[]>([]);
  const [hereOn, setHereOn] = useState<Partial<Record<CompareSide, string[]>>>({});
  // The load each frame was last asked to hide its scrollbar and outline at: asked once per load.
  const prepared = useRef<Partial<Record<CompareSide, number>>>({});
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frames = useRef<Partial<Record<CompareSide, HTMLIFrameElement | null>>>({});
  const leveling = useRef<Leveling>({});
  // Where each side is scrolled to, read as it arrives; and a side drawn again, the place it goes back to once loaded.
  const topsNow = useRef<Partial<Record<CompareSide, number>>>({});
  const restoring = useRef<Partial<Record<CompareSide, number>>>({});
  // A side drawn again with what changed, said in its bar for a moment.
  const [updated, setUpdated] = useState<Partial<Record<CompareSide, boolean>>>({});

  // Both as a first visit: whatever each address kept — a cart, a choice — the two are the same visitor.
  const urls: Record<CompareSide, string> = {
    draft: asFreshVisit(
      base
        ? branchPageUrl(base.url, opened.draft.path)
        : siteAddressOf(permanentUrl, server.spacesDomain, opened.draft.path === '/' ? '' : opened.draft.path)
    ),
    branch: asFreshVisit(branchPageUrl(previewUrl, opened.branch.path))
  };
  const draftOrigin = new URL(urls.draft).origin;
  const branchOrigin = new URL(urls.branch).origin;

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return undefined;
    }

    const observer = new ResizeObserver(([entry]) =>
      setRoom({ width: entry.contentRect.width, height: entry.contentRect.height })
    );
    observer.observe(stage);

    return () => observer.disconnect();
  }, []);

  const openPage = useCallback((side: CompareSide, page: string) => {
    setOpened(previous => ({ ...previous, [side]: { path: page, load: previous[side].load + 1 } }));
  }, []);

  // What is asked of a frame, at the address it was opened at alone.
  const tell = useCallback(
    (side: CompareSide, command: Record<string, unknown>) => {
      const origin = side === 'draft' ? draftOrigin : branchOrigin;
      frames.current[side]?.contentWindow?.postMessage({ source: EMBED_SOURCE, ...command }, origin);
    },
    [branchOrigin, draftOrigin]
  );
  const loads = useRef({ draft: opened.draft.load, branch: opened.branch.load });
  loads.current = { draft: opened.draft.load, branch: opened.branch.load };
  const outlined = useRef<Record<CompareSide, string[]>>({ draft: [], branch: [] });
  outlined.current = { draft: outlinedOn('draft', view, elements), branch: outlinedOn('branch', view, elements) };
  const outlinedKey = `${outlined.current.draft.join(',')}|${outlined.current.branch.join(',')}`;

  // In the difference, both held still — no motion, nor the badge — so what lights up is what differs, not the moment.
  const still = view.mode === 'difference';
  const stillNow = useRef(still);
  stillNow.current = still;
  useEffect(() => {
    tell('draft', { type: 'still', on: still });
    tell('branch', { type: 'still', on: still });
  }, [still, tell]);

  // What changes, outlined anew as the view or the branch's changes do.
  useEffect(() => {
    tell('draft', { type: 'highlight', ids: outlined.current.draft });
    tell('branch', { type: 'highlight', ids: outlined.current.branch });
  }, [outlinedKey, tell]);

  // The elements the branch changes, read again as it changes.
  const branchChanges = changed?.branch ?? 0;
  useEffect(() => {
    // A version's are known already, from its comparison: nothing to read off a branch.
    if (elementIds) {
      setElements(elementIds);
      setLines([]);

      return undefined;
    }

    let current = true;
    void query('SpaceBranchCompare', { name: branch }, 'network-only', true).then(answer => {
      if (current) {
        setElements(answer.result?.SpaceBranchCompare.elements ?? []);
        setLines(answer.result?.SpaceBranchCompare.lines ?? []);
      }
    });

    return () => {
      current = false;
    };
  }, [branch, branchChanges, elementIds, query]);

  // What each frame says — only the frame itself, from the address it was opened at — and the other brought level.
  useEffect(() => {
    const origins: Record<CompareSide, string> = { draft: draftOrigin, branch: branchOrigin };
    const handleMessage = (event: MessageEvent) => {
      const side = (['draft', 'branch'] as const).find(each => frames.current[each]?.contentWindow === event.source);
      if (!side || event.origin !== origins[side]) {
        return;
      }

      // Loaded anew: its own scrollbar hidden — the block draws one on its outer edge — and what changes outlined.
      if (prepared.current[side] !== loads.current[side]) {
        prepared.current = { ...prepared.current, [side]: loads.current[side] };
        tell(side, { type: 'scrollbar', hidden: true });
        tell(side, { type: 'highlight', ids: outlined.current[side] });
        tell(side, { type: 'still', on: stillNow.current });
      }

      const found = frameHighlightedOf(event.data);
      if (found) {
        setHereOn(previous => ({ ...previous, [side]: found }));

        return;
      }

      const total = frameHeightOf(event.data);
      if (total !== undefined) {
        setPages(previous => ({ ...previous, [side]: { ...previous[side], total } }));
      }

      const scroll = frameScrollOf(event.data);
      if (!scroll) {
        return;
      }

      topsNow.current = { ...topsNow.current, [side]: scroll.top };
      // Drawn again with what changed: back where it was, the other left where it is — not led to the top.
      const back = restoring.current[side];
      if (back !== undefined) {
        restoring.current = { ...restoring.current, [side]: undefined };
        leveling.current = { ...leveling.current, [side]: Date.now() + FOLLOW_MS };
        if (back > 0) {
          frames.current[side]?.contentWindow?.postMessage(
            { source: EMBED_SOURCE, type: 'scroll-to', top: back },
            origins[side]
          );
        }

        return;
      }

      setPages(previous =>
        previous[side].top === scroll.top ? previous : { ...previous, [side]: { ...previous[side], top: scroll.top } }
      );

      setShown(previous => (previous[side] === scroll.path ? previous : { ...previous, [side]: scroll.path }));
      const otherPath = shownNow.current[otherSide(side)];
      shownNow.current = { ...shownNow.current, [side]: scroll.path };
      if (!together) {
        return;
      }

      // On the same page first: a page opened in one is opened in the other, unless it has none such.
      const paged = pageStep(pageSync.current, side, scroll.path, scroll.found, otherPath);
      pageSync.current = paged.sync;
      if (paged.missing !== undefined) {
        setMissing(paged.missing ?? undefined);
      }

      if (paged.open) {
        openPage(paged.open.side, paged.open.path);

        return;
      }

      const step = levelStep(leveling.current, side, scroll.top, Date.now());
      leveling.current = step.leveling;
      if (step.follow) {
        frames.current[step.follow.side]?.contentWindow?.postMessage(
          { source: EMBED_SOURCE, type: 'scroll-to', top: step.follow.top },
          origins[step.follow.side]
        );
      }
    };
    window.addEventListener('message', handleMessage);

    return () => window.removeEventListener('message', handleMessage);
  }, [branchOrigin, draftOrigin, openPage, tell, together]);

  // A side changed while compared is drawn again at its page and place; its bar says so for a moment.
  // Asked to be drawn again — both at once on a reload, so what plays as a page arrives plays on both together.
  const redraw = (sides: readonly CompareSide[]) => {
    for (const each of sides) {
      restoring.current = { ...restoring.current, [each]: topsNow.current[each] ?? 0 };
      setOpened(previous => ({
        ...previous,
        [each]: { path: shownNow.current[each] ?? previous[each].path, load: previous[each].load + 1 }
      }));
    }
  };

  const changedDraft = changed?.draft ?? 0;
  const changedBranch = changed?.branch ?? 0;
  const [seenChanges, setSeenChanges] = useState({ draft: changedDraft, branch: changedBranch });
  if (seenChanges.draft !== changedDraft || seenChanges.branch !== changedBranch) {
    const sides = (['draft', 'branch'] as const).filter(
      each => (each === 'draft' ? changedDraft : changedBranch) !== seenChanges[each]
    );
    setSeenChanges({ draft: changedDraft, branch: changedBranch });
    redraw(sides);
    setUpdated(previous => ({ ...previous, ...Object.fromEntries(sides.map(each => [each, true])) }));
  }

  const [seenReloads, setSeenReloads] = useState(reloads);
  if (seenReloads !== reloads) {
    setSeenReloads(reloads);
    redraw(['draft', 'branch']);
  }

  useEffect(() => {
    if (!updated.draft && !updated.branch) {
      return undefined;
    }

    const timer = setTimeout(() => setUpdated({}), 2500);

    return () => clearTimeout(timer);
  }, [updated]);

  const handleDraftFrame = useCallback((frame: HTMLIFrameElement | null) => {
    frames.current.draft = frame;
  }, []);

  const handleBranchFrame = useCallback((frame: HTMLIFrameElement | null) => {
    frames.current.branch = frame;
  }, []);

  const handleAlign = useCallback(() => {
    if (shown.draft) {
      openPage('branch', shown.draft);
    }
  }, [openPage, shown.draft]);

  const width = COMPARE_DEVICES.find(each => each.id === device)?.width ?? 1440;
  const side = mode === 'side';
  const column = side ? room.width / 2 : room.width;
  const scale = scaleToFit(column, width);
  const shownWidth = width * scale;
  const top = BAR_HEIGHT;
  const height = Math.max(room.height - top, 0);
  // Side by side, the two are one block, touching in the middle: set against each other, not apart.
  const start = (room.width - shownWidth * (side ? 2 : 1)) / 2;
  const lefts: Record<CompareSide, number> = side
    ? { draft: start, branch: start + shownWidth }
    : { draft: start, branch: start };

  const handleDragStart = useCallback((event: ReactPointerEvent) => {
    event.preventDefault();
    setDragging(true);
  }, []);

  const handleDrag = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      const x = event.clientX - box.left - lefts.branch;
      setSplit(Math.min(Math.max((x / shownWidth) * 100, 0), 100));
    },
    [lefts.branch, shownWidth]
  );

  const handleDragEnd = useCallback(() => setDragging(false), []);

  // Brought into view where it is — on the branch first, the draft following as they scroll together.
  const handleReveal = useCallback(
    (id: string) => tell(hereOn.branch?.includes(id) === false ? 'draft' : 'branch', { type: 'reveal', id }),
    [hereOn.branch, tell]
  );

  // What the pages shown have of what the branch changes: either page's, as a page may have only one of them.
  const here = [...new Set([...(hereOn.branch ?? []), ...(hereOn.draft ?? [])])];
  const changesKey = `${elements.join(',')}|${here.join(',')}|${lines.join('\n')}`;
  // Read as they are when told: the effects below run on what holds them changing, not on each render's new arrays.
  const latest = useRef({ elements, here, lines, revealRequest, handleReveal });
  latest.current = { elements, here, lines, revealRequest, handleReveal };

  // Told as it changes — by what it holds.
  useEffect(() => {
    onChanges?.({ elements: latest.current.elements, here: latest.current.here, lines: latest.current.lines });
  }, [changesKey, onChanges]);

  // Asked from beside the comparison: each request answered once, by its count.
  const revealCount = revealRequest?.count;
  useEffect(() => {
    const asked = latest.current.revealRequest;
    if (revealCount !== undefined && asked) {
      latest.current.handleReveal(asked.id);
    }
  }, [revealCount]);

  const handleDraftScroll = useCallback(
    (top: number) => {
      frames.current.draft?.contentWindow?.postMessage({ source: EMBED_SOURCE, type: 'scroll-to', top }, draftOrigin);
    },
    [draftOrigin]
  );

  const handleBranchScroll = useCallback(
    (top: number) => {
      frames.current.branch?.contentWindow?.postMessage({ source: EMBED_SOURCE, type: 'scroll-to', top }, branchOrigin);
    },
    [branchOrigin]
  );

  // A page's address as its bar says it: no scheme, nor a key a preview's address may carry — and the page it shows
  // now (a link followed in it moves it), not the one it was opened at.
  const addressOf = (which: CompareSide) => {
    const { host, pathname } = new URL(urls[which]);

    return `${host}${shown[which] ?? pathname}`;
  };

  // Apart on purpose — not kept together — they may show different pages: said, with the way to the same one.
  // Where the bar parts the two, one over the other: at the slider's line, or in the middle.
  const cut = mode === 'slider' ? split : 50;

  const parted = !together && shown.draft !== undefined && shown.branch !== undefined && shown.draft !== shown.branch;
  const notice = missing
    ? `${missing.path} is only on ${missing.side === 'draft' ? `the ${other}` : baseSaid}: ${missing.side === 'draft' ? baseSaid : `the ${other}`} stays on ${shown[missing.side] ?? 'its page'}.`
    : parted
      ? `They show different pages: ${baseSaid} ${shown.draft ?? ''}, the ${other} ${shown.branch ?? ''}.`
      : undefined;

  const frameBox = (which: CompareSide) => ({
    left: lefts[which],
    top,
    width: shownWidth,
    height
  });
  const frameStyle = { width, height: height / scale, transform: `scale(${String(scale)})`, transformOrigin: '0 0' };

  return (
    <main
      aria-label={`${branch} compared with ${baseSaid}`}
      className={clsx(
        'text-ui-fg flex flex-col text-xs',
        placement === 'tab' ? 'bg-ui-panel fixed inset-0 z-[1000]' : 'absolute inset-0'
      )}
    >
      {placement === 'tab' && (
        <header className="border-ui-line bg-ui-raised flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2">
          <span className="flex min-w-0 items-center gap-2 font-medium">
            <i className="fa-solid fa-code-compare text-ui-fg-subtle" aria-hidden />
            {baseName}
            <span className="text-ui-fg-subtle">vs</span>
            <BranchPill name={branch} tone={tone} {...(icon ? { icon } : {})} />
          </span>
          <CompareControls view={view} onView={onView} />
        </header>
      )}
      {notice && (
        <p
          className={clsx(
            'flex items-center gap-2 border-amber-300 bg-amber-50 px-4 py-1.5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200',
            placement === 'tab' ? 'border-b' : 'mx-4 mt-4 rounded-md border'
          )}
          style={placement === 'canvas' ? { marginRight: reserveRight + 16 } : undefined}
        >
          <i className="fa-solid fa-triangle-exclamation" aria-hidden />
          <span className="grow">{notice}</span>
          {parted && !missing && (
            <button type="button" className="cursor-pointer font-medium underline" onClick={handleAlign}>
              {`Open ${shown.draft ?? ''} on the ${other} too`}
            </button>
          )}
        </p>
      )}
      {!onChanges && view.marked && elements.length > 0 && (
        <div
          className={clsx(placement === 'tab' ? 'px-4 pt-2' : 'px-4 pt-3')}
          style={placement === 'canvas' && reserveRight > 0 ? { paddingRight: reserveRight + 16 } : undefined}
        >
          <ChangedElements elements={elements} here={here} onReveal={handleReveal} />
        </div>
      )}
      {!onChanges && lines.length > 0 && (
        <div
          className={clsx(placement === 'tab' ? 'px-4 pt-2' : 'px-4 pt-3')}
          style={placement === 'canvas' && reserveRight > 0 ? { paddingRight: reserveRight + 16 } : undefined}
        >
          <ChangeList lines={lines} />
        </div>
      )}
      {/* Off the edges of what holds it, as the canvas is: the builder's ground shows around the pages. */}
      <div
        className={clsx('min-h-0 grow', placement === 'tab' ? 'p-3' : 'p-4')}
        style={reserveRight > 0 ? { paddingRight: reserveRight } : undefined}
      >
        <div ref={stageRef} className="relative [isolation:isolate] h-full w-full overflow-clip">
          {/* A bar above each, as the canvas has: what each page is, and where. */}
          {side ? (
            <>
              <CompareBar className="rounded-tl-lg" style={{ left: lefts.draft, top: 0, width: shownWidth }}>
                <PageName name={baseName} address={addressOf('draft')} updated={updated.draft === true} />
              </CompareBar>
              <CompareBar
                className="rounded-tr-lg border-l-0"
                style={{ left: lefts.branch, top: 0, width: shownWidth }}
              >
                <PageName
                  branch={branch}
                  tone={tone}
                  {...(icon ? { icon } : {})}
                  address={addressOf('branch')}
                  updated={updated.branch === true}
                />
              </CompareBar>
            </>
          ) : (
            <CompareBar className="rounded-t-lg" style={{ left: lefts.draft, top: 0, width: shownWidth }}>
              {/* One over the other, each said on its side of where they part: the slider's line, or the middle. */}
              <span className="flex min-w-0 items-center gap-2" style={{ maxWidth: `calc(${String(cut)}% - 44px)` }}>
                <PageName name={baseName} address={addressOf('draft')} updated={updated.draft === true} />
              </span>
              <span
                className={clsx(
                  'absolute top-0 bottom-0',
                  mode === 'slider' ? 'bg-primary-500 w-0.5' : 'bg-ui-line w-px'
                )}
                style={{ left: `calc(${String(cut)}% - 1px)` }}
                aria-hidden
              />
              <span
                className="ml-auto flex min-w-0 items-center justify-end gap-2"
                style={{ maxWidth: `calc(${String(100 - cut)}% - 16px)` }}
              >
                <PageName
                  branch={branch}
                  tone={tone}
                  {...(icon ? { icon } : {})}
                  address={addressOf('branch')}
                  updated={updated.branch === true}
                />
              </span>
            </CompareBar>
          )}
          {/* Both bordered alike, as the canvas is: over each other, one bordered alone would sit a pixel off. Clipped,
              never scrollable: a page bringing something into view must not move its frame inside the box. */}
          <div
            className={clsx('border-ui-line absolute overflow-clip border border-t-0 bg-white', {
              'rounded-bl-lg': side,
              'rounded-b-lg': !side
            })}
            style={frameBox('draft')}
          >
            {/* Its own scrollbar hidden by the page, side by side drawn on the block's left edge instead. */}
            <iframe
              key={opened.draft.load}
              ref={handleDraftFrame}
              title={baseName}
              src={urls.draft}
              style={frameStyle}
              className="border-0"
            />
            {side && (
              <PageScrollbar
                edge="left"
                top={pages.draft.top}
                total={pages.draft.total}
                viewport={height / scale}
                track={height}
                onScrollTo={handleDraftScroll}
              />
            )}
          </div>
          <div
            className={clsx('border-ui-line absolute overflow-clip border border-t-0 bg-white', {
              'rounded-br-lg border-l-0': side,
              'rounded-b-lg': !side
            })}
            style={{
              ...frameBox('branch'),
              ...(mode === 'slider' ? { clipPath: `inset(0 0 0 ${String(split)}%)` } : {}),
              ...(mode === 'difference' ? { mixBlendMode: 'difference' as const } : {})
            }}
          >
            <iframe
              key={opened.branch.load}
              ref={handleBranchFrame}
              title={kind === 'version' ? branch : `The branch ${branch}`}
              src={urls.branch}
              style={frameStyle}
              className="border-0"
            />
            {/* On the block's right edge — the branch is on top, one over the other. */}
            {
              <PageScrollbar
                edge="right"
                top={pages.branch.top}
                total={pages.branch.total}
                viewport={height / scale}
                track={height}
                onScrollTo={handleBranchScroll}
              />
            }
          </div>
          {mode === 'slider' && (
            <div
              className="bg-primary-500 absolute w-0.5"
              style={{ left: lefts.branch + (shownWidth * split) / 100 - 1, top, height }}
            >
              <button
                type="button"
                aria-label={`Drag to move the line between ${baseSaid} and the ${other}`}
                className="bg-primary-500 absolute top-1/2 left-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full text-white shadow-lg"
                onPointerDown={handleDragStart}
              >
                <i className="fa-solid fa-arrows-left-right text-[11px]" aria-hidden />
              </button>
            </div>
          )}
          {dragging && (
            <div
              className="absolute inset-0 cursor-ew-resize"
              onPointerMove={handleDrag}
              onPointerUp={handleDragEnd}
              onPointerLeave={handleDragEnd}
            />
          )}
        </div>
      </div>
    </main>
  );
};

export default BranchCompare;
