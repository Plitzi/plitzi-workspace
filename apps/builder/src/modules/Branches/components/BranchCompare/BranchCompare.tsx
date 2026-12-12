import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';

import { EMBED_SOURCE } from '@plitzi/sdk-shared/embed';
import { siteAddressOf } from '@pmodules/Network/helpers/siteAddress';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';

import {
  branchPageUrl,
  COMPARE_DEVICES,
  FOLLOW_MS,
  frameHeightOf,
  frameScrollOf,
  levelStep,
  otherSide,
  pageStep,
  scaleToFit
} from './compare';
import CompareBar, { BAR_HEIGHT, PageName } from './CompareBar';
import CompareControls from './CompareControls';
import PageScrollbar from './PageScrollbar';
import BranchPill from '../BranchPill';

import type { CompareSide, CompareView, Leveling, PageSync } from './compare';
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
};

/** Room for a scrollbar laid over the page — none measured, one shown while scrolling — put past the frame's edge. */
const HIDDEN_SCROLLBAR = 16;

/** How wide this browser draws a scrollbar — none where it lays them over the page (macOS, as it is set). */
const scrollbarWidth = (): number => {
  if (typeof document === 'undefined') {
    return 0;
  }

  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll';
  document.body.appendChild(probe);
  const width = probe.offsetWidth - probe.clientWidth;
  probe.remove();

  return width;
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
  changed
}: BranchCompareProps) => {
  const { server } = useBuilderNetwork();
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
  // What both frames are widened by side by side, their own scrollbars past the edge: this browser's scrollbar, or
  // room for one it lays over the page (it takes none, but shows while scrolling) — both pages laid out alike.
  const [gutter] = useState(() => Math.max(scrollbarWidth(), HIDDEN_SCROLLBAR));
  const stageRef = useRef<HTMLDivElement | null>(null);
  const frames = useRef<Partial<Record<CompareSide, HTMLIFrameElement | null>>>({});
  const leveling = useRef<Leveling>({});
  // Where each side is scrolled to, read as it arrives; and a side drawn again, the place it goes back to once loaded.
  const topsNow = useRef<Partial<Record<CompareSide, number>>>({});
  const restoring = useRef<Partial<Record<CompareSide, number>>>({});
  // A side drawn again with what changed, said in its bar for a moment.
  const [updated, setUpdated] = useState<Partial<Record<CompareSide, boolean>>>({});

  const urls: Record<CompareSide, string> = {
    draft: siteAddressOf(permanentUrl, server.spacesDomain, opened.draft.path === '/' ? '' : opened.draft.path),
    branch: branchPageUrl(previewUrl, opened.branch.path)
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

  // What each frame says — only the frame itself, from the address it was opened at — and the other brought level.
  useEffect(() => {
    const origins: Record<CompareSide, string> = { draft: draftOrigin, branch: branchOrigin };
    const handleMessage = (event: MessageEvent) => {
      const side = (['draft', 'branch'] as const).find(each => frames.current[each]?.contentWindow === event.source);
      if (!side || event.origin !== origins[side]) {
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
  }, [branchOrigin, draftOrigin, openPage, together]);

  // A side changed while compared is drawn again at its page and place; its bar says so for a moment.
  const changedDraft = changed?.draft ?? 0;
  const changedBranch = changed?.branch ?? 0;
  const [seenChanges, setSeenChanges] = useState({ draft: changedDraft, branch: changedBranch });
  if (seenChanges.draft !== changedDraft || seenChanges.branch !== changedBranch) {
    const sides = (['draft', 'branch'] as const).filter(
      each => (each === 'draft' ? changedDraft : changedBranch) !== seenChanges[each]
    );
    setSeenChanges({ draft: changedDraft, branch: changedBranch });
    for (const each of sides) {
      restoring.current = { ...restoring.current, [each]: topsNow.current[each] ?? 0 };
      setOpened(previous => ({
        ...previous,
        [each]: { path: shownNow.current[each] ?? previous[each].path, load: previous[each].load + 1 }
      }));
    }

    setUpdated(previous => ({ ...previous, ...Object.fromEntries(sides.map(each => [each, true])) }));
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
  const parted = !together && shown.draft !== undefined && shown.branch !== undefined && shown.draft !== shown.branch;
  const notice = missing
    ? `${missing.path} is only on the ${missing.side === 'draft' ? 'branch' : 'draft'}: the ${missing.side} stays on ${shown[missing.side] ?? 'its page'}.`
    : parted
      ? `They show different pages: the draft ${shown.draft ?? ''}, the branch ${shown.branch ?? ''}.`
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
      aria-label={`${branch} compared with the draft`}
      className={clsx(
        'text-ui-fg flex flex-col text-xs',
        placement === 'tab' ? 'bg-ui-panel fixed inset-0 z-[1000]' : 'absolute inset-0'
      )}
    >
      {placement === 'tab' && (
        <header className="border-ui-line bg-ui-raised flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2">
          <span className="flex min-w-0 items-center gap-2 font-medium">
            <i className="fa-solid fa-code-compare text-ui-fg-subtle" aria-hidden />
            The draft
            <span className="text-ui-fg-subtle">vs</span>
            <BranchPill name={branch} tone={tone} />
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
              {`Open ${shown.draft ?? ''} on the branch too`}
            </button>
          )}
        </p>
      )}
      {/* Off the edges of what holds it, as the canvas is: the builder's ground shows around the pages. */}
      <div
        className={clsx('min-h-0 grow', placement === 'tab' ? 'p-3' : 'p-4')}
        style={reserveRight > 0 ? { paddingRight: reserveRight } : undefined}
      >
        <div ref={stageRef} className="relative [isolation:isolate] h-full w-full overflow-hidden">
          {/* A bar above each, as the canvas has: what each page is, and where. */}
          {side ? (
            <>
              <CompareBar className="rounded-tl-lg" style={{ left: lefts.draft, top: 0, width: shownWidth }}>
                <PageName address={addressOf('draft')} updated={updated.draft === true} />
              </CompareBar>
              <CompareBar
                className="rounded-tr-lg border-l-0"
                style={{ left: lefts.branch, top: 0, width: shownWidth }}
              >
                <PageName branch={branch} tone={tone} address={addressOf('branch')} updated={updated.branch === true} />
              </CompareBar>
            </>
          ) : (
            <CompareBar className="rounded-t-lg" style={{ left: lefts.draft, top: 0, width: shownWidth }}>
              {/* One over the other, each said on its side — the draft left of the line, the branch right of it. */}
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <PageName address={addressOf('draft')} updated={updated.draft === true} />
              </span>
              <span className="text-ui-fg-subtle shrink-0">{mode === 'slider' ? '|' : '−'}</span>
              <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
                <PageName branch={branch} tone={tone} address={addressOf('branch')} updated={updated.branch === true} />
              </span>
            </CompareBar>
          )}
          {/* Both bordered alike, as the canvas is: over each other, one bordered alone would sit a pixel off. */}
          <div
            className={clsx('border-ui-line absolute overflow-hidden border border-t-0 bg-white', {
              'rounded-bl-lg': side,
              'rounded-b-lg': !side
            })}
            style={frameBox('draft')}
          >
            {/* Side by side, its own scrollbar out of sight past the right edge, and drawn on the block's left instead. */}
            <iframe
              key={opened.draft.load}
              ref={handleDraftFrame}
              title="The draft"
              src={urls.draft}
              style={side ? { ...frameStyle, width: width + gutter } : frameStyle}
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
            className={clsx('border-ui-line absolute overflow-hidden border border-t-0 bg-white', {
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
              title={`The branch ${branch}`}
              src={urls.branch}
              style={side ? { ...frameStyle, width: width + gutter } : frameStyle}
              className="border-0"
            />
            {side && (
              <PageScrollbar
                edge="right"
                top={pages.branch.top}
                total={pages.branch.total}
                viewport={height / scale}
                track={height}
                onScrollTo={handleBranchScroll}
              />
            )}
          </div>
          {mode === 'slider' && (
            <div
              className="bg-primary-500 absolute w-0.5"
              style={{ left: lefts.branch + (shownWidth * split) / 100 - 1, top, height }}
            >
              <button
                type="button"
                aria-label="Drag to move the line between the draft and the branch"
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
